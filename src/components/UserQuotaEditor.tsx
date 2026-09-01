"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { bytesToGb, gbToBytes } from "@/lib/format";

// Per-user quota override editor. Empty value = fall back to the default
// quota (stored as NULL in user_storage.quota_bytes via set_user_quota).
export default function UserQuotaEditor({
  userId,
  quotaBytes,
}: {
  userId: string;
  quotaBytes: number | null;
}) {
  const [value, setValue] = useState(
    quotaBytes === null ? "" : String(bytesToGb(quotaBytes)),
  );
  const [saving, setSaving] = useState(false);

  const supabase = createClient();
  const router = useRouter();

  async function handleSave() {
    const trimmed = value.trim();
    const parsed = trimmed === "" ? null : parseFloat(trimmed);

    if (parsed !== null && (!Number.isFinite(parsed) || parsed <= 0)) {
      alert(
        "Quota must be a positive number of GB, or empty to use the default.",
      );
      return;
    }

    setSaving(true);
    const { error } = await supabase.rpc("set_user_quota", {
      target_user_id: userId,
      new_quota_bytes: parsed === null ? null : gbToBytes(parsed),
    });
    setSaving(false);

    if (error) {
      alert("Failed to update quota: " + error.message);
      return;
    }

    router.refresh();
  }

  return (
    <div className="flex items-center gap-2 shrink-0">
      <input
        type="number"
        min="0.01"
        step="0.01"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Default"
        title="Custom quota in GB — empty means the default quota"
        className="w-28 border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
      />
      <span className="text-xs text-zinc-400">GB</span>
      <button
        onClick={handleSave}
        disabled={saving}
        className="text-sm text-indigo-600 hover:bg-indigo-50 rounded-lg px-3 py-2 transition-colors disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save"}
      </button>
    </div>
  );
}
