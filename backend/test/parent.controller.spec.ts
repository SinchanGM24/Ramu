import { describe, expect, it } from "vitest";
import { UnauthorizedException } from "@nestjs/common";
import { ParentController } from "../src/parent/parent.controller";
import { RequestRateLimiter } from "../src/common/request-rate-limiter";

describe("ParentController", () => {
  it("exposes only current media availability alongside an unchanged book snapshot", async () => {
    const snapshot = { student: { name: "Alya" }, assessments: [{ code: "BSH" }] };
    const controller = new ParentController({ query: async (sql: string) => sql.includes("get_student_book_current_media")
      ? { rows: [{ media: { photoKey: "current/photo.jpg", logoKey: null } }] }
      : { rows: [{ version: { snapshot } }] } } as never, {} as never);
    const result = await controller.bookVersion({ cookies: { ramu_book_session: "session" } } as never, "00000000-0000-4000-8000-000000000001");
    expect(result).toEqual({ report: snapshot, media: { hasPhoto: true, hasLogo: false } });
    expect(JSON.stringify(result)).not.toContain("current/photo.jpg");
  });
  it("loads a school logo only from the authenticated book version", async () => {
    const queries: unknown[][] = [];
    const pdf = { readStoredImage: async (key: string) => { expect(key).toBe("schools/a/logo.png"); return Buffer.from("logo"); } };
    const controller = new ParentController({ query: async (_sql: string, values: unknown[]) => { queries.push(values); return { rows: [{ media: { logoKey: "schools/a/logo.png" } }] }; } } as never, pdf as never);
    const reply = { header: () => reply, send: (body: Buffer) => body };
    await expect(controller.bookVersionLogo({ cookies: { ramu_book_session: "session" } } as never, "00000000-0000-4000-8000-000000000001", reply as never)).resolves.toEqual(Buffer.from("logo"));
    expect(queries[0][1]).toBe("00000000-0000-4000-8000-000000000001");
    await expect(controller.bookVersionLogo({ cookies: {} } as never, "00000000-0000-4000-8000-000000000001", reply as never)).rejects.toBeInstanceOf(UnauthorizedException);
    const denied = new ParentController({ query: async () => ({ rows: [{ media: null }] }) } as never, pdf as never);
    await expect(denied.bookVersionLogo({ cookies: { ramu_book_session: "session" } } as never, "00000000-0000-4000-8000-000000000001", reply as never)).rejects.toThrow("Logo sekolah tidak tersedia.");
  });
  it("requires a valid legacy parent session before loading the logo", async () => {
    const pdf = { readStoredImage: async (key: string) => { expect(key).toBe("schools/a/logo.jpg"); return Buffer.from("logo"); } };
    const controller = new ParentController({ query: async () => ({ rows: [{ media: { logoKey: "schools/a/logo.jpg" } }] }) } as never, pdf as never);
    const reply = { header: () => reply, send: (body: Buffer) => body };
    await expect(controller.reportLogo({ cookies: { ramu_parent_session: "session" } } as never, reply as never)).resolves.toEqual(Buffer.from("logo"));
    await expect(controller.reportLogo({ cookies: {} } as never, reply as never)).rejects.toBeInstanceOf(UnauthorizedException);
  });
  it("rate limits repeated failed book verification before querying again", async () => {
    let queries = 0;
    const controller = new ParentController(
      { query: async () => { queries += 1; return { rows: [{ opened: false }] }; } } as never,
      {} as never,
      new RequestRateLimiter(),
    );
    const request = { ip: "203.0.113.6" } as never;
    const reply = { setCookie: () => undefined } as never;
    const body = { studentNumber: "123", token: "a".repeat(43) };
    for (let attempt = 0; attempt < 30; attempt += 1)
      await expect(controller.verifyBook(body, reply, request)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(controller.verifyBook(body, reply, request)).rejects.toMatchObject({ status: 429 });
    expect(queries).toBe(30);
  });
  it("does not issue a book session when the number or token is invalid", async () => {
    let cookieSet = false;
    const controller = new ParentController(
      { query: async () => ({ rows: [{ opened: false }] }) } as never,
      {} as never,
      new RequestRateLimiter(),
    );
    await expect(controller.verifyBook(
      { studentNumber: "123", token: "a".repeat(43) },
      { setCookie: () => { cookieSet = true; } } as never,
      { ip: "203.0.113.5" } as never,
    )).rejects.toBeInstanceOf(UnauthorizedException);
    expect(cookieSet).toBe(false);
  });

  it.each([22, 43])("uses a short-lived httpOnly cookie for a verified book with a %i-character token", async (length) => {
    let cookieOptions: Record<string, unknown> | undefined;
    const controller = new ParentController(
      { query: async () => ({ rows: [{ opened: true }] }) } as never,
      {} as never,
      new RequestRateLimiter(),
    );
    await controller.verifyBook(
      { studentNumber: "123", token: "a".repeat(length) },
      { setCookie: (_name: string, _value: string, options: Record<string, unknown>) => { cookieOptions = options; } } as never,
      { ip: "203.0.113.5" } as never,
    );
    expect(cookieOptions).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/api/parent/book" });
    expect((cookieOptions?.expires as Date).getTime() - Date.now()).toBeLessThanOrEqual(30 * 60_000);
  });
  it("limits repeated PIN verification before another database verification runs", async () => {
    let verificationCount = 0;
    const controller = new ParentController(
      {
        query: async (sql: string) => {
          if (sql.includes("verify_parent_report")) {
            verificationCount += 1;
            return { rows: [{ verify_parent_report: null }] };
          }
          return { rows: [] };
        },
      } as never,
      {} as never,
      new RequestRateLimiter(),
    );
    const request = { ip: "203.0.113.5" } as never;
    const body = { pin: "123456", token: "a-valid-parent-token-value" };

    for (let attempt = 0; attempt < 30; attempt += 1) {
      await expect(
        controller.verify(body, { setCookie: () => undefined } as never, request),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
    await expect(
      controller.verify(body, { setCookie: () => undefined } as never, request),
    ).rejects.toMatchObject({ status: 429 });
    expect(verificationCount).toBe(30);
  });

  it("returns an unauthorized error instead of a server error for an invalid PIN", async () => {
    const controller = new ParentController(
      {
        query: async () => ({ rows: [{ verify_parent_report: null }] }),
      } as never,
      {} as never,
    );

    await expect(
      controller.verify(
        { pin: "123456", token: "a-valid-parent-token-value" },
        { setCookie: () => undefined } as never,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("creates a parent session from the verified database function without directly reading report access", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const db = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        if (sql.includes("verify_parent_report")) {
          return {
            rows: [{ verify_parent_report: { reportVersionId: "version-a" } }],
          };
        }
        return { rows: [] };
      },
    };
    const reply = { setCookie: () => undefined };
    const pdf = {};
    const controller = new ParentController(db as never, pdf as never);

    await controller.verify(
      { pin: "123456", token: "a-valid-parent-token-value" },
      reply as never,
    );

    expect(queries[0].sql).toContain("verify_parent_report($1,$2)");
    expect(
      queries.some((query) => query.sql.includes("FROM report_access")),
    ).toBe(false);
    expect(
      queries.some((query) => query.sql.includes("parent_report_sessions")),
    ).toBe(true);
  });

  it("accepts the 18-character token format used by existing seed report access", async () => {
    const controller = new ParentController(
      {
        query: async (sql: string) => {
          if (sql.includes("verify_parent_report")) {
            return {
              rows: [{ verify_parent_report: { reportVersionId: "version-a" } }],
            };
          }
          return { rows: [] };
        },
      } as never,
      {} as never,
    );

    await expect(
      controller.verify(
        { pin: "123456", token: "demo-raport-tk-001" },
        { setCookie: () => undefined } as never,
      ),
    ).resolves.toMatchObject({ expiresAt: expect.any(Date) });
  });

  it("retrieves the report and PDF key only through scoped parent-session functions", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const db = {
      query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        if (sql.includes("get_parent_report_pdf_key")) {
          return { rows: [{ pdf_storage_key: "schools/a/reports/a.pdf" }] };
        }
        if (sql.includes("get_parent_report")) {
          return { rows: [{ report: { student: { name: "Alya" } } }] };
        }
        return { rows: [] };
      },
    };
    const pdf = {
      readPublishedReport: async () => Buffer.from("pdf"),
    };
    const controller = new ParentController(db as never, pdf as never);
    const request = { cookies: { ramu_parent_session: "parent-session" } };
    const reply = {
      header: () => reply,
      send: (value: Buffer) => value,
    };

    const report = await controller.report(request as never);
    await controller.reportPdf(request as never, reply as never);

    expect(report).toEqual({ report: { student: { name: "Alya" } }, media: { hasLogo: false, hasPhoto: false } });
    expect(
      queries.some((query) => query.sql.includes("get_parent_report($1)")),
    ).toBe(true);
    expect(
      queries.some((query) =>
        query.sql.includes("get_parent_report_pdf_key($1)"),
      ),
    ).toBe(true);
    expect(
      queries.some((query) => query.sql.includes("JOIN report_versions")),
    ).toBe(false);
  });
});
