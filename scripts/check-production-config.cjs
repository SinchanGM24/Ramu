// Read only: inspect variable names and formats without printing credentials.
const errors = [];
const warnings = [];
const required = [
  "DATABASE_URL", "RATE_LIMIT_REDIS_URL", "FRONTEND_ORIGIN", "CRON_SECRET",
  "PARENT_ACCESS_CREDENTIAL_KEY", "PLATFORM_AUTHENTICATOR_KEY",
  "OBJECT_STORAGE_BUCKET", "OBJECT_STORAGE_REGION", "OBJECT_STORAGE_ACCESS_KEY",
  "OBJECT_STORAGE_SECRET_KEY",
];
for (const name of required) if (!process.env[name]?.trim()) errors.push(`${name} belum diatur`);

for (const [name, protocols] of [
  ["DATABASE_URL", ["postgres:", "postgresql:"]],
  ["RATE_LIMIT_REDIS_URL", ["rediss:"]],
  ["OBJECT_STORAGE_ENDPOINT", ["https:"]],
]) {
  if (!process.env[name]) continue;
  try {
    const url = new URL(process.env[name]);
    if (!protocols.includes(url.protocol) || ["localhost", "127.0.0.1", "::1"].includes(url.hostname)) {
      errors.push(`${name} bukan alamat produksi yang aman`);
    }
  } catch { errors.push(`${name} bukan URL yang valid`); }
}
if (process.env.FRONTEND_ORIGIN) {
  for (const value of process.env.FRONTEND_ORIGIN.split(",")) {
    try {
      const url = new URL(value.trim());
      if (url.protocol !== "https:" || url.origin !== value.trim().replace(/\/$/, "")) throw new Error();
    } catch { errors.push("FRONTEND_ORIGIN harus berisi origin HTTPS yang eksplisit"); }
  }
}
if (process.env.CRON_SECRET && process.env.CRON_SECRET.length < 16) errors.push("CRON_SECRET terlalu pendek");
if (process.env.PARENT_ACCESS_CREDENTIAL_KEY && process.env.PARENT_ACCESS_CREDENTIAL_KEY.length < 32) errors.push("PARENT_ACCESS_CREDENTIAL_KEY terlalu pendek");
const key = process.env.PLATFORM_AUTHENTICATOR_KEY;
if (key && (!/^[A-Za-z0-9_-]{43}$/.test(key) || Buffer.from(key, "base64url").toString("base64url") !== key)) {
  errors.push("PLATFORM_AUTHENTICATOR_KEY harus berupa 32 byte base64url");
}
if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") errors.push("Mode demo tidak boleh aktif di produksi");
if (process.env.VERCEL_SUPPORT_LARGE_REQUEST_BODY !== "1") errors.push("VERCEL_SUPPORT_LARGE_REQUEST_BODY=1 diperlukan untuk unggahan 5 MB");
else warnings.push("Unggahan besar Vercel masih beta dan memerlukan Fluid Compute serta Performance 4 GB; pastikan paket dan biaya mendukungnya");
if (process.env.TRUST_PROXY !== "true") warnings.push("Periksa TRUST_PROXY untuk IP klien dan rate limit di belakang Vercel");
if (process.env.DATABASE_MIGRATION_URL) warnings.push("Jangan simpan DATABASE_MIGRATION_URL pada runtime Vercel");
if (process.env.NEXT_PUBLIC_API_URL && /localhost|127\.0\.0\.1/i.test(process.env.NEXT_PUBLIC_API_URL)) errors.push("NEXT_PUBLIC_API_URL masih menunjuk localhost");
for (const message of warnings) console.log(`PERIKSA: ${message}`);
for (const message of errors) console.error(`GAGAL: ${message}`);
if (errors.length) process.exitCode = 1;
else console.log("Format konfigurasi produksi lulus; koneksi layanan dan izin tetap perlu diuji terpisah.");
