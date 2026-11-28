import { describe, expect, it, vi } from "vitest";
import type { AuthService } from "../src/auth/auth.service";
import type { DatabaseService } from "../src/database/database.service";
import { PlatformController } from "../src/platform/platform.controller";
import { AuthService as RealAuthService } from "../src/auth/auth.service";
import { RequestRateLimiter } from "../src/common/request-rate-limiter";

describe("PlatformController query filters", () => {
  it("rejects authenticator management without a platform session", async () => {
    const query = vi.fn();
    const controller = new PlatformController({ query } as unknown as DatabaseService, new RealAuthService({} as DatabaseService), new RequestRateLimiter({}));
    const request = { auth: { role: "SCHOOL_ADMIN", userId: "school-user" } } as never;
    await expect(controller.authenticatorStatus(request)).rejects.toThrow();
    await expect(controller.authenticatorStart(request, { password: "test" })).rejects.toThrow();
    await expect(controller.authenticatorConfirm(request, { pending: "test", code: "123456" }, {} as never)).rejects.toThrow();
    await expect(controller.authenticatorDisable(request, { password: "test", code: "123456" })).rejects.toThrow();
    await expect(controller.authenticatorDevices(request)).rejects.toThrow();
    await expect(controller.authenticatorRevokeDevice(request, "00000000-0000-4000-8000-000000000001")).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it("treats legacy empty filter values as no filter", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] });
    const controller = new PlatformController(
      { query } as unknown as DatabaseService,
      {
        requirePlatform: () => ({
          userId: "00000000-0000-4000-8000-000000000001",
        }),
      } as unknown as AuthService,
    );

    await controller.tenants({} as never, {
      page: "1",
      query: "",
      status: "",
    });
    await controller.accounts({} as never, {
      page: "1",
      query: "",
      status: "",
      role: "",
    });

    expect(query.mock.calls[0][1]).toEqual([
      "00000000-0000-4000-8000-000000000001",
      "",
      "",
      15,
      0,
    ]);
    expect(query.mock.calls[1][1]).toEqual([
      "00000000-0000-4000-8000-000000000001",
      "",
      "",
      null,
      "",
      15,
      0,
    ]);
  });

  it("resets only through the tenant-admin password function", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] });
    const hashPassword = vi.fn().mockResolvedValue("hashed-password");
    const controller = new PlatformController(
      { query } as unknown as DatabaseService,
      {
        requirePlatform: () => ({
          userId: "00000000-0000-4000-8000-000000000001",
        }),
        hashPassword,
      } as unknown as AuthService,
    );

    await controller.updateTenantAdminPassword(
      {} as never,
      "00000000-0000-4000-8000-000000000002",
      "00000000-0000-4000-8000-000000000003",
      {
        password: "sandi-baru-yang-aman1",
        passwordConfirmation: "sandi-baru-yang-aman1",
      },
    );

    expect(hashPassword).toHaveBeenCalledWith("sandi-baru-yang-aman1");
    expect(query).toHaveBeenCalledWith(
      "SELECT platform_set_tenant_admin_password($1,$2,$3,$4)",
      [
        "00000000-0000-4000-8000-000000000001",
        "00000000-0000-4000-8000-000000000002",
        "00000000-0000-4000-8000-000000000003",
        "hashed-password",
      ],
    );
  });
});
