import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { getStorageSummary } from "@/lib/storage";
import { fileCategory, formatBytes } from "@/lib/format";

const CATEGORY_COLORS: Record<string, string> = {
  Images: "bg-emerald-500",
  Videos: "bg-rose-500",
  Audio: "bg-amber-500",
  Documents: "bg-indigo-500",
  Archives: "bg-sky-500",
  Other: "bg-zinc-400",
};

export default async function StoragePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [summary, { data: files }, { data: trashed }] = await Promise.all([
    getStorageSummary(supabase, user!.id),
    supabase
      .from("files")
      .select("name, size")
      .eq("owner_id", user!.id)
      .eq("is_trashed", false)
      .eq("type", "file"),
    supabase
      .from("files")
      .select("size")
      .eq("owner_id", user!.id)
      .eq("is_trashed", true)
      .eq("type", "file"),
  ]);

  const categories = new Map<string, number>([
    ["Images", 0],
    ["Videos", 0],
    ["Audio", 0],
    ["Documents", 0],
    ["Archives", 0],
    ["Other", 0],
  ]);

  for (const f of files ?? []) {
    const category = fileCategory(f.name);
    categories.set(category, (categories.get(category) ?? 0) + (f.size ?? 0));
  }

  const rows = [...categories.entries()]
    .map(([name, bytes]) => ({ name, bytes }))
    .filter((r) => r.bytes > 0)
    .sort((a, b) => b.bytes - a.bytes);

  const activeBytes = rows.reduce((sum, r) => sum + r.bytes, 0);
  const trashedBytes = (trashed ?? []).reduce(
    (sum, f) => sum + (f.size ?? 0),
    0,
  );

  const percent =
    summary.quotaBytes > 0
      ? Math.min(100, (summary.usedBytes / summary.quotaBytes) * 100)
      : 0;

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-black mb-6">Storage</h1>

      <div className="bg-white border border-zinc-200 rounded-xl p-6">
        <div className="flex items-baseline justify-between mb-3">
          <span className="text-sm font-medium text-zinc-900">
            {formatBytes(summary.usedBytes)} of{" "}
            {formatBytes(summary.quotaBytes)} used
          </span>
          <span className="text-sm text-zinc-500">
            {Math.round(percent)}%
          </span>
        </div>
        <div className="h-3 w-full rounded-full bg-zinc-200 overflow-hidden">
          <div
            className="h-full rounded-full bg-indigo-600"
            style={{ width: `${percent}%` }}
          />
        </div>
        {trashedBytes > 0 && (
          <p className="text-xs text-zinc-500 mt-3">
            {formatBytes(trashedBytes)} is in the trash and still counts
            toward your quota until it is permanently deleted.
          </p>
        )}
      </div>

      <h2 className="text-sm font-semibold text-zinc-900 mt-8 mb-3">
        By type
      </h2>

      {rows.length === 0 ? (
        <p className="text-sm text-zinc-500">No files yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((r) => {
            const pct = activeBytes > 0 ? (r.bytes / activeBytes) * 100 : 0;

            return (
              <div key={r.name}>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-zinc-700">{r.name}</span>
                  <span className="text-zinc-500">
                    {formatBytes(r.bytes)} ({Math.round(pct)}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-zinc-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${CATEGORY_COLORS[r.name]}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
