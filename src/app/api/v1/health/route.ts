import { checkDbConnection } from "@/lib/db";
import { jsonWithCors, optionsResponse } from "@/lib/cors";

/** Canonical health for mobile clients (also mirrored at /api/health). */
export async function GET(request: Request) {
  try {
    await checkDbConnection();
    return jsonWithCors({ status: "ok", db: "connected", service: "juax-api" }, request);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return jsonWithCors({ status: "error", message }, request, { status: 503 });
  }
}

export async function OPTIONS(request: Request) {
  return optionsResponse(request);
}
