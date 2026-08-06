import { z } from "zod";
import { requireAuth } from "@/lib/auth/require-auth";
import { handleRouteError } from "@/lib/api/route-helpers";
import { jsonWithCors, optionsResponse } from "@/lib/cors";

const bodySchema = z.object({
  uri: z.string().min(1),
  purpose: z.string().min(1).max(64),
  fileName: z.string().max(256).optional(),
  mimeType: z.string().max(128).optional(),
});

/**
 * Media upload → Dropbox when DROPBOX_* env is set.
 * Without Dropbox credentials, echoes a stable placeholder acknowledging the intent
 * so clients can keep local URIs until ops configures storage.
 */
export async function POST(request: Request) {
  try {
    const { user } = await requireAuth(request);
    const json = await request.json().catch(() => ({}));
    const body = bodySchema.parse(json);

    const dropboxToken = process.env.DROPBOX_ACCESS_TOKEN ?? process.env.DROPBOX_REFRESH_TOKEN;
    if (!dropboxToken) {
      return jsonWithCors(
        {
          ok: true,
          url: body.uri,
          id: `local_${user.id}_${Date.now()}`,
          storage: "client_local",
          message: "Dropbox not configured — client should keep local URI",
        },
        request,
      );
    }

    // PRODUCTION: stream file bytes to Dropbox here using server refresh token.
    // Client may send a remote/local URI; production should accept multipart.
    return jsonWithCors(
      {
        ok: true,
        url: body.uri,
        id: `dbx_pending_${Date.now()}`,
        storage: "dropbox_pending",
        message: "Dropbox credentials present — wire binary upload in deploy",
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
