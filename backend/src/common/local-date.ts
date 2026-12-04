import { BadRequestException } from "@nestjs/common";
import type { PoolClient } from "pg";

export const DOMICILE_TIME_ZONE = "Asia/Makassar";

export async function assertTimeZone(client: PoolClient, timeZone: string) {
  try { new Intl.DateTimeFormat("id-ID", { timeZone }); }
  catch { throw new BadRequestException("Zona waktu tidak valid. Pilih zona waktu yang tersedia."); }
  const valid = await client.query("SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=$1", [timeZone]);
  if (!valid.rowCount) throw new BadRequestException("Zona waktu tidak valid. Pilih zona waktu yang tersedia.");
}
