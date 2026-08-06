import { z } from "zod";
import { requireAuth } from "@/lib/auth/require-auth";
import { handleRouteError } from "@/lib/api/route-helpers";
import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { isPaymentDevMode } from "@/lib/payments/dev";
import { newIntentId, savePaymentIntent } from "@/lib/payments/intents";

const bodySchema = z.object({
  purpose: z.string().min(1).max(64),
  amountKes: z.number().positive().max(500_000),
  phone: z.string().max(20).optional(),
  referenceId: z.string().max(128).optional(),
});

/**
 * M-Pesa STK push intent. Daraja secrets stay on the server.
 * Persists intent (AppSetting + memory) so status/webhook can resolve it.
 */
export async function POST(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const json = await request.json().catch(() => ({}));
    const body = bodySchema.parse(json);
    const now = new Date().toISOString();

    const hasDaraja =
      !!process.env.MPESA_CONSUMER_KEY &&
      !!process.env.MPESA_CONSUMER_SECRET &&
      !!process.env.MPESA_SHORTCODE &&
      !!process.env.MPESA_PASSKEY;

    if (!hasDaraja) {
      if (isPaymentDevMode()) {
        const intentId = newIntentId("dev_stk");
        await savePaymentIntent({
          intentId,
          checkoutRequestId: intentId,
          userId: user.id,
          purpose: body.purpose,
          referenceId: body.referenceId,
          amountKes: body.amountKes,
          phone: body.phone,
          status: "pending",
          devMode: true,
          createdAt: now,
          updatedAt: now,
        });
        return jsonWithCors(
          {
            ok: true,
            intentId,
            checkoutRequestId: intentId,
            status: "pending",
            message: "Dev STK stub — configure Daraja for production",
            devMode: true,
            purpose: body.purpose,
            amountKes: body.amountKes,
            userId: user.id,
          },
          request,
        );
      }
      return jsonWithCors(
        {
          ok: false,
          error: "mpesa_unconfigured",
          message: "M-Pesa is not configured on the server",
        },
        request,
        { status: 503 },
      );
    }

    // PRODUCTION_TODO: call Daraja Lipa Na M-Pesa Online with phone + amount
    const intentId = newIntentId("stk");
    await savePaymentIntent({
      intentId,
      checkoutRequestId: intentId,
      userId: user.id,
      purpose: body.purpose,
      referenceId: body.referenceId,
      amountKes: body.amountKes,
      phone: body.phone,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });

    return jsonWithCors(
      {
        ok: true,
        intentId,
        checkoutRequestId: intentId,
        status: "pending",
        message: "STK push initiated",
        purpose: body.purpose,
        amountKes: body.amountKes,
      },
      request,
    );
  } catch (err) {
    return handleRouteError(request, err);
  }
}

export async function OPTIONS(request: Request) {
  return optionsResponse(request);
}
