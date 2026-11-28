import { Injectable, Logger } from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { enqueuePublicationMessages } from "./vercel-publication-queue";

type PublicationJob = {
  id: string;
  school_id: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  total_count: number;
  completed_count: number;
  failed_count: number;
  last_error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

type Publisher = (input: {
  schoolId: string;
  actorUserId: string;
  reportId: string;
}) => Promise<{ id: string }>;

const maxAttemptsPerItem = 3;
@Injectable()
export class ReportPublicationJobsService {
  private readonly logger = new Logger(ReportPublicationJobsService.name);
  private publisher: Publisher | undefined;

  constructor(private readonly db: DatabaseService) {}

  registerPublisher(publisher: Publisher) {
    this.publisher = publisher;
  }

  async enqueue(input: {
    schoolId: string;
    actorUserId: string;
    reportIds: string[];
    semesterId?: string;
  }) {
    const reportIds = [...new Set(input.reportIds)];
    if (!reportIds.length) {
      throw new Error("Tidak ada raport yang dapat diterbitkan.");
    }

    const created = await this.db.transaction(async (client) => {
      const reports = await client.query<{ id: string }>(
        `SELECT id
         FROM reports
         WHERE school_id=$1 AND id=ANY($2::uuid[]) AND status='APPROVED'
         FOR UPDATE`,
        [input.schoolId, reportIds],
      );
      if (reports.rowCount !== reportIds.length) {
        throw new Error("Sebagian raport tidak tersedia atau belum disetujui.");
      }

      const job = (
        await client.query<PublicationJob>(
          `INSERT INTO report_publication_jobs(school_id,created_by,semester_id,total_count)
           VALUES($1,$2,$3,$4)
           RETURNING *`,
          [
            input.schoolId,
            input.actorUserId,
            input.semesterId ?? null,
            reportIds.length,
          ],
        )
      ).rows[0];
      const items = await client.query<{ id: string }>(
        `INSERT INTO report_publication_job_items(school_id,job_id,report_id)
         SELECT $1,$2,unnest($3::uuid[])
         RETURNING id`,
        [input.schoolId, job.id, reportIds],
      );
      return { job, itemIds: items.rows.map((item) => item.id) };
    }, input.schoolId);
    try {
      await enqueuePublicationMessages(
        created.itemIds.map((itemId) => ({
          jobId: created.job.id,
          itemId,
          schoolId: input.schoolId,
        })),
      );
    } catch {
      // The database transaction has committed. Recovery will claim the job;
      // reporting failure here would invite a duplicate submission by the user.
      this.logger.error({ event: "report_publication.queue_dispatch_failed", jobId: created.job.id });
    }
    return created.job;
  }

  async getJob(input: { schoolId: string; jobId: string }) {
    return this.db.transaction(async (client) => {
      const job = (
        await client.query<PublicationJob>(
          `SELECT * FROM report_publication_jobs WHERE id=$1 AND school_id=$2`,
          [input.jobId, input.schoolId],
        )
      ).rows[0];
      if (!job) return null;
      const items = (
        await client.query<{
          status: string;
          count: number;
        }>(
          `SELECT status,count(*)::int AS count
           FROM report_publication_job_items
           WHERE job_id=$1 AND school_id=$2
           GROUP BY status`,
          [input.jobId, input.schoolId],
        )
      ).rows;
      return { ...job, items };
    }, input.schoolId);
  }

  async processNext({ throwOnFailure = false }: { throwOnFailure?: boolean } = {}) {
    if (!this.publisher) return false;
    const claimed = await this.claimNext();
    if (!claimed) return false;
    await this.process(claimed, throwOnFailure);
    return true;
  }

  async recoveryHealth() {
    const result = await this.db.query<{ stale_items: string; failed_items: string }>(
      "SELECT * FROM public.publication_queue_health()",
    );
    return {
      staleItems: Number(result.rows[0]?.stale_items ?? 0),
      failedItems: Number(result.rows[0]?.failed_items ?? 0),
    };
  }

  private async claimNext() {
    const result = await this.db.query<{ job_id: string; school_id: string }>(
      "SELECT * FROM claim_next_report_publication_job()",
    );
    return result.rows[0] ?? null;
  }

  private async process(
    job: { job_id: string; school_id: string },
    throwOnFailure: boolean,
  ) {
    const claimedItem = await this.db.transaction(async (client) => {
      const item = (
        await client.query<{
          id: string;
          report_id: string;
          attempts: number;
          created_by: string;
          publication_lock_token: string | null;
          publication_locked_at: Date | string | null;
        }>(
          `SELECT item.id,item.report_id,item.attempts,job.created_by,
                  report.publication_lock_token,report.publication_locked_at
           FROM report_publication_job_items item
           JOIN report_publication_jobs job ON job.id=item.job_id AND job.school_id=item.school_id
           JOIN reports report ON report.id=item.report_id AND report.school_id=item.school_id
           WHERE item.job_id=$1 AND item.school_id=$2
             AND (
               (item.status='QUEUED' AND item.next_attempt_at<=now())
               OR (item.status='PROCESSING' AND item.locked_until<now())
             )
           ORDER BY item.created_at
           FOR UPDATE SKIP LOCKED
           LIMIT 1`,
          [job.job_id, job.school_id],
        )
      ).rows[0];
      if (!item) return null;
      await client.query(
        `UPDATE report_publication_job_items
         SET status='PROCESSING',locked_until=now()+interval '10 minutes',updated_at=now()
         WHERE id=$1 AND school_id=$2`,
        [item.id, job.school_id],
      );
      return item;
    }, job.school_id);

    if (!claimedItem) {
      await this.finishIfSettled(job);
      return;
    }

    const lockExpiresAt = claimedItem.publication_lock_token && claimedItem.publication_locked_at
      ? new Date(claimedItem.publication_locked_at).getTime() + 15 * 60_000
      : 0;
    if (lockExpiresAt > Date.now()) {
      await this.db.transaction(async (client) => {
        await client.query(
          `UPDATE report_publication_job_items
           SET status='QUEUED',locked_until=NULL,next_attempt_at=$1,updated_at=now()
           WHERE id=$2 AND school_id=$3`,
          [new Date(lockExpiresAt + 1000), claimedItem.id, job.school_id],
        );
      }, job.school_id);
      await this.finishIfSettled(job);
      return;
    }

    try {
      // A worker can stop after publishing commits but before recording the item.
      // Reuse the immutable published version instead of trying to publish again.
      const existing = await this.db.transaction(async (client) => (
        await client.query<{ id: string }>(
          `SELECT version.id FROM report_versions version
           JOIN reports report ON report.id=version.report_id AND report.school_id=version.school_id
           WHERE report.id=$1 AND report.school_id=$2 AND report.status='PUBLISHED'
           ORDER BY version.version_number DESC LIMIT 1`,
          [claimedItem.report_id, job.school_id],
        )
      ).rows[0], job.school_id);
      const published = existing ?? await this.publisher!({
          schoolId: job.school_id,
          actorUserId: claimedItem.created_by,
          reportId: claimedItem.report_id,
        });
      await this.db.transaction(async (client) => {
        await client.query(
          `UPDATE report_publication_job_items
           SET status='PUBLISHED',published_version_id=$1,locked_until=NULL,last_error=NULL,updated_at=now()
           WHERE id=$2 AND school_id=$3`,
          [published.id, claimedItem.id, job.school_id],
        );
      }, job.school_id);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message.slice(0, 1000)
          : "Publikasi gagal";
      const attempts = claimedItem.attempts + 1;
      await this.db.transaction(async (client) => {
        await client.query(
          `UPDATE report_publication_job_items
           SET status=$1,attempts=$2,next_attempt_at=now()+make_interval(secs => $3),locked_until=NULL,last_error=$4,updated_at=now()
           WHERE id=$5 AND school_id=$6`,
          [
            attempts >= maxAttemptsPerItem ? "FAILED" : "QUEUED",
            attempts,
            Math.min(2 ** attempts * 10, 300),
            message,
            claimedItem.id,
            job.school_id,
          ],
        );
        await client.query(
          `UPDATE report_publication_jobs
           SET status='QUEUED',locked_until=NULL,last_error=$1,updated_at=now()
           WHERE id=$2 AND school_id=$3`,
          [message, job.job_id, job.school_id],
        );
      }, job.school_id);
      this.logger.error({
        event: "report_publication.failed",
        jobId: job.job_id,
      });
      await this.finishIfSettled(job);
      if (throwOnFailure) throw error;
      return;
    }
    await this.finishIfSettled(job);
  }

  private async finishIfSettled(job: { job_id: string; school_id: string }) {
    await this.db.transaction(async (client) => {
      const totals = (
        await client.query<{
          completed: number;
          failed: number;
          pending: number;
        }>(
          `SELECT
             count(*) FILTER (WHERE status='PUBLISHED')::int AS completed,
             count(*) FILTER (WHERE status='FAILED')::int AS failed,
             count(*) FILTER (WHERE status IN ('QUEUED','PROCESSING'))::int AS pending
           FROM report_publication_job_items
           WHERE job_id=$1 AND school_id=$2`,
          [job.job_id, job.school_id],
        )
      ).rows[0];
      await client.query(
        `UPDATE report_publication_jobs
         SET completed_count=$1,failed_count=$2,
             status=CASE WHEN $3=0 THEN CASE WHEN $2>0 THEN 'FAILED' ELSE 'COMPLETED' END ELSE 'QUEUED' END,
             locked_until=NULL,
             finished_at=CASE WHEN $3=0 THEN now() ELSE NULL END,
             updated_at=now()
         WHERE id=$4 AND school_id=$5`,
        [
          totals.completed,
          totals.failed,
          totals.pending,
          job.job_id,
          job.school_id,
        ],
      );
    }, job.school_id);
  }
}
