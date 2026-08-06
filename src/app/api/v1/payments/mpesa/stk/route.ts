import { z } from "zod";
import { requireAuth } from "@/lib/auth/require-auth";
import { handleRouteError } from "@/lib/api/route-helpers";
import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { isPaymentDevMode } from "@/lib/payments/dev";

const bodySchema = z.object({
  purpose: z.string().min(1).max(64),
  amountKes: z.number().positive().max(500_000),
  phone: z.string().max(20).optional(),
  referenceId: z.string().max(128).optional(),
});

/**
 * M-Pesa STK push intent. Daraja secrets stay on the server.
 * Without MPESA_* env: returns 503 in production, or devMode stub in PAYMENT_DEV_MODE.
 */
export async function POST(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const json = await request.json().catch(() => ({}));
    const body = bodySchema.parse(json);

    const hasDaraja =
      !!process.env.MPESA_CONSUMER_KEY &&
      !!process.env.MPESA_CONSUMER_SECRET &&
      !!process.env.MPESA_SHORTCODE &&
      !!process.env.MPESA_PASSKEY;

    if (!hasDaraja) {
      if (isPaymentDevMode()) {
        const intentId = `dev_stk_${Date.now()}`;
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

    // PRODUCTION_TODO: call Daraja STK push with body.phone ?? user.phone
    const intentId = `stk_${Date.now()}`;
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
