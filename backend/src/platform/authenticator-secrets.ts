import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/** The key is a randomly generated 32-byte base64url value held outside the database. */
function encryptionKey(encoded: string | undefined): Buffer {
  if (!encoded || !/^[A-Za-z0-9_-]{43}$/.test(encoded)) {
    throw new Error("PLATFORM_AUTHENTICATOR_KEY harus berupa kunci 32 byte dalam format base64url.");
  }
  const key = Buffer.from(encoded, "base64url");
  if (key.length !== 32 || key.toString("base64url") !== encoded) {
    throw new Error("PLATFORM_AUTHENTICATOR_KEY tidak valid.");
  }
  return key;
}

export function encryptAuthenticatorSecret(secret: Buffer, userId: string, encodedKey: string | undefined): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(encodedKey), nonce);
  cipher.setAAD(Buffer.from(`ramu:platform-authenticator:v1:${userId}`, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(secret), cipher.final()]);
  return ["v1", nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptAuthenticatorSecret(value: string, userId: string, encodedKey: string | undefined): Buffer {
  const parts = value.split(".");
  if (parts.length !== 4 || parts[0] !== "v1" || parts.slice(1).some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) {
    throw new Error("Rahasia autentikator tidak valid.");
  }
  const [, nonce, tag, ciphertext] = parts;
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(encodedKey), Buffer.from(nonce, "base64url"));
  decipher.setAAD(Buffer.from(`ramu:platform-authenticator:v1:${userId}`, "utf8"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]);
}

/** Recovery codes contain 128 random bits; only their hash is stored. */
export function createRecoveryCode(): string {
  return randomBytes(16).toString("hex").toUpperCase().match(/.{4}/g)!.join("-");
}

export function hashRecoveryCode(value: string): string | null {
  const normalized = value.replace(/-/g, "").toUpperCase();
  if (!/^[0-9A-F]{32}$/.test(normalized)) return null;
  return createHash("sha256").update(`ramu:platform-recovery:v1:${normalized}`).digest("hex");
}
