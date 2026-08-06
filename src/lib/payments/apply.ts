import { confirmBnbBookingPayment } from "@/lib/bnb/bookings";
import { confirmSubscriptionPayment } from "@/lib/subscriptions/service";
import type { PaymentIntentRecord } from "./intents";

/**
 * Apply a successful payment to the domain object referenced by the intent.
 * Idempotent at the domain layer when receipts already applied.
 */
export async function applyPaymentSuccess(intent: PaymentIntentRecord): Promise<{ ok: boolean; message: string }> {
  const receipt = intent.mpesaReceipt ?? `MPESA-${intent.checkoutRequestId}`;
  const ref = intent.referenceId;
  if (!ref) {
    return { ok: true, message: "No reference — intent recorded only" };
  }

  try {
    if (intent.purpose === "subscription" || intent.purpose === "subscription_intent") {
      await confirmSubscriptionPayment(intent.userId, ref, receipt);
      return { ok: true, message: "Subscription confirmed" };
    }
    if (intent.purpose === "bnb_booking" || intent.purpose === "bnb") {
      await confirmBnbBookingPayment(intent.userId, ref, receipt);
      return { ok: true, message: "BnB booking confirmed" };
    }
    // Laundry / generic — ledger only until laundry confirm endpoint accepts payment
    return { ok: true, message: `Payment recorded for ${intent.purpose}` };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Apply failed";
    return { ok: false, message };
  }
}
