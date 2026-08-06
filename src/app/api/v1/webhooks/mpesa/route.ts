import { z } from "zod";
import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { getPaymentIntent, updatePaymentIntent } from "@/lib/payments/intents";
import { applyPaymentSuccess } from "@/lib/payments/apply";

/**
 * Daraja STK callback. No user JWT — Safaricom posts here.
 * Idempotent: repeat callbacks for a completed intent ACK without re-applying.
 *
 * PRODUCTION: validate IP / shared secret when Daraja is live.
 */
const callbackSchema = z.object({
  Body: z
    .object({
      stkCallback: z.object({
        MerchantRequestID: z.string().optional(),
        CheckoutRequestID: z.string(),
        ResultCode: z.union([z.number(), z.string()]),
        ResultDesc: z.string().optional(),
        CallbackMetadata: z
          .object({
            Item: z
              .array(
                z.object({
                  Name: z.string(),
                  Value: z.union([z.string(), z.number()]).optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    })
    .optional(),
  // Also accept flat test payloads
  checkoutRequestId: z.string().optional(),
  resultCode: z.union([z.number(), z.string()]).optional(),
  mpesaReceipt: z.string().optional(),
});

function ack(request: Request, resultCode = 0, resultDesc = "Accepted") {
  return jsonWithCors(
    {
      ResultCode: resultCode,
      ResultDesc: resultDesc,
    },
    request,
  );
}

export async function POST(request: Request) {
  try {
    const json = await request.json().catch(() => ({}));
    const parsed = callbackSchema.safeParse(json);
    if (!parsed.success) {
      return ack(request, 1, "Invalid payload");
    }

    const stk = parsed.data.Body?.stkCallback;
    const checkoutRequestId = stk?.CheckoutRequestID ?? parsed.data.checkoutRequestId;
    if (!checkoutRequestId) {
      return ack(request, 1, "Missing CheckoutRequestID");
    }

    const resultCode = Number(stk?.ResultCode ?? parsed.data.resultCode ?? 1);
    const intent = await getPaymentIntent(checkoutRequestId);
    if (!intent) {
      // ACK anyway — Daraja retries on non-200; unknown ids shouldn't loop forever
      return ack(request, 0, "Intent not found — acknowledged");
    }

    if (intent.status === "success") {
      return ack(request, 0, "Already processed");
    }

    if (resultCode !== 0) {
      await updatePaymentIntent(intent.intentId, { status: "failed" });
      return ack(request, 0, "Failure recorded");
    }

    let receipt = parsed.data.mpesaReceipt ?? null;
    const items = stk?.CallbackMetadata?.Item ?? [];
    for (const item of items) {
      if (item.Name === "MpesaReceiptNumber" && item.Value != null) {
        receipt = String(item.Value);
      }
    }

    const updated = await updatePaymentIntent(intent.intentId, {
      status: "success",
      mpesaReceipt: receipt ?? `MPESA-${checkoutRequestId}`,
    });
    if (updated) {
      await applyPaymentSuccess(updated);
    }

    return ack(request, 0, "Success");
  } catch {
    return ack(request, 1, "Processing error");
  }
}

export async function OPTIONS(request: Request) {
  return optionsResponse(request);
}
