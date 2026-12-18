import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Injectable, Logger } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { getObjectStorageConfig } from "./object-storage-config";
import { renderReportPdf } from "./report-html-pdf";

type SnapshotAssessment = {
  area_name?: string;
  area_position?: number;
  sub_area_name?: string;
  sub_area_position?: number;
  description?: string;
  code?: string;
};

type Snapshot = {
  school?: {
    name?: string;
    address?: string | null;
    time_zone?: string | null;
    logo_storage_key?: string | null;
  };
  report?: { id?: string };
  student?: {
    photo_storage_key?: string | null;
    name?: string;
    student_number?: string | null;
    class_name?: string | null;
    nickname?: string | null;
    birth_date?: string | null;
    birth_place?: string | null;
    gender?: string | null;
    religion?: string | null;
    child_order?: number | null;
    address?: string | null;
  };
  semester?: { name?: string; academic_year_name?: string | null };
  teachers?: { name?: string; phone?: string | null }[];
  assessments?: SnapshotAssessment[];
  narratives?: { name?: string; content?: string }[];
  guardians?: {
    name?: string;
    relationship?: string;
    phone?: string;
    occupation?: string | null;
  }[];
  extracurricular?: { activity_name?: string; grade?: string }[];
  portfolio?: { original_filename?: string; caption?: string | null }[];
  growth?: {
    weight_kg?: number | string | null;
    height_cm?: number | string | null;
    head_circumference_cm?: number | string | null;
  } | null;
  attendance?: {
    sick_days?: number;
    permission_days?: number;
    unexcused_days?: number;
  } | null;
};

@Injectable()
export class ReportPdfService {
  private readonly logger = new Logger(ReportPdfService.name);
  private storage:
    | {
        bucket: string;
        client: S3Client;
      }
    | undefined;
  private bucketReady: Promise<void> | undefined;

  constructor(private readonly db: DatabaseService) {}

