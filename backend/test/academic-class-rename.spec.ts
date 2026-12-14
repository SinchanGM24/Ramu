import { describe, expect, it } from "vitest";
import { AcademicController } from "../src/academic/academic.controller";
import { AuthService } from "../src/auth/auth.service";

const actor = (role: string) => ({ auth: { userId: "user-1", schoolId: "school-1", role, email: "admin@example.test", sessionId: "session-1" } }) as never;

describe("class group changes", () => {
  it("returns age ranges for both staff and assigned teachers", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const client = { query: async (sql: string, values: unknown[]) => { queries.push({ sql, values }); return { rows: [] }; } };
    const db = { transaction: async (callback: (client: any) => unknown) => callback(client) };
    const controller = new AcademicController(new AuthService({} as never), db as never, {} as never);
    await controller.listClassGroups(actor("SCHOOL_ADMIN"));
    await controller.listClassGroups(actor("TEACHER"));
    expect(queries[0].sql).toContain("age_min,age_max");
    expect(queries[0].values).toEqual(["school-1"]);
    expect(queries[1].sql).toContain("grouping.age_min,grouping.age_max");
    expect(queries[1].values).toEqual(["school-1", "user-1"]);
  });

  it("renames only the current school's group without changing its status and records the change", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    const records: any[] = [];
    const client = { query: async (sql: string, values: unknown[]) => { queries.push({ sql, values }); return { rows: [{ id: "group-1", name: "Melati", is_active: false }] }; } };
    const db = { transaction: async (callback: (client: any) => unknown, schoolId: string) => { expect(schoolId).toBe("school-1"); return callback(client); } };
    const controller = new AcademicController(new AuthService({} as never), db as never, { record: async (event: any) => records.push(event) } as never);
    await expect(controller.updateClassGroup(actor("SCHOOL_ADMIN"), "group-1", { name: " Melati " })).resolves.toMatchObject({ name: "Melati", is_active: false });
    expect(queries[0].sql).toContain("WHERE id=$1 AND school_id=$2");
    expect(queries[0].values).toEqual(["group-1", "school-1", "Melati", null]);
    expect(records[0]).toMatchObject({ schoolId: "school-1", action: "class_group.updated", entityId: "group-1", metadata: { name: "Melati", isActive: false } });
    await controller.updateClassGroup(actor("SCHOOL_ADMIN"), "group-1", { isActive: true });
    expect(queries[1].values).toEqual(["group-1", "school-1", null, true]);
    await expect(controller.updateClassGroup(actor("SCHOOL_ADMIN"), "group-1", { ageMin: 4, ageMax: 5 })).rejects.toThrow("Kategori usia tidak dapat diubah");
    await expect(controller.updateClassGroup(actor("SCHOOL_ADMIN"), "group-1", { ageMin: null, ageMax: null })).rejects.toThrow();
    await expect(controller.updateClassGroup(actor("SCHOOL_ADMIN"), "group-1", { ageMin: 5, ageMax: 4 })).rejects.toThrow();
    await expect(controller.updateClassGroup(actor("SCHOOL_ADMIN"), "group-1", { ageMin: 4 })).rejects.toThrow();
  });

  it("reuses an existing group only when its age matches", async () => {
    const queries: Array<{ sql: string; values: unknown[] }> = [];
    let groupExistsWithSameAge = true;
    const client = { query: async (sql: string, values: unknown[]) => {
      queries.push({ sql, values });
      if (sql.startsWith("SELECT 1 FROM academic_years")) return { rowCount: 1, rows: [{ id: "year" }] };
      if (sql.startsWith("INSERT INTO class_groups")) return { rows: groupExistsWithSameAge ? [{ id: "group-1" }] : [] };
      return { rows: [{ id: "period-1" }] };
    } };
    const db = { transaction: async (callback: (client: any) => unknown, schoolId: string) => {
      expect(schoolId).toBe("school-1");
      return callback(client);
    } };
    const controller = new AcademicController(new AuthService({} as never), db as never, { record: async () => undefined } as never);
    const input = { name: "Melati", academicYearId: "d06d71b9-67eb-4c5c-9af5-f036e7d4c010", ageMin: 3, ageMax: 4 };
    await expect(controller.createClassPeriod(actor("SCHOOL_ADMIN"), input)).resolves.toMatchObject({ id: "period-1" });
    expect(queries[1].sql).toContain("WHERE class_groups.age_min=EXCLUDED.age_min AND class_groups.age_max=EXCLUDED.age_max");
    expect(queries[1].values).toEqual(["school-1", "Melati", 3, 4]);
    groupExistsWithSameAge = false;
    await expect(controller.createClassPeriod(actor("SCHOOL_ADMIN"), input)).rejects.toThrow("kategori usia berbeda atau belum ditentukan");
    await expect(controller.createClassPeriod(actor("TEACHER"), input)).rejects.toThrow();
  });

  it("requires a supported age range when creating a group", async () => {
    const db = { transaction: async (callback: (client: any) => unknown) => callback({ query: async () => ({ rows: [{ id: "group-1" }] }) }) };
    const controller = new AcademicController(new AuthService({} as never), db as never, { record: async () => undefined } as never);
    await expect(controller.createClassGroup(actor("SCHOOL_ADMIN"), { name: "Melati" })).rejects.toThrow();
    await expect(controller.createClassGroup(actor("SCHOOL_ADMIN"), { name: "Melati", ageMin: 3, ageMax: 5 })).rejects.toThrow();
    await expect(controller.createClassGroup(actor("SCHOOL_ADMIN"), { name: "Melati", ageMin: 3, ageMax: 4 })).resolves.toBeDefined();
  });

  it("rejects unauthorized, cross-school, empty, invalid, and duplicate changes", async () => {
    const client = { query: async () => ({ rows: [] }) };
    const db = { transaction: async (callback: (client: any) => unknown) => callback(client) };
    const controller = new AcademicController(new AuthService({} as never), db as never, { record: async () => undefined } as never);
    for (const role of ["TEACHER", "PRINCIPAL"]) await expect(controller.updateClassGroup(actor(role), "group-1", { name: "Melati" })).rejects.toThrow();
    await expect(controller.updateClassGroup(actor("SCHOOL_ADMIN"), "other-school-group", { name: "Melati" })).rejects.toThrow("Kelas tidak ditemukan");
    await expect(controller.updateClassGroup(actor("SCHOOL_ADMIN"), "group-1", {})).rejects.toThrow();
    await expect(controller.updateClassGroup(actor("SCHOOL_ADMIN"), "group-1", { name: " " })).rejects.toThrow();
    const duplicateDb = { transaction: async () => { throw { code: "23505" }; } };
    const duplicate = new AcademicController(new AuthService({} as never), duplicateDb as never, {} as never);
    await expect(duplicate.updateClassGroup(actor("SCHOOL_ADMIN"), "group-1", { name: "Melati" })).rejects.toThrow("Nama kelas sudah digunakan");
  });
});
