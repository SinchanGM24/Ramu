import {
  HttpException,
  HttpStatus,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService } from "../src/database/database.service";
import {
  rateLimitFingerprint,
  RequestRateLimiter,
} from "../src/common/request-rate-limiter";

describe("RequestRateLimiter", () => {
  it("refuses to start in production without the shared database", () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      expect(() => new RequestRateLimiter()).toThrow(
        "DatabaseService wajib tersedia di production",
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("allows normal requests, then rejects only after the configured limit", async () => {
    const limiter = RequestRateLimiter.withClock(() => 1_000);
    const rule = { key: "login:opaque-key", limit: 3, windowMs: 60_000 };

    expect((await limiter.consume(rule)).allowed).toBe(true);
    expect((await limiter.consume(rule)).allowed).toBe(true);
    expect((await limiter.consume(rule)).allowed).toBe(true);
    expect(await limiter.consume(rule)).toEqual({
      allowed: false,
      retryAfterSeconds: 60,
    });
  });

  it("resets a bucket after its time window", async () => {
    let now = 1_000;
    const limiter = RequestRateLimiter.withClock(() => now);
    const rule = { key: "parent:opaque-key", limit: 1, windowMs: 1_000 };

    await limiter.assert(rule);
    await expect(limiter.assert(rule)).rejects.toBeInstanceOf(HttpException);
    now += 1_000;
    await expect(limiter.assert(rule)).resolves.toBeUndefined();
  });

  it("uses an opaque fingerprint rather than storing raw IPs, emails, or tokens", () => {
    const raw = "guru.aisyah@example.test";
    expect(rateLimitFingerprint(raw)).not.toContain(raw);
    expect(rateLimitFingerprint(raw)).toHaveLength(64);
  });

  it("returns HTTP 429 after the limit is reached", async () => {
    const limiter = RequestRateLimiter.withClock(() => 1_000);
    const rule = { key: "register:opaque-key", limit: 1, windowMs: 60_000 };
    await limiter.assert(rule);
    await expect(limiter.assert(rule)).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it("uses the shared PostgreSQL function with a hashed key", async () => {
    const query = vi
      .fn()
      .mockResolvedValue({ rows: [{ allowed: true, retry_after_seconds: 0 }] });
    const limiter = new RequestRateLimiter({ query } as never);
    const rule = { key: "login:opaque-key", limit: 1, windowMs: 60_000 };

    expect(await limiter.consume(rule)).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    });
    expect(query).toHaveBeenCalledWith(
      "SELECT allowed, retry_after_seconds FROM public.consume_request_rate_limit($1, $2, $3)",
      [rateLimitFingerprint(rule.key), rule.limit, rule.windowMs],
    );
    expect(JSON.stringify(query.mock.calls)).not.toContain(rule.key);
  });

  it("returns HTTP 429 when PostgreSQL reports the limit was exceeded", async () => {
    const query = vi.fn().mockResolvedValue({
      rows: [{ allowed: false, retry_after_seconds: 42 }],
    });
    const limiter = new RequestRateLimiter({ query } as never);

    await expect(
      limiter.assert({ key: "login:opaque-key", limit: 1, windowMs: 60_000 }),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
      response: { retryAfterSeconds: 42 },
    });
  });

  it("fails closed and logs when PostgreSQL is unavailable", async () => {
    const query = vi.fn().mockRejectedValue(new Error("synthetic database error"));
    const logger = vi.spyOn(Logger.prototype, "error").mockImplementation(() => {});
    const limiter = new RequestRateLimiter({ query } as never);

    try {
      await expect(
        limiter.consume({
          key: "login:opaque-key",
          limit: 1,
          windowMs: 60_000,
        }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(logger).toHaveBeenCalled();
    } finally {
      logger.mockRestore();
    }
  });

  it("rejects invalid rate-limit rules before querying PostgreSQL", async () => {
    const query = vi.fn();
    const limiter = new RequestRateLimiter({ query } as never);

    await expect(
      limiter.consume({ key: "login:opaque-key", limit: 0, windowMs: 60_000 }),
    ).rejects.toThrow("Aturan rate limit tidak valid");
    expect(query).not.toHaveBeenCalled();
  });
});
