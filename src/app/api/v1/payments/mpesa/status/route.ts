import { requireAuth } from "@/lib/auth/require-auth";
import { handleRouteError } from "@/lib/api/route-helpers";
import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { isPaymentDevMode } from "@/lib/payments/dev";
import { getPaymentIntent, updatePaymentIntent } from "@/lib/payments/intents";
import { applyPaymentSuccess } from "@/lib/payments/apply";

export async function GET(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const intentId = new URL(request.url).searchParams.get("intentId");
    if (!intentId) {
      return jsonWithCors(
        { error: "validation_error", message: "intentId required" },
        request,
        { status: 400 },
      );
    }

    let intent = await getPaymentIntent(intentId);
    if (!intent || intent.userId !== user.id) {
      return jsonWithCors(
        { ok: false, error: "not_found", message: "Payment intent not found" },
        request,
        { status: 404 },
      );
    }

    // Dev convenience: auto-complete after first status poll (simulates webhook).
    if (isPaymentDevMode() && intent.devMode && intent.status === "pending") {
      intent =
        (await updatePaymentIntent(intent.intentId, {
          status: "success",
          mpesaReceipt: `DEV-${intent.checkoutRequestId}`,
        })) ?? intent;
      await applyPaymentSuccess(intent);
    }

    return jsonWithCors(
      {
        ok: true,
        intentId: intent.intentId,
        checkoutRequestId: intent.checkoutRequestId,
        status: intent.status === "success" ? "completed" : intent.status,
        message:
          intent.status === "success"
            ? "Payment completed"
            : intent.status === "pending"
              ? "Awaiting M-Pesa callback"
              : `Payment ${intent.status}`,
        devMode: !!intent.devMode,
        purpose: intent.purpose,
        referenceId: intent.referenceId,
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
