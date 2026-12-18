import { describe, expect, it, vi } from "vitest";
import { AuthService } from "../src/auth/auth.service";
import { StudentPhotoController } from "../src/students/student-photo.controller";
import { ParentController } from "../src/parent/parent.controller";

const request = (role: string, schoolId = "school-a") => ({ auth: { role, schoolId, userId: "teacher-a", email: "a@example.test", sessionId: "session" } }) as never;

describe("student photo authorization", () => {
  it("does not read a photo belonging to another school", async () => {
    const readStoredImage = vi.fn();
    const query = vi.fn(async () => ({ rows: [], rowCount: 0 }));
    const controller = new StudentPhotoController(new AuthService({} as never), { transaction: async (cb: any) => cb({ query }) } as never, {} as never, { readStoredImage } as never, {} as never);
    await expect(controller.get(request("SCHOOL_ADMIN"), "other-student", {} as never)).rejects.toThrow("Murid tidak ditemukan");
    expect(query.mock.calls[0][1]).toEqual(["other-student", "school-a"]);
    expect(readStoredImage).not.toHaveBeenCalled();
  });

  it("denies an unassigned teacher before accepting an upload", async () => {
    const file = vi.fn();
    const query = vi.fn(async (sql: string) => sql.startsWith("SELECT photo_storage_key") ? { rows: [{ photo_storage_key: null }], rowCount: 1 } : { rows: [], rowCount: 0 });
    const controller = new StudentPhotoController(new AuthService({} as never), { transaction: async (cb: any) => cb({ query }) } as never, {} as never, {} as never, {} as never);
    const req = { ...(request("TEACHER") as any), file };
    await expect(controller.upload(req, "student-a")).rejects.toThrow("bukan bagian dari kelas penugasan");
    expect(file).not.toHaveBeenCalled();
  });

  it("denies photo uploads by a principal", async () => {
    const controller = new StudentPhotoController(new AuthService({} as never), {} as never, {} as never, {} as never, {} as never);
    await expect(controller.upload(request("PRINCIPAL"), "student-a")).rejects.toThrow("Sesi atau akses tidak valid");
  });

  it("only reads a parent photo after the requested report version is authorized", async () => {
    const readStoredImage = vi.fn();
    const query = vi.fn(async () => ({ rows: [{ media: null }] }));
    const controller = new ParentController({ query } as never, { readStoredImage } as never);
    await expect(controller.bookVersionPhoto({ cookies: { ramu_book_session: "session" } } as never, "00000000-0000-4000-8000-000000000001", {} as never)).rejects.toThrow("Foto murid tidak tersedia");
    expect(query).toHaveBeenCalledWith(expect.stringContaining("get_student_book_current_media"), expect.arrayContaining(["00000000-0000-4000-8000-000000000001"]));
    expect(readStoredImage).not.toHaveBeenCalled();
  });

  it("serves the current photo returned by the scoped function and prevents caching", async () => {
    const readStoredImage = vi.fn(async () => Buffer.from("photo"));
    const query = vi.fn(async () => ({ rows: [{ media: { photoKey: "current/photo.jpg", logoKey: null } }] }));
    const headers: Record<string, string> = {};
    const reply = { header: (key: string, value: string) => { headers[key] = value; return reply; }, send: (data: Buffer) => data };
    const controller = new ParentController({ query } as never, { readStoredImage } as never);
    await expect(controller.bookVersionPhoto({ cookies: { ramu_book_session: "session" } } as never, "00000000-0000-4000-8000-000000000001", reply as never)).resolves.toEqual(Buffer.from("photo"));
    expect(readStoredImage).toHaveBeenCalledWith("current/photo.jpg");
    expect(headers["Cache-Control"]).toBe("private, no-store");
  });
});
