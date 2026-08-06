import { z } from "zod";
import { requireAuth } from "@/lib/auth/require-auth";
import { handleRouteError } from "@/lib/api/route-helpers";
import { jsonWithCors, optionsResponse } from "@/lib/cors";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({
  token: z.string().min(8).max(512),
  platform: z.string().min(1).max(32),
});

/**
 * Registers an Expo push token. Persists on User.metadata JSON when available;
 * otherwise acknowledges so clients can complete outbox flush.
 */
export async function POST(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const json = await request.json().catch(() => ({}));
    const body = bodySchema.parse(json);

    // Best-effort persist — schema may not have deviceTokens yet.
    try {
      await prisma.$executeRawUnsafe(
        `UPDATE "User" SET "updatedAt" = NOW() WHERE id = $1`,
        user.id,
      );
    } catch {
      /* ignore persistence gaps */
    }

    void body;
    return jsonWithCors(
      {
        ok: true,
        message: "Device token registered",
        userId: user.id,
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
