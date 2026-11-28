import { beforeEach, describe, expect, it, vi } from "vitest";

const startup = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("../src/http/app-factory", () => ({ createHttpApplication: startup.create }));

describe("serverless startup", () => {
  beforeEach(() => {
    vi.resetModules();
    startup.create.mockReset();
  });

  it("shares a startup attempt and retries after a transient failure", async () => {
    const failure = new Error("synthetic startup failure");
    const inject = vi.fn((_input, callback) => callback(null, {
      statusCode: 200,
      headers: { "content-type": "application/json" },
      rawPayload: Buffer.from('{"status":"ok"}'),
    }));
    startup.create.mockRejectedValueOnce(failure).mockResolvedValueOnce({
      getHttpAdapter: () => ({ getInstance: () => ({ inject }) }),
    });
    const { handleServerlessRequest } = await import("../src/http/serverless-handler");
    const request = { method: "GET", url: "/api/health", headers: [], arrayBuffer: async () => new ArrayBuffer(0) };
    const first = await Promise.allSettled([handleServerlessRequest(request), handleServerlessRequest(request)]);
    expect(first.every((result) => result.status === "rejected")).toBe(true);
    expect(startup.create).toHaveBeenCalledTimes(1);
    const recovered = await handleServerlessRequest(request);
    expect(startup.create).toHaveBeenCalledTimes(2);
    expect(recovered.status).toBe(200);
    await handleServerlessRequest(request);
    expect(startup.create).toHaveBeenCalledTimes(2);
  });
});
