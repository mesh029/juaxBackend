import { z } from "zod";
import { requireAuth } from "@/lib/auth/require-auth";
import { handleRouteError } from "@/lib/api/route-helpers";
import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { registerUserDeviceToken } from "@/lib/payments/device-tokens";

const bodySchema = z.object({
  token: z.string().min(8).max(512),
  platform: z.string().min(1).max(32),
});

/** Registers an Expo push token (persisted via AppSetting until a Device table ships). */
export async function POST(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const json = await request.json().catch(() => ({}));
    const body = bodySchema.parse(json);
    const tokens = await registerUserDeviceToken(user.id, body.token, body.platform);
    return jsonWithCors(
      {
        ok: true,
        message: "Device token registered",
        userId: user.id,
        count: tokens.length,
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
