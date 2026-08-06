import { requireAuth } from "@/lib/auth/require-auth";
import { handleRouteError } from "@/lib/api/route-helpers";
import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { isPaymentDevMode } from "@/lib/payments/dev";

export async function GET(request: Request) {
  try {
    await requireAuth(request);
    const intentId = new URL(request.url).searchParams.get("intentId");
    if (!intentId) {
      return jsonWithCors(
        { error: "validation_error", message: "intentId required" },
        request,
        { status: 400 },
      );
    }

    if (isPaymentDevMode() && intentId.startsWith("dev_stk_")) {
      return jsonWithCors(
        {
          ok: true,
          intentId,
          checkoutRequestId: intentId,
          status: "completed",
          message: "Dev payment completed",
          devMode: true,
        },
        request,
      );
    }

    // PRODUCTION: query Daraja / local payment row by checkoutRequestId
    return jsonWithCors(
      {
        ok: true,
        intentId,
        status: "pending",
        message: "Awaiting M-Pesa callback",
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
