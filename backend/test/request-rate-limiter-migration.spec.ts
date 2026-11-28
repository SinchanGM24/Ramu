import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("PostgreSQL rate limiter migration", () => {
  it("uses restricted atomic functions and hides the backing table", async () => {
    const migration = await readFile(
      resolve(
        process.cwd(),
        "src/database/migrations/060_postgres_rate_limit_buckets.sql",
      ),
      "utf8",
    );

    expect(migration).toContain(
      "CREATE TABLE public.request_rate_limit_buckets",
    );
    expect(migration).toContain("FOR UPDATE");
    expect(migration).toContain("SECURITY DEFINER");
    expect(migration).toContain("SET search_path = pg_catalog");
    expect(migration).toContain(
      "REVOKE ALL ON TABLE public.request_rate_limit_buckets FROM PUBLIC, ramu_app",
    );
    expect(migration).toContain(
      "GRANT EXECUTE ON FUNCTION public.consume_request_rate_limit(text, integer, integer)",
    );
    expect(migration).toContain(
      "public.prune_expired_request_rate_limit_buckets(integer)",
    );
  });
});
