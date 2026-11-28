import { createHash, randomBytes } from "node:crypto";

export const trustedDeviceCookie = "ramu_platform_device";

export function newTrustedDeviceToken(): string {
  return randomBytes(32).toString("base64url");
}

export function trustedDeviceTokenHash(token: string): string | null {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const decoded = Buffer.from(token, "base64url");
  if (decoded.length !== 32 || decoded.toString("base64url") !== token) return null;
  return createHash("sha256").update(token).digest("hex");
}

export function trustedDeviceLabel(userAgent: string | undefined): string {
  if (!userAgent) return "Browser";
  const browser = /Edg\//i.test(userAgent) ? "Edge" : /Firefox\//i.test(userAgent) ? "Firefox" : /(?:Chrome|CriOS)\//i.test(userAgent) ? "Chrome" : /Safari\//i.test(userAgent) ? "Safari" : "Browser";
  const system = /Android/i.test(userAgent) ? "Android" : /iPhone|iPad/i.test(userAgent) ? "iPhone atau iPad" : /Windows/i.test(userAgent) ? "Windows" : /Macintosh/i.test(userAgent) ? "Mac" : /Linux/i.test(userAgent) ? "Linux" : "perangkat tidak diketahui";
  return `${browser} · ${system}`;
}
