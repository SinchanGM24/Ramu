import { describe, expect, it, vi } from "vitest";
import { isKnownPlatformDevice } from "../src/platform/trusted-device-policy";
import { newTrustedDeviceToken, trustedDeviceTokenHash } from "../src/platform/trusted-device";

describe("platform trusted-device policy", () => {
  it("recognizes the registered user and browser token independently of network changes", async () => {
    const token = newTrustedDeviceToken();
    const expectedHash = trustedDeviceTokenHash(token);
    const store = { isTrusted: vi.fn(async (user: string, hash: string) => user === "admin" && hash === expectedHash) };
    const input = { userId: "admin", token, store };
    expect(await isKnownPlatformDevice(input)).toBe(true);
    expect(await isKnownPlatformDevice({ ...input, token: newTrustedDeviceToken() })).toBe(false);
    expect(await isKnownPlatformDevice({ ...input, userId: "other" })).toBe(false);
    expect(await isKnownPlatformDevice({ ...input, token: undefined })).toBe(false);
  });
  it("propagates storage errors rather than bypassing verification", async () => {
    const store = { isTrusted: vi.fn().mockRejectedValue(new Error("database unavailable")) };
    await expect(isKnownPlatformDevice({ userId: "admin", token: newTrustedDeviceToken(), store })).rejects.toThrow("database unavailable");
  });
});
