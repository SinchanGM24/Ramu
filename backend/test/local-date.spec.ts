import { describe, expect, it } from "vitest";
import { localDate as schoolLocalDate } from "../../frontend/src/lib/local-date";

describe("WITA calendar date", () => {
  it("changes day at midnight in Lombok", () => {
    expect(schoolLocalDate(new Date("2026-12-31T15:59:59Z"))).toBe("2026-12-31");
    expect(schoolLocalDate(new Date("2026-12-31T16:00:00Z"))).toBe("2027-01-01");
  });
  it("uses the configured school time zone independently of the device", () => {
    const instant = new Date("2028-01-31T16:30:00Z");
    expect(schoolLocalDate(instant, "Asia/Jakarta")).toBe("2028-01-31");
    expect(schoolLocalDate(instant, "Asia/Makassar")).toBe("2028-02-01");
    expect(schoolLocalDate(instant, "America/New_York")).toBe("2028-01-31");
  });
});
