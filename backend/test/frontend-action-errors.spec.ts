import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "../../frontend/src/lib/api";
import { ACTION_ERROR_EVENT, ACTION_SUCCESS_EVENT, notifyActionSuccess } from "../../frontend/src/lib/action-notifications";

afterEach(() => vi.unstubAllGlobals());

describe("action error notifications", () => {
  it("emits a success notification only when explicitly requested", async () => {
    const target = new EventTarget();
    const messages: string[] = [];
    target.addEventListener(ACTION_SUCCESS_EVENT, (event) => messages.push((event as CustomEvent<string>).detail));
    vi.stubGlobal("window", target);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));
    await api("/reports/report-1/assessments/indicator-1", { method: "PUT" });
    expect(messages).toEqual([]);
    notifyActionSuccess("Raport berhasil diterbitkan dan siap dikirim kepada wali.");
    expect(messages).toEqual(["Raport berhasil diterbitkan dan siap dikirim kepada wali."]);
  });

  it("shows the server message for a failed action", async () => {
    const target = new EventTarget();
    const messages: string[] = [];
    target.addEventListener(ACTION_ERROR_EVENT, (event) => messages.push((event as CustomEvent<string>).detail));
    vi.stubGlobal("window", target);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "PDF raport belum dapat dibuat atau disimpan. Coba terbitkan kembali." }), { status: 500 })));
    await expect(api("/reports/report-1/publish", { method: "POST" })).rejects.toBeInstanceOf(ApiError);
    expect(messages).toEqual(["PDF raport belum dapat dibuat atau disimpan. Coba terbitkan kembali."]);
  });

  it("reports network failures for actions without notifying for background reads", async () => {
    const target = new EventTarget();
    const messages: string[] = [];
    target.addEventListener(ACTION_ERROR_EVENT, (event) => messages.push((event as CustomEvent<string>).detail));
    vi.stubGlobal("window", target);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api("/reports/report-1", { method: "POST" })).rejects.toThrow("Periksa koneksi internet");
    await expect(api("/reports/report-1")).rejects.toBeInstanceOf(ApiError);
    expect(messages).toEqual(["Tidak dapat terhubung ke layanan. Periksa koneksi internet dan coba lagi."]);
  });

  it("leaves parent access errors to the dedicated access form", async () => {
    const target = new EventTarget();
    const listener = vi.fn();
    target.addEventListener(ACTION_ERROR_EVENT, listener);
    vi.stubGlobal("window", target);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: "Tidak sah" }), { status: 401 })));
    await expect(api("/parent/book/verify", { method: "POST" })).rejects.toBeInstanceOf(ApiError);
    expect(listener).not.toHaveBeenCalled();
  });
});
