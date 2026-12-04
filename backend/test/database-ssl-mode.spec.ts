import { describe, expect, it } from "vitest";
import { normalizeRuntimeConnectionString } from "../src/database/database.service";

describe("runtime database SSL mode", () => {
  it.each(["prefer", "require", "verify-ca"])("keeps certificate and hostname verification for %s", (mode) => {
    const input = `postgresql://user:secret@example.test/db?sslmode=${mode}&channel_binding=require`;
    const result = new URL(normalizeRuntimeConnectionString(input)!);
    expect(result.searchParams.get("sslmode")).toBe("verify-full");
    expect(result.searchParams.get("channel_binding")).toBe("require");
    expect(result.password).toBe("secret");
  });

  it.each([
    "postgresql://user:secret@example.test/db?sslmode=require&uselibpqcompat=true",
    "postgresql://user:secret@example.test/db?sslmode=disable",
    "postgresql://user:secret@example.test/db?sslmode=verify-full",
    "postgresql://user:secret@localhost/db",
    "not a connection string",
  ])("preserves explicit or unrelated settings: %s", (input) => {
    expect(normalizeRuntimeConnectionString(input)).toBe(input);
  });
});
