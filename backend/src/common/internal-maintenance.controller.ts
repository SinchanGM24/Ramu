import { Controller, ForbiddenException, Get, Logger, Post, Req } from "@nestjs/common";
import type { FastifyRequest } from "fastify";
import { ReportPublicationJobsService } from "../reports/report-publication-jobs.service";
import { DataRetentionService } from "./data-retention.service";

@Controller("internal")
export class InternalMaintenanceController {
  private readonly logger = new Logger(InternalMaintenanceController.name);
  constructor(
    private readonly retention: DataRetentionService,
    private readonly publicationJobs: ReportPublicationJobsService,
  ) {}

  @Get("retention/cleanup")
  async runRetentionFromCron(@Req() request: FastifyRequest) {
    this.assertCronSecret(request);
    await this.retention.runCleanup();
    return { ok: true };
  }

  @Post("retention/cleanup")
  async runRetentionManually(@Req() request: FastifyRequest) {
    this.assertCronSecret(request);
    await this.retention.runCleanup();
    return { ok: true };
  }

  @Post("report-publications/process-next")
  async processNextPublication(@Req() request: FastifyRequest) {
    this.assertCronSecret(request);
    return { processed: await this.publicationJobs.processNext() };
  }

  @Get("report-publications/recover")
  async recoverPublications(@Req() request: FastifyRequest) {
    this.assertCronSecret(request);
    const deadline = Date.now() + 40_000;
    let processed = 0;
    while (processed < 20 && Date.now() < deadline) {
      if (!(await this.publicationJobs.processNext())) break;
      processed += 1;
    }
    const health = await this.publicationJobs.recoveryHealth();
    this.logger.log({ event: "report_publication.recovery_completed", processed, ...health });
    return { processed, ...health };
  }

  private assertCronSecret(request: FastifyRequest) {
    const secret = process.env.CRON_SECRET;
    if (!secret || request.headers.authorization !== `Bearer ${secret}`) {
      throw new ForbiddenException("Akses pekerjaan internal tidak valid.");
    }
  }
}
