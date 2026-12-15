import { NextResponse } from "next/server";
import { z } from "zod";

import { getSessionUserId } from "@/lib/auth/session";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  unreadNotificationCount,
} from "@/lib/notifications/queries";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const bodySchema = z.union([
  z.object({ action: z.literal("read"), id: z.uuid() }),
  z.object({ action: z.literal("read_all") }),
]);

/** The notification list of the signed-in user. RLS decides what exists. */
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  try {
    const [items, unread] = await Promise.all([
      listNotifications(userId),
      unreadNotificationCount(userId),
    ]);

    return NextResponse.json({ items, unread }, { headers: NO_STORE });
  } catch (error) {
    return NextResponse.json(
      {
        error: "internal_error",
        message: error instanceof Error ? error.message : "Something went wrong. Please try again.",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}

/** Marks one notification or all of them as read. The id must belong to the caller. */
export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_request" }, { status: 422, headers: NO_STORE });
  }

  try {
    if (parsed.data.action === "read") {
      await markNotificationRead(userId, parsed.data.id);
    } else {
      await markAllNotificationsRead(userId);
    }

    return NextResponse.json(
      { ok: true, unread: await unreadNotificationCount(userId) },
      { headers: NO_STORE },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "internal_error",
        message: error instanceof Error ? error.message : "Something went wrong. Please try again.",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}
