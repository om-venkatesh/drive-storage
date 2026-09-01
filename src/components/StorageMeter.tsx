"use client";

import { formatBytes } from "@/lib/format";
import type { StorageSummary } from "@/lib/storage";

// Google Drive-style storage meter: progress bar + used/total, rendered at
// the bottom of the sidebar. Updates automatically on router.refresh()
// because the summary is fetched server-side in the (app) layout.
export default function StorageMeter({
  storage,
}: {
  storage: StorageSummary;
}) {
  const { usedBytes, quotaBytes } = storage;
  const percent =
    quotaBytes > 0 ? Math.min(100, (usedBytes / quotaBytes) * 100) : 0;

  const barColor =
    percent >= 90 ? "bg-red-500" : percent >= 75 ? "bg-amber-500" : "bg-indigo-600";

  return (
    <div className="mt-auto border-t border-zinc-200 pt-4 px-2">
      <div className="h-2 w-full rounded-full bg-zinc-200 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-zinc-500">
        {formatBytes(usedBytes)} of {formatBytes(quotaBytes)} used
      </p>
      {percent >= 90 && (
        <p className="mt-1 text-xs font-medium text-red-600">
          {percent >= 100
            ? "Storage full — delete files to free up space"
            : "Storage almost full"}
        </p>
      )}
    </div>
  );
}
