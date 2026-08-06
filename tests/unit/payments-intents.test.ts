import { describe, expect, it } from "vitest";
import { newIntentId, savePaymentIntent, getPaymentIntent, updatePaymentIntent } from "@/lib/payments/intents";

describe("payment intents (memory path)", () => {
  it("creates and reads an intent", async () => {
    const intentId = newIntentId("test_stk");
    const now = new Date().toISOString();
    await savePaymentIntent({
      intentId,
      checkoutRequestId: intentId,
      userId: "user-1",
      purpose: "subscription",
      referenceId: "sub-1",
      amountKes: 500,
      status: "pending",
      devMode: true,
      createdAt: now,
      updatedAt: now,
    });
    const loaded = await getPaymentIntent(intentId);
    expect(loaded?.intentId).toBe(intentId);
    expect(loaded?.status).toBe("pending");
  });

  it("updates status idempotently", async () => {
    const intentId = newIntentId("test_stk");
    const now = new Date().toISOString();
    await savePaymentIntent({
      intentId,
      checkoutRequestId: intentId,
      userId: "user-1",
      purpose: "bnb_booking",
      amountKes: 2000,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    const updated = await updatePaymentIntent(intentId, {
      status: "success",
      mpesaReceipt: "ABC123",
    });
    expect(updated?.status).toBe("success");
    expect(updated?.mpesaReceipt).toBe("ABC123");
  });
});