  async storePublishedReport(input: {
    schoolId: string;
    reportId: string;
    versionNumber: number;
    storageSuffix?: string;
    snapshot: Snapshot;
  }) {
    const suffix = input.storageSuffix ? `-${input.storageSuffix}` : "";
    const key = `schools/${input.schoolId}/reports/${input.reportId}/versions/${input.versionNumber}${suffix}.pdf`;
    const extracurricular = input.snapshot.extracurricular ?? await this.db.transaction(
      async (client) =>
        (
          await client.query<{ activity_name: string; grade: string }>(
            "SELECT e.activity_name,e.grade FROM extracurricular_records e JOIN reports r ON r.student_id=e.student_id AND r.semester_id=e.semester_id WHERE r.id=$1 ORDER BY e.activity_name",
            [input.reportId],
          )
        ).rows,
      input.schoolId,
    );
    const portfolio = input.snapshot.portfolio ?? await this.db.transaction(
      async (client) =>
        (
          await client.query<{
            original_filename: string;
            caption: string | null;
          }>(
            "SELECT original_filename,caption FROM portfolio_items WHERE report_id=$1 AND included_in_report=true ORDER BY created_at",
            [input.reportId],
          )
        ).rows,
      input.schoolId,
    );

    await this.ensureBucket();
    const logoKey = input.snapshot.school?.logo_storage_key;
    const logo = logoKey ? await this.readStoredImage(logoKey) : undefined;
    const logoDataUrl = logo ? `data:${logoKey?.endsWith(".png") ? "image/png" : "image/jpeg"};base64,${logo.toString("base64")}` : undefined;
    const photoKey = input.snapshot.student?.photo_storage_key;
    const photo = photoKey ? await this.readStoredImage(photoKey) : undefined;
    const photoDataUrl = photo ? `data:image/jpeg;base64,${photo.toString("base64")}` : undefined;
    const body = await this.measure(
      "report_pdf.rendered",
      () =>
        renderReportPdf({ ...input.snapshot, extracurricular, portfolio }, logoDataUrl, photoDataUrl),
      { report: true },
    );

    await this.measure(
      "object_storage.report_uploaded",
      () =>
        this.client.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: body,
            ContentType: "application/pdf",
            ContentDisposition: `attachment; filename="raport-v${input.versionNumber}.pdf"`,
          }),
        ),
      { bytes: body.length },
    );

    return key;
  }

  async assertStorageReady() {
    await this.ensureBucket();
  }

  async readPublishedReport(storageKey: string) {
    const object = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: storageKey }),
    );
    if (!object.Body) throw new Error("File PDF raport tidak tersedia");
    return Buffer.from(await object.Body.transformToByteArray());
  }

  async deleteStoredObject(storageKey: string) {
    await this.measure(
      "object_storage.object_deleted",
      () =>
        this.client.send(
          new DeleteObjectCommand({ Bucket: this.bucket, Key: storageKey }),
        ),
      {},
    );
  }

  async readStoredImage(storageKey: string) {
    const object = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: storageKey }),
    );
    if (!object.Body) throw new Error("Logo sekolah tidak tersedia");
    return Buffer.from(await object.Body.transformToByteArray());
  }

  async storeSchoolLogo(input: {
    schoolId: string;
    contentType: string;
    extension?: string;
    body: Buffer;
  }) {
    const extension = input.extension || "jpg";
    const key = `schools/${input.schoolId}/profile/logo-${crypto.randomUUID()}.${extension}`;
    await this.ensureBucket();
    await this.measure(
      "object_storage.logo_uploaded",
      () =>
        this.client.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: input.body,
            ContentType: input.contentType,
          }),
        ),
      { bytes: input.body.length },
    );
    return key;
  }

  async storeStudentPhoto(input: { schoolId: string; studentId: string; body: Buffer }) {
    const key = `schools/${input.schoolId}/students/${input.studentId}/photos/${crypto.randomUUID()}.jpg`;
    await this.ensureBucket();
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket, Key: key, Body: input.body, ContentType: "image/jpeg",
    }));
    return key;
  }

  async storePortfolioImage(input: {
    schoolId: string;
    reportId: string;
    filename: string;
    contentType: string;
    extension?: string;
    body: Buffer;
  }) {
    const extension = input.extension || "jpg";
    const key = `schools/${input.schoolId}/reports/${input.reportId}/portfolio/${crypto.randomUUID()}.${extension}`;
    await this.ensureBucket();
    await this.measure(
      "object_storage.portfolio_uploaded",
      () =>
        this.client.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: input.body,
            ContentType: input.contentType,
          }),
        ),
      { bytes: input.body.length },
    );
    return key;
  }

  private getStorage() {
    if (this.storage) return this.storage;

    const config = getObjectStorageConfig();
    this.storage = {
      bucket: config.bucket,
      client: new S3Client({
        region: config.region,
        endpoint: config.endpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
      }),
    };
    return this.storage;
  }

  private get bucket() {
    return this.getStorage().bucket;
  }

  private get client() {
    return this.getStorage().client;
  }

  private async ensureBucket() {
    if (!this.bucketReady) {
      this.bucketReady = (async () => {
        try {
          await this.client.send(
            new HeadBucketCommand({ Bucket: this.bucket }),
          );
        } catch {
          await this.client.send(
            new CreateBucketCommand({ Bucket: this.bucket }),
          );
        }
      })().catch((error) => {
        this.bucketReady = undefined;
        throw error;
      });
    }
    await this.bucketReady;
  }

  private async measure<T>(
    event: string,
    operation: () => Promise<T>,
    metadata: Record<string, unknown>,
  ) {
    const startedAt = performance.now();
    try {
      return await operation();
    } finally {
      this.logger.log({
        event,
        durationMs: Math.round(performance.now() - startedAt),
        ...metadata,
      });
    }
  }

}
