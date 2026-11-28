import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createHash } from "crypto";
import { DatabaseService } from "../database/database.service";

export type RateLimitRule = {
  key: string;
  limit: number;
  windowMs: number;
};

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

const maxBuckets = 10_000;
const maximumWindowMs = 7 * 24 * 60 * 60 * 1000;
const maximumLimit = 1_000_000;

export function rateLimitFingerprint(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * PostgreSQL makes this limiter shared and atomic across API instances. The
 * bounded in-memory implementation is only for local tests and development.
 */
@Injectable()
export class RequestRateLimiter {
  private readonly logger = new Logger(RequestRateLimiter.name);
  private readonly buckets = new Map<string, RateLimitBucket>();
  private now: () => number = () => Date.now();

  constructor(@Optional() private readonly database?: DatabaseService) {
    if (!database && process.env.NODE_ENV === "production") {
      throw new Error(
        "DatabaseService wajib tersedia di production untuk melindungi semua instance API.",
      );
    }
  }

  static withClock(now: () => number) {
    const limiter = new RequestRateLimiter();
    limiter.now = now;
    return limiter;
  }

  async assert(rule: RateLimitRule) {
    const result = await this.consume(rule);
    if (result.allowed) return;

    throw new HttpException(
      {
        message: "Terlalu banyak percobaan. Silakan coba lagi beberapa saat.",
        retryAfterSeconds: result.retryAfterSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  async consume(rule: RateLimitRule) {
    if (!rule.key.trim()) throw new Error("Kunci rate limit tidak boleh kosong.");
    if (
      !Number.isSafeInteger(rule.limit) ||
      rule.limit < 1 ||
      rule.limit > maximumLimit ||
      !Number.isSafeInteger(rule.windowMs) ||
      rule.windowMs < 1 ||
      rule.windowMs > maximumWindowMs
    ) {
      throw new Error("Aturan rate limit tidak valid.");
    }

    if (this.database) return this.consumeWithPostgres(this.database, rule);

    const timestamp = this.now();
    this.prune(timestamp);
    const bucket = this.buckets.get(rule.key);

    if (!bucket || bucket.resetAt <= timestamp) {
      this.buckets.set(rule.key, {
        count: 1,
        resetAt: timestamp + rule.windowMs,
      });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (bucket.count >= rule.limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((bucket.resetAt - timestamp) / 1000),
        ),
      };
    }

    bucket.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  private async consumeWithPostgres(
    database: DatabaseService,
    rule: RateLimitRule,
  ) {
    try {
      const result = await database.query<{
        allowed: boolean;
        retry_after_seconds: number | string;
      }>(
        "SELECT allowed, retry_after_seconds FROM public.consume_request_rate_limit($1, $2, $3)",
        [rateLimitFingerprint(rule.key), rule.limit, rule.windowMs],
      );
      const row = result.rows[0];
      const retryAfterSeconds = Number(row?.retry_after_seconds);
      if (
        typeof row?.allowed !== "boolean" ||
        !Number.isSafeInteger(retryAfterSeconds) ||
        retryAfterSeconds < 0
      ) {
        throw new Error("Respons PostgreSQL rate limit tidak valid.");
      }
      return {
        allowed: row.allowed,
        retryAfterSeconds,
      };
    } catch (error) {
      this.logger.error(
        "Penyimpanan PostgreSQL untuk rate limit tidak tersedia.",
        error instanceof Error ? error.stack : undefined,
      );
      throw new ServiceUnavailableException(
        "Layanan perlindungan permintaan sementara tidak tersedia.",
      );
    }
  }

  private prune(timestamp: number) {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= timestamp) this.buckets.delete(key);
    }

    while (this.buckets.size >= maxBuckets) {
      const oldest = this.buckets.keys().next().value;
      if (!oldest) break;
      this.buckets.delete(oldest);
    }
  }
}
