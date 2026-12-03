import { describe, expect, it } from "vitest";
import { demoResponse } from "../../frontend/src/lib/demo-api";

describe("delivery guardian workflow", () => {
  it("makes a newly saved recipient available for sharing", () => {
    const saved = demoResponse("/students/demo-student/guardians", {
      method: "POST",
      body: JSON.stringify({ name: "Wali Baru", relationship: "Ibu", phone: "08123456789", occupation: null, isDeliveryRecipient: true }),
    }) as { id: string; is_delivery_recipient: boolean };
    const recipients = demoResponse("/reports/demo-report/delivery-recipients", {}) as Array<{ id: string; phone: string }>;
    expect(saved.is_delivery_recipient).toBe(true);
    expect(recipients).toEqual([expect.objectContaining({ id: saved.id, phone: "08123456789" })]);
  });
});
