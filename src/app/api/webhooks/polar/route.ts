import { NextResponse } from "next/server";

import { toAppError } from "@/lib/api/response";
import { processPolarWebhook } from "@/lib/billing/polar";

/**
 * Polar signs every delivery with Standard Webhooks headers. The raw body is required
 * for verification, so it is read as text before any parsing. Nothing in the response
 * echoes the payload or the secret.
 *
 * 403 is returned for a bad signature so Polar records a failed delivery, and 200 for
 * everything already handled so an event type this deployment ignores is not retried.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const result = await processPolarWebhook({
      rawBody,
      headers: {
        "webhook-id": request.headers.get("webhook-id") ?? "",
        "webhook-timestamp": request.headers.get("webhook-timestamp") ?? "",
        "webhook-signature": request.headers.get("webhook-signature") ?? "",
      },
    });

    return NextResponse.json(
      { received: true, handled: result.handled, duplicate: result.duplicate },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const appError = toAppError(error);
    const invalidSignature = appError.code === "WEBHOOK_INVALID";
    return NextResponse.json(
      { error: invalidSignature ? "invalid_webhook" : "webhook_failed" },
      {
        status: invalidSignature ? 403 : appError.status,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
