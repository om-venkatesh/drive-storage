import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import RestoreButton from "@/components/RestoreButton";
import PermanentDeleteButton from "@/components/PermanentDeleteButton";
import { getAppSettings } from "@/lib/storage";
import { formatBytes } from "@/lib/format";
import { Folder, FileText } from "lucide-react";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysUntilDeletion(
  trashedAt: string | null,
  retentionDays: number,
): number | null {
  if (!trashedAt) return null;
  const deletionTime = new Date(trashedAt).getTime() + retentionDays * DAY_MS;
  return Math.max(0, Math.ceil((deletionTime - Date.now()) / DAY_MS));
}

export default async function TrashPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: items, error }, settings] = await Promise.all([
    supabase
      .from("files")
      .select("*")
      .eq("owner_id", user!.id)
      .eq("is_trashed", true)
      .order("name", { ascending: true }),
    getAppSettings(supabase),
  ]);

  if (error) {
    console.error(error);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-zinc-900 mb-1">Trash</h1>
      {settings.autoDeleteEnabled ? (
        <p className="text-sm text-zinc-500 mb-4">
          Items are permanently deleted automatically after{" "}
          {settings.trashRetentionDays}{" "}
          {settings.trashRetentionDays === 1 ? "day" : "days"} in the trash.
        </p>
      ) : (
        <p className="text-sm text-zinc-500 mb-4">
          Auto-delete is currently disabled — items stay in the trash until
          you delete them manually.
        </p>
      )}

      {items && items.length === 0 && (
        <p className="text-zinc-500 text-sm">Trash is empty</p>
      )}

      <div className="flex flex-col gap-1">
        {items?.map((item) => {
          const daysLeft = settings.autoDeleteEnabled
            ? daysUntilDeletion(item.trashed_at, settings.trashRetentionDays)
            : null;

          return (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-zinc-900 hover:bg-zinc-50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {item.type === "folder" ? (
                  <Folder className="w-5 h-5 text-blue-500 shrink-0" />
                ) : (
                  <FileText className="w-5 h-5 text-gray-500 shrink-0" />
                )}
                <span className="text-sm truncate">{item.name}</span>
                {item.type === "file" && item.size > 0 && (
                  <span className="text-xs text-zinc-400 shrink-0 hidden md:inline">
                    {formatBytes(item.size)}
                  </span>
                )}
                {daysLeft !== null && (
                  <span
                    className={`text-xs shrink-0 ${
                      daysLeft === 0
                        ? "text-red-600 font-medium"
                        : "text-zinc-400"
                    }`}
                  >
                    {daysLeft === 0
                      ? "Deleting soon"
                      : `Deletes in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 justify-end shrink-0">
                {" "}
                <RestoreButton itemId={item.id} />
                <PermanentDeleteButton itemId={item.id} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

