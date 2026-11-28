import { createHmac, timingSafeEqual } from "crypto";

/** RFC 6238 TOTP with a SHA-1 key, 30-second step, and six digits. */
export function totpAt(secret: Buffer, counter: number): string {
  if (!Number.isSafeInteger(counter) || counter < 0) throw new Error("Invalid TOTP counter");
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", secret).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 1_000_000).padStart(6, "0");
}

/** Returns the matched time step so callers can prevent replay atomically. */
export function matchTotp(secret: Buffer, code: string, nowMs = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = Math.floor(nowMs / 30_000);
  const candidate = Buffer.from(code, "ascii");
  for (const counter of [current, current - 1]) {
    if (counter < 0) continue;
    if (timingSafeEqual(Buffer.from(totpAt(secret, counter), "ascii"), candidate)) return counter;
  }
  return null;
}

export function encodeBase32(input: Buffer): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of input) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      output += alphabet[(value >>> bits) & 31];
    }
  }
  if (bits) output += alphabet[(value << (5 - bits)) & 31];
  return output;
}

/** Builds the standard provisioning URI locally; it must never be sent to a QR service. */
export function authenticatorProvisioningUri(secret: Buffer, email: string): string {
  if (secret.length < 20 || !email.trim()) throw new Error("Data autentikator tidak valid.");
  const label = encodeURIComponent(`RAMU:${email.trim()}`);
  const query = new URLSearchParams({
    secret: encodeBase32(secret),
    issuer: "RAMU",
    algorithm: "SHA1",
    digits: "6",
    period: "30",
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}
