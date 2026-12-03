import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function key() {
  const secret = process.env.PARENT_ACCESS_CREDENTIAL_KEY;
  if (!secret && process.env.NODE_ENV === "production")
    throw new Error("Kunci enkripsi akses wali belum dikonfigurasi");
  return createHash("sha256").update("ramu:report-book-token:v1:").update(secret || "ramu-development-book-token-key").digest();
}

function aad(schoolId: string, studentId: string) {
  return Buffer.from(`ramu:report-book:v1:${schoolId}:${studentId}`, "utf8");
}

export function encryptBookToken(token: string, schoolId: string, studentId: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  cipher.setAAD(aad(schoolId, studentId));
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return ["v1", nonce.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function decryptBookToken(value: string, schoolId: string, studentId: string) {
  const parts = value.split(".");
  if (parts.length !== 4 || parts[0] !== "v1" || parts.slice(1).some((part) => !/^[A-Za-z0-9_-]+$/.test(part))) throw new Error("Token buku tidak dapat dibaca.");
  const [, nonce, tag, ciphertext] = parts;
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(nonce, "base64url"));
  decipher.setAAD(aad(schoolId, studentId));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}
