import { prisma } from "@/lib/prisma";

type DeviceTokenEntry = {
  token: string;
  platform: string;
  updatedAt: string;
};

function key(userId: string): string {
  return `device_tokens:${userId}`;
}

export async function registerUserDeviceToken(
  userId: string,
  token: string,
  platform: string,
): Promise<DeviceTokenEntry[]> {
  let existing: DeviceTokenEntry[] = [];
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: key(userId) } });
    if (Array.isArray(row?.valueJson)) {
      existing = row!.valueJson as DeviceTokenEntry[];
    }
  } catch {
    existing = [];
  }

  const next: DeviceTokenEntry[] = [
    { token, platform, updatedAt: new Date().toISOString() },
    ...existing.filter((e) => e.token !== token),
  ].slice(0, 20);

  try {
    await prisma.appSetting.upsert({
      where: { key: key(userId) },
      create: { key: key(userId), valueJson: next },
      update: { valueJson: next },
    });
  } catch {
    /* persistence best-effort */
  }
  return next;
}
