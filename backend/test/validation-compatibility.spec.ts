import { describe, expect, it } from "vitest";
import { z } from "zod";
import { z as legacy } from "zod/v3";

describe("validator compatibility", () => {
  it("accepts the same PostgreSQL UUID formats as before the Zod upgrade", () => {
    const values = [
      "00000000-0000-0000-0000-000000000001",
      "00000000-0000-0000-0000-000000000000",
      "550e8400-e29b-41d4-a716-446655440000",
      "FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF",
      "not-a-uuid",
      "550e8400-e29b-41d4-a716-44665544000",
    ];
    for (const value of values) {
      expect(z.string().guid().safeParse(value).success).toBe(legacy.string().uuid().safeParse(value).success);
    }
  });

  it("preserves common email and paginated-query validation", () => {
    const emails = ["guru@example.com", "guru+kelas@example.co.id", "invalid", "a..b@example.com"];
    for (const email of emails) expect(z.string().email().safeParse(email).success).toBe(legacy.string().email().safeParse(email).success);
    for (const value of [undefined, "1", "0", "2.5", "-1", "", "abc"]) {
      const before = legacy.coerce.number().int().min(1).default(1).safeParse(value);
      const after = z.coerce.number().int().min(1).default(1).safeParse(value);
      expect(after.success).toBe(before.success);
      if (before.success && after.success) expect(after.data).toBe(before.data);
    }
  });
});
