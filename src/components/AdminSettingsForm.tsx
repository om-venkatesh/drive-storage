"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { bytesToGb, bytesToMb, gbToBytes, mbToBytes } from "@/lib/format";
import type { AppSettings } from "@/lib/storage";

// Owner-controlled global settings. Saves go straight to app_settings —
// the RLS policy only allows users listed in admin_ids to update the row.
export default function AdminSettingsForm({
  settings,
}: {
  settings: AppSettings;
}) {
  const [quotaGb, setQuotaGb] = useState(
    String(bytesToGb(settings.defaultQuotaBytes)),
  );
  const [retentionDays, setRetentionDays] = useState(
    String(settings.trashRetentionDays),
  );
  const [autoDelete, setAutoDelete] = useState(settings.autoDeleteEnabled);
  const [maxFileSizeMb, setMaxFileSizeMb] = useState(
    settings.maxFileSizeBytes === null
      ? ""
      : String(bytesToMb(settings.maxFileSizeBytes)),
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  const supabase = createClient();
  const router = useRouter();

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    const quota = parseFloat(quotaGb);
    const retention = parseInt(retentionDays, 10);
    const trimmedMax = maxFileSizeMb.trim();
    const maxFile = trimmedMax === "" ? null : parseFloat(trimmedMax);

    if (!Number.isFinite(quota) || quota <= 0) {
      setMessage({
        ok: false,
        text: "Default quota must be a positive number of GB.",
      });
      return;
    }
    if (!Number.isInteger(retention) || retention < 1) {
      setMessage({
        ok: false,
        text: "Retention must be a whole number of at least 1 day.",
      });
      return;
    }
    if (maxFile !== null && (!Number.isFinite(maxFile) || maxFile <= 0)) {
      setMessage({
        ok: false,
        text: "Max file size must be a positive number of MB, or empty for no limit.",
      });
      return;
    }

    setSaving(true);
    const { error } = await supabase
      .from("app_settings")
      .update({
        default_quota_bytes: gbToBytes(quota),
        trash_retention_days: retention,
        auto_delete_enabled: autoDelete,
        max_file_size_bytes: maxFile === null ? null : mbToBytes(maxFile),
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    setSaving(false);

    if (error) {
      setMessage({
        ok: false,
        text: `Could not save settings: ${error.message}`,
      });
      return;
    }

    setMessage({ ok: true, text: "Settings saved." });
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-zinc-200 rounded-xl p-6 max-w-xl"
    >
      <h2 className="text-lg font-semibold text-zinc-900 mb-4">
        Global settings
      </h2>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-zinc-600">
            Default storage quota (GB)
          </label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={quotaGb}
            onChange={(e) => setQuotaGb(e.target.value)}
            className="border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
            required
          />
          <p className="text-xs text-zinc-400">
            Applied to every user without a per-user override.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-zinc-600">
            Trash retention (days)
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={retentionDays}
            onChange={(e) => setRetentionDays(e.target.value)}
            className="border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
            required
          />
          <p className="text-xs text-zinc-400">
            Trashed items are permanently deleted automatically after this
            many days.
          </p>
        </div>

        <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3">
          <label className="flex items-center gap-2 text-sm text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoDelete}
              onChange={(e) => setAutoDelete(e.target.checked)}
              className="w-4 h-4 accent-indigo-600"
            />
            Enable auto-delete of trashed files
          </label>
          <p className="text-xs text-zinc-400 mt-1.5">
            When on, items in the trash are permanently deleted after the
            retention period above. When off, nothing is ever deleted
            automatically — trashed items stay until users remove them
            manually.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-zinc-600">
            Max file size (MB, optional)
          </label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={maxFileSizeMb}
            onChange={(e) => setMaxFileSizeMb(e.target.value)}
            placeholder="No limit"
            className="border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
          />
          <p className="text-xs text-zinc-400">
            Uploads of larger files are rejected. Leave empty for no limit.
          </p>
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
          disabled={saving}
          className="self-start bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save settings"}
        </button>
      </div>
    </form>
  );
}

