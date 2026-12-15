import Link from "next/link";

import { Button } from "@/components/ui/button";
import type { NotificationRow } from "@/lib/notifications/queries";

type NotificationListProps = {
  items: NotificationRow[];
  unread: number;
  markRead: (formData: FormData) => Promise<void>;
  markAllRead: () => Promise<void>;
};

const KIND_LABEL: Record<NotificationRow["kind"], string> = {
  submission: "Submission",
  invitation: "Client access",
  billing: "Billing",
  system: "Account",
};

function formatWhen(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(value));
}

/**
 * The notification center. Read state changes go through a server action, so no
 * client JavaScript is needed and the page works with the keyboard only.
 */
export function NotificationList({ items, unread, markRead, markAllRead }: NotificationListProps) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-surface p-8 text-center">
        <p className="text-[13px] font-medium text-foreground">No notifications yet</p>
        <p className="mt-1 text-[13px] text-foreground-muted">
          New submissions appear here as soon as they are saved.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-foreground-secondary">
          {unread > 0 ? `${unread} unread` : "All caught up"}
        </p>
        {unread > 0 ? (
          <form action={markAllRead}>
            <Button type="submit" variant="secondary" size="sm">
              Mark all as read
            </Button>
          </form>
        ) : null}
      </div>

      <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span
                aria-hidden
                className={
                  item.read_at
                    ? "mt-1.5 size-2 shrink-0 rounded-full bg-border-strong"
                    : "mt-1.5 size-2 shrink-0 rounded-full bg-brand-mint"
                }
              />
              <div className="flex min-w-0 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-foreground-muted">
                    {KIND_LABEL[item.kind]}
                  </span>
                  <span className="text-xs text-foreground-muted">
                    {formatWhen(item.created_at)} UTC
                  </span>
                </div>
                {item.href ? (
                  <Link
                    href={item.href}
                    className="truncate text-sm font-medium text-foreground hover:underline"
                  >
                    {item.title}
                  </Link>
                ) : (
                  <span className="text-sm font-medium text-foreground">{item.title}</span>
                )}
                {item.body ? (
                  <span className="text-xs text-foreground-secondary">{item.body}</span>
                ) : null}
              </div>
            </div>

            {item.read_at ? null : (
              <form action={markRead} className="shrink-0">
                <input type="hidden" name="id" value={item.id} />
                <Button type="submit" variant="ghost" size="sm">
                  Mark as read
                </Button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
