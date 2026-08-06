import { checkDbConnection } from "@/lib/db";
import { jsonWithCors, optionsResponse } from "@/lib/cors";

/** Canonical health for mobile clients (also mirrored at /api/health). */
export async function GET(request: Request) {
  try {
    await checkDbConnection();
    return jsonWithCors({ status: "ok", db: "connected", service: "juax-api" }, request);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    // Process is up — DB may be briefly unreachable. Clients treat non-ok as offline mode.
    return jsonWithCors(
      { status: "degraded", db: "unreachable", service: "juax-api", message },
      request,
      { status: 503 },
    );
  }
}

export async function OPTIONS(request: Request) {
  return optionsResponse(request);
}
