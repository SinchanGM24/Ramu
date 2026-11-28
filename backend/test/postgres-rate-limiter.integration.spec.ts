import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import type { DatabaseService } from "../src/database/database.service";
import { RequestRateLimiter } from "../src/common/request-rate-limiter";

const runIntegration =
  process.env.POSTGRES_RATE_LIMIT_INTEGRATION_TEST === "1";
const integrationDatabaseUrl =
  process.env.RATE_LIMIT_TEST_DATABASE_URL?.trim();

if (runIntegration && !integrationDatabaseUrl) {
  throw new Error(
    "RATE_LIMIT_TEST_DATABASE_URL wajib diatur untuk pengujian integrasi PostgreSQL.",
  );
}

const describeIntegration = runIntegration ? describe : describe.skip;

describeIntegration("PostgreSQL request rate limiter", () => {
  it("shares one atomic limit across two API instances", async () => {
    const firstPool = new Pool({
      connectionString: integrationDatabaseUrl,
      max: 2,
    });
    const secondPool = new Pool({
      connectionString: integrationDatabaseUrl,
      max: 2,
    });
    const firstInstance = new RequestRateLimiter({
      query: firstPool.query.bind(firstPool),
    } as unknown as DatabaseService);
    const secondInstance = new RequestRateLimiter({
      query: secondPool.query.bind(secondPool),
    } as unknown as DatabaseService);
    const rule = {
      key: `integration:${randomUUID()}`,
      limit: 5,
      windowMs: 60_000,
    };

    try {
      const results = await Promise.all(
        Array.from({ length: 20 }, (_, index) =>
          (index % 2 === 0 ? firstInstance : secondInstance).consume(rule),
        ),
      );

      expect(results.filter((result) => result.allowed)).toHaveLength(5);
      expect(results.filter((result) => !result.allowed)).toHaveLength(15);
      expect(
        results
          .filter((result) => !result.allowed)
          .every((result) => result.retryAfterSeconds > 0),
      ).toBe(true);
    } finally {
      await Promise.all([firstPool.end(), secondPool.end()]);
    }
  });
});
