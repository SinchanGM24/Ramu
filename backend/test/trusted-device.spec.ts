import { describe, expect, it } from "vitest";
import { newTrustedDeviceToken, trustedDeviceLabel, trustedDeviceTokenHash } from "../src/platform/trusted-device";

describe("trusted platform devices", () => {
  it("generates independent high-entropy device tokens and stores only a verifier", () => {
    const first = newTrustedDeviceToken();
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newTrustedDeviceToken()).not.toBe(first);
    expect(trustedDeviceTokenHash(first)).toHaveLength(64);
    expect(trustedDeviceTokenHash("invalid")).toBeNull();
  });
  it("shows a concise browser name without exposing the raw user agent", () => {
    expect(trustedDeviceLabel("Mozilla/5.0 (Windows NT 10.0) Chrome/123.0 Edg/123.0")).toBe("Edge · Windows");
    expect(trustedDeviceLabel(undefined)).toBe("Browser");
  });
});
