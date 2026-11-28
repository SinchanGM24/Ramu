import { describe, expect, it, vi } from "vitest";
import { ForbiddenException } from "@nestjs/common";

const queue = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("../src/reports/vercel-publication-queue", () => ({
  enqueuePublicationMessages: queue.send,
}));

import { ReportPublicationJobsService } from "../src/reports/report-publication-jobs.service";
import { InternalMaintenanceController } from "../src/common/internal-maintenance.controller";

describe("publication recovery", () => {
  it("keeps the committed job available if sending the queue message fails", async () => {
    queue.send.mockRejectedValueOnce(new Error("offline"));
    const query = vi.fn()
      .mockResolvedValueOnce({ rowCount: 1, rows: [{ id: "report" }] })
      .mockResolvedValueOnce({ rows: [{ id: "job", school_id: "school" }] })
      .mockResolvedValueOnce({ rows: [{ id: "item" }] });
    const transaction = vi.fn(async (run) => run({ query }));
    const service = new ReportPublicationJobsService({ transaction } as never);
    const result = await service.enqueue({ schoolId: "school", actorUserId: "user", reportIds: ["report"] });
    expect(result.id).toBe("job");
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), "school");
    expect(queue.send).toHaveBeenCalledWith([{ jobId: "job", itemId: "item", schoolId: "school" }]);
  });

  it("reuses an already published version after a worker stops before recording the item", async () => {
    const writes: unknown[][] = [];
    const client = { query: vi.fn(async (sql: string, params: unknown[]) => {
      if (sql.includes("SELECT item.id")) return { rows: [{ id: "item", report_id: "report", attempts: 0, created_by: "user" }] };
      if (sql.includes("SELECT version.id")) return { rows: [{ id: "published-version" }] };
      if (sql.includes("count(*) FILTER")) return { rows: [{ completed: 1, failed: 0, pending: 0 }] };
      writes.push(params);
      return { rows: [] };
    }) };
    const transaction = vi.fn(async (run) => run(client));
    const service = new ReportPublicationJobsService({
      transaction,
      query: vi.fn().mockResolvedValue({ rows: [{ job_id: "job", school_id: "school" }] }),
    } as never);
    const publisher = vi.fn();
    service.registerPublisher(publisher);
    expect(await service.processNext()).toBe(true);
    expect(publisher).not.toHaveBeenCalled();
    expect(writes).toContainEqual(["published-version", "item", "school"]);
    for (const call of transaction.mock.calls) expect(call[1]).toBe("school");
  });

  it("defers an item while an earlier publication lock remains active without consuming retries", async () => {
    const client = { query: vi.fn(async (sql: string) => {
      if (sql.includes("SELECT item.id")) return { rows: [{ id: "item", report_id: "report", attempts: 1, created_by: "user", publication_lock_token: "locked", publication_locked_at: new Date() }] };
      if (sql.includes("count(*) FILTER")) return { rows: [{ completed: 0, failed: 0, pending: 1 }] };
      return { rows: [] };
    }) };
    const service = new ReportPublicationJobsService({
      transaction: async (run: (client: unknown) => unknown) => run(client),
      query: vi.fn().mockResolvedValue({ rows: [{ job_id: "job", school_id: "school" }] }),
    } as never);
    const publisher = vi.fn();
    service.registerPublisher(publisher);
    await service.processNext();
    expect(publisher).not.toHaveBeenCalled();
    const deferral = client.query.mock.calls.find(([sql]) => sql.includes("next_attempt_at=$1"));
    expect(deferral).toBeDefined();
    expect(deferral?.[0]).not.toContain("attempts=");
  });

  it("settles a failed job before asking the queue to retry", async () => {
    const client = { query: vi.fn(async (sql: string) => {
      if (sql.includes("SELECT item.id")) return { rows: [{ id: "item", report_id: "report", attempts: 2, created_by: "user" }] };
      if (sql.includes("SELECT version.id")) return { rows: [] };
      if (sql.includes("count(*) FILTER")) return { rows: [{ completed: 0, failed: 1, pending: 0 }] };
      return { rows: [] };
    }) };
    const service = new ReportPublicationJobsService({
      transaction: async (run: (client: unknown) => unknown) => run(client),
      query: vi.fn().mockResolvedValue({ rows: [{ job_id: "job", school_id: "school" }] }),
    } as never);
    service.registerPublisher(vi.fn().mockRejectedValue(new Error("storage unavailable")));
    await expect(service.processNext({ throwOnFailure: true })).rejects.toThrow("storage unavailable");
    expect(client.query.mock.calls.some(([sql]) => sql.includes("count(*) FILTER"))).toBe(true);
    expect(client.query.mock.calls.some(([sql]) => sql.includes("completed_count=$1"))).toBe(true);
  });

  it("protects recovery with the cron secret and bounds processing", async () => {
    const previous = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "test-secret-only";
    try {
      const jobs = { processNext: vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false), recoveryHealth: vi.fn().mockResolvedValue({ staleItems: 1, failedItems: 0 }) };
      const controller = new InternalMaintenanceController({} as never, jobs as never);
      await expect(controller.recoverPublications({ headers: {} } as never)).rejects.toBeInstanceOf(ForbiddenException);
      expect(jobs.processNext).not.toHaveBeenCalled();
      await expect(controller.recoverPublications({ headers: { authorization: "Bearer test-secret-only" } } as never)).resolves.toEqual({ processed: 1, staleItems: 1, failedItems: 0 });
      expect(jobs.processNext).toHaveBeenCalledTimes(2);
    } finally {
      if (previous === undefined) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = previous;
    }
  });
});
