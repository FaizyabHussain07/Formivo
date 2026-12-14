import type { Metadata } from "next";

import { NotificationList } from "@/components/notifications/notification-list";
import { PageHeader } from "@/components/ui/page-header";
import { requireClient } from "@/lib/auth/viewer";
import { listNotifications, unreadNotificationCount } from "@/lib/notifications/queries";

import { markAllNotificationsReadAction, markNotificationReadAction } from "./actions";

export const metadata: Metadata = { title: "Notifications" };

export default async function Page() {
  const client = await requireClient();
  const [items, unread] = await Promise.all([
    listNotifications(client.user.id),
    unreadNotificationCount(client.user.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notifications"
        description="New submissions for the forms shared with you. Change email and product preferences in settings."
      />
      <NotificationList
        items={items}
        unread={unread}
        markRead={markNotificationReadAction}
        markAllRead={markAllNotificationsReadAction}
      />
    </div>
  );
}
