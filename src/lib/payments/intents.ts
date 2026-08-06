import { prisma } from "@/lib/prisma";

export type PaymentIntentStatus = "pending" | "success" | "failed" | "cancelled";

export type PaymentIntentRecord = {
  intentId: string;
  checkoutRequestId: string;
  userId: string;
  purpose: string;
  referenceId?: string;
  amountKes: number;
  phone?: string;
  status: PaymentIntentStatus;
  mpesaReceipt?: string | null;
  devMode?: boolean;
  createdAt: string;
  updatedAt: string;
};

const memory = new Map<string, PaymentIntentRecord>();

function settingKey(intentId: string): string {
  return `payment_intent:${intentId}`;
}

export async function savePaymentIntent(record: PaymentIntentRecord): Promise<PaymentIntentRecord> {
  memory.set(record.intentId, record);
  memory.set(record.checkoutRequestId, record);
  try {
    await prisma.appSetting.upsert({
      where: { key: settingKey(record.intentId) },
      create: {
        key: settingKey(record.intentId),
        valueJson: record as object,
      },
      update: {
        valueJson: record as object,
      },
    });
  } catch {
    /* DB optional in some local boots — memory still works */
  }
  return record;
}

export async function getPaymentIntent(intentId: string): Promise<PaymentIntentRecord | null> {
  const cached = memory.get(intentId);
  if (cached) return cached;
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: settingKey(intentId) } });
    if (!row?.valueJson || typeof row.valueJson !== "object") return null;
    const record = row.valueJson as PaymentIntentRecord;
    memory.set(record.intentId, record);
    memory.set(record.checkoutRequestId, record);
    return record;
  } catch {
    return null;
  }
}

export async function updatePaymentIntent(
  intentId: string,
  patch: Partial<PaymentIntentRecord>,
): Promise<PaymentIntentRecord | null> {
  const current = await getPaymentIntent(intentId);
  if (!current) return null;
  const next: PaymentIntentRecord = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  return savePaymentIntent(next);
}

export function newIntentId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}
