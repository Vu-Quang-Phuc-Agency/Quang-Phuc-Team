import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { unreadCount } from "../service";
import { NotificationBell } from "./notification-bell";

async function NotificationBellWithCount({ userId }: { userId: string }) {
  const count = await unreadCount(userId);
  return <NotificationBell initialCount={count} />;
}

/** Streams the unread badge without blocking the app shell. */
export function NotificationBellLoader({ userId }: { userId: string }) {
  return (
    <Suspense fallback={<Skeleton className="size-11 rounded-full" />}>
      <NotificationBellWithCount userId={userId} />
    </Suspense>
  );
}
