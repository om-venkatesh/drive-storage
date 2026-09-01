"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import { ShieldOff, UserPlus } from "lucide-react";

type UserRow = {
  user_id: string;
  email: string | null;
};

// Owner-manageable admin list. Updates go through the app_settings RLS
// policy (admins only). Self-removal is blocked to prevent lockouts.
export default function AdminsPanel({
  adminIds,
  currentUserId,
  users,
}: {
  adminIds: string[];
  currentUserId: string;
  users: UserRow[];
}) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();

  async function updateAdminIds(next: string[]): Promise<boolean> {
    setBusy(true);
    const { error } = await supabase
      .from("app_settings")
      .update({ admin_ids: next, updated_at: new Date().toISOString() })
      .eq("id", 1);
    setBusy(false);

    if (error) {
      toast("Failed to update admins: " + error.message, "error");
      return false;
    }

    router.refresh();
    return true;
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const lookup = email.trim().toLowerCase();
    if (!lookup || busy) return;

    setBusy(true);
    const { data: userId, error } = await supabase.rpc(
      "get_user_id_by_email",
      { lookup_email: lookup },
    );
    setBusy(false);

    if (error || !userId) {
      toast("No user found with that email.", "error");
      return;
    }

    if (adminIds.includes(userId)) {
      toast("That user is already an admin.", "info");
      return;
    }

    if (await updateAdminIds([...adminIds, userId])) {
      toast("Admin added.", "success");
      setEmail("");
    }
  }

  async function handleRemove(id: string) {
    if (id === currentUserId || busy) return;
    if (!confirm("Remove this admin?")) return;

    if (await updateAdminIds(adminIds.filter((a) => a !== id))) {
      toast("Admin removed.", "success");
    }
  }

  return (
    <section className="mt-10 max-w-xl">
      <h2 className="text-lg font-semibold text-zinc-900 mb-1">Admins</h2>
      <p className="text-sm text-zinc-500 mb-4">
        Admins can manage quotas, retention, notifications and other admins.
        You cannot remove yourself.
      </p>

      <div className="flex flex-col gap-2">
        {adminIds.length === 0 && (
          <p className="text-sm text-zinc-500">No admins configured.</p>
        )}
        {adminIds.map((id) => {
          const u = users.find((x) => x.user_id === id);
          const isSelf = id === currentUserId;

          return (
            <div
              key={id}
              className="flex items-center justify-between gap-3 bg-white border border-zinc-200 rounded-lg px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm text-zinc-900 truncate">
                  {u?.email ?? id}
                  {isSelf && " (you)"}
                </p>
                {!u && (
                  <p className="text-xs text-zinc-400 mt-0.5">id: {id}</p>
                )}
              </div>
              <button
                onClick={() => handleRemove(id)}
                disabled={isSelf || busy}
                title={isSelf ? "You cannot remove yourself" : "Remove admin"}
                className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
              >
                <ShieldOff className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>

      <form onSubmit={handleAdd} className="mt-4 flex items-center gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="user@example.com"
          className="flex-1 border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
          required
        />
        <button
          type="submit"
          disabled={busy}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          {busy ? "Working..." : "Add admin"}
        </button>
      </form>
    </section>
  );
}
