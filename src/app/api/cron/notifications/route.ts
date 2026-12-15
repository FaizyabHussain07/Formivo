import { NextResponse } from "next/server";

import { processEmailJobs } from "@/lib/notifications/service";

/**
 * Sends the notification emails that are due.
 *
 * Called by the scheduler (Vercel Cron, or a manual curl) with `CRON_SECRET`.
 * The route does nothing without the secret, and it processes a small batch so one
 * call stays inside the function time limit. A job that fails is retried by the
 * next call; a job that already sent is complete and never picked again.
 */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const bearer = request.headers.get("authorization");
  if (bearer === `Bearer ${secret}`) return true;
  return request.headers.get("x-cron-secret") === secret;
}

async function run(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await processEmailJobs(20);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      {
        error: "internal_error",
        message: error instanceof Error ? error.message : "Something went wrong. Please try again.",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
