"use client";

import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/format";
import { Bell } from "lucide-react";

type Notification = {
  id: string;
  title: string;
  body: string;
  created_at: string;
};

type NotificationState = {
  notifications: Notification[];
  readIds: string[];
};

// Pure fetcher (no setState) so the mount effect only sets state inside its
// .then() callback — the shape the react-hooks rules recommend for effects
// that load data.
async function fetchNotificationState(
  supabase: SupabaseClient,
): Promise<NotificationState> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { notifications: [], readIds: [] };
  }

  const [notifsResult, readsResult] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, title, body, created_at")
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("notification_reads")
      .select("notification_id")
      .eq("user_id", user.id),
  ]);

  return {
    notifications: (notifsResult.data ?? []) as Notification[],
    readIds: ((readsResult.data ?? []) as { notification_id: string }[]).map(
      (r) => r.notification_id,
    ),
  };
}

// Bell in the navbar: shows an unread badge and a dropdown with broadcasts
// sent by the admin. Read state is per-user (notification_reads via RLS).
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  // Load on mount so the unread badge is visible without opening the panel.
  // setState happens only inside the .then() callback, never synchronously.
  useEffect(() => {
    let active = true;

    fetchNotificationState(supabase).then((state) => {
      if (!active) return;
      setNotifications(state.notifications);
      setReadIds(new Set(state.readIds));
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [supabase]);

  // Refetch when the panel is opened.
  async function refresh() {
    const state = await fetchNotificationState(supabase);
    setNotifications(state.notifications);
    setReadIds(new Set(state.readIds));
    setLoading(false);
  }

  function handleToggle() {
    setOpen((prev) => {
      if (!prev) void refresh();
      return !prev;
    });
  }

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  async function markAsRead(notificationId: string) {
    if (readIds.has(notificationId)) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from("notification_reads").insert({
      notification_id: notificationId,
      user_id: user.id,
    });

    if (!error) {
      setReadIds((prev) => new Set(prev).add(notificationId));
    }
  }

  async function markAllAsRead() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const unread = notifications.filter((n) => !readIds.has(n.id));
    if (unread.length === 0) return;

    const { error } = await supabase
      .from("notification_reads")
      .insert(unread.map((n) => ({ notification_id: n.id, user_id: user.id })));

    if (!error) {
      setReadIds(new Set(notifications.map((n) => n.id)));
    }
  }

  return (
    <div className="relative">
      {open && (
        <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
      )}

      <button
        onClick={handleToggle}
        className="relative p-2 rounded-lg text-zinc-600 hover:bg-zinc-100 transition-colors"
        title="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 w-80 md:w-96 bg-white border border-zinc-200 rounded-xl shadow-lg z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100">
            <span className="text-sm font-semibold text-zinc-900">
              Notifications
            </span>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-xs text-indigo-600 hover:underline"
              >
                Mark all as read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <p className="px-4 py-6 text-sm text-zinc-400 text-center">
                Loading...
              </p>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-6 text-sm text-zinc-400 text-center">
                No notifications
              </p>
            ) : (
              notifications.map((n) => {
                const isUnread = !readIds.has(n.id);

                return (
                  <button
                    key={n.id}
                    onClick={() => markAsRead(n.id)}
                    className={`w-full text-left px-4 py-3 border-b border-zinc-50 last:border-b-0 hover:bg-zinc-50 transition-colors ${
                      isUnread ? "bg-indigo-50/50" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {isUnread && (
                        <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                      )}
                      <span
                        className={`text-sm truncate ${
                          isUnread
                            ? "font-semibold text-zinc-900"
                            : "text-zinc-700"
                        }`}
                      >
                        {n.title}
                      </span>
                      <span className="text-xs text-zinc-400 shrink-0 ml-auto">
                        {timeAgo(n.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1 line-clamp-2 whitespace-pre-line">
                      {n.body}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
