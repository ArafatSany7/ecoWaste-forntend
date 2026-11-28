"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { Bell, CheckCheck } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { notificationApi, type AppNotification } from "@/api/notification.api";

const KEY = ["notifications"];

export function NotificationBell() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: KEY,
    queryFn: () => notificationApi.getMine(),
    refetchInterval: 30000,
  });

  const items = query.data?.data.items ?? [];
  const unread = query.data?.data.unreadCount ?? 0;

  const markRead = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });

  const markAll = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });

  const open = (n: AppNotification) => {
    if (!n.readAt) markRead.mutate(n.id);
    if (n.link) router.push(n.link);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-[var(--site-accent-soft)] hover:text-[var(--site-accent)] focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => markAll.mutate()}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--site-accent)] hover:bg-[var(--site-accent-soft)]"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>
        <div className="max-h-[min(26rem,70vh)] overflow-y-auto p-1">
          {query.isLoading ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : items.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
          ) : (
            items.map((n) => (
              <DropdownMenuItem key={n.id} onClick={() => open(n)} className="flex items-start gap-3 rounded-lg px-3 py-2.5">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-transparent" : "bg-[var(--site-accent)]"}`} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm ${n.readAt ? "font-normal" : "font-semibold"}`}>{n.title}</span>
                  <span className="mt-0.5 block whitespace-normal text-xs leading-snug text-muted-foreground">{n.body}</span>
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    {formatDistanceToNowStrict(new Date(n.createdAt), { addSuffix: true })}
                  </span>
                </span>
              </DropdownMenuItem>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
