"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { timeAgo } from "@/lib/format";
import { Trash2 } from "lucide-react";

export type NotificationRow = {
  id: string;
  title: string;
  body: string;
  created_at: string;
};

// Admin composer: broadcasts a message to all users by inserting into
// notifications (RLS allows inserts for admins only) and lists recent
// broadcasts with delete.
export default function NotificationsPanel({
  recent,
}: {
  recent: NotificationRow[];
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const supabase = createClient();
  const router = useRouter();

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    if (!title.trim() || !body.trim()) {
      setMessage({
        ok: false,
        text: "Both a title and a message are required.",
      });
      return;
    }

    setSending(true);
    const { error } = await supabase.from("notifications").insert({
      title: title.trim(),
      body: body.trim(),
    });
    setSending(false);

    if (error) {
      setMessage({ ok: false, text: `Could not send: ${error.message}` });
      return;
    }

    setTitle("");
    setBody("");
    setMessage({ ok: true, text: "Notification sent to all users." });
    router.refresh();
  }

  async function handleDelete(id: string) {
    const confirmed = confirm("Delete this notification for everyone?");
    if (!confirmed) return;

    setDeletingId(id);
    const { error } = await supabase
      .from("notifications")
      .delete()
      .eq("id", id);
    setDeletingId(null);

    if (error) {
      alert("Failed to delete: " + error.message);
      return;
    }

    router.refresh();
  }

  return (
    <section className="mt-10 max-w-xl">
      <h2 className="text-lg font-semibold text-zinc-900 mb-1">
        Notifications
      </h2>
      <p className="text-sm text-zinc-500 mb-4">
        Broadcast a message to every user — it appears in the notification
        bell in their navbar.
      </p>

      <form
        onSubmit={handleSend}
        className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-zinc-600">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Scheduled maintenance"
            className="border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-zinc-600">Message</label>
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the message users will see..."
            className="border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all resize-y"
            required
          />
        </div>

        {message && (
          <p
            className={`text-sm rounded-lg px-3 py-2 border ${
              message.ok
                ? "text-emerald-700 bg-emerald-50 border-emerald-100"
                : "text-red-600 bg-red-50 border-red-100"
            }`}
          >
            {message.text}
          </p>
        )}

        <button
          type="submit"
          disabled={sending}
          className="self-start bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50"
        >
          {sending ? "Sending..." : "Send to all users"}
        </button>
      </form>

      {recent.length > 0 && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-zinc-900 mb-2">
            Recent notifications
          </h3>
          <div className="flex flex-col gap-2">
            {recent.map((n) => (
              <div
                key={n.id}
                className="bg-white border border-zinc-200 rounded-lg px-4 py-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900 truncate">
                    {n.title}
                  </p>
                  <p className="text-xs text-zinc-500 whitespace-pre-line line-clamp-2 mt-0.5">
                    {n.body}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">
                    {timeAgo(n.created_at)}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(n.id)}
                  disabled={deletingId === n.id}
                  title="Delete notification"
                  className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
