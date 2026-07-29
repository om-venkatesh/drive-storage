import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import RenameButton from "@/components/RenameButton";
import DeleteButton from "@/components/DeleteButton";
import DownloadButton from "@/components/DownloadButton";
import PreviewDialog from "@/components/PreviewDialog";
import { Folder, FileText } from "lucide-react";

export default async function SharedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: shares } = await supabase
    .from("shares")
    .select("file_id, permission")
    .eq("shared_with_user_id", user!.id);

  const fileIds = shares?.map((share) => share.file_id) ?? [];

  const permissionMap: Record<string, string> = {};
  shares?.forEach((share) => {
    permissionMap[share.file_id] = share.permission;
  });

  const { data: items, error } = fileIds.length
    ? await supabase
        .from("files")
        .select("*")
        .in("id", fileIds)
        .eq("is_trashed", false)
    : { data: [], error: null };

  if (error) {
    console.error(error);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-black mb-4">Shared with me</h1>

      {items && items.length === 0 && (
        <p className="text-gray-500 text-sm">Nothing shared with you yet</p>
      )}

      <div className="flex flex-col gap-1">
        {items?.map((item) => {
          const canEdit = permissionMap[item.id] === "write";

          return (
            <div
              key={item.id}
              className="group flex items-center gap-3 px-3 py-2 rounded-lg text-zinc-900 justify-between hover:bg-zinc-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                {item.type === "folder" ? (
                  <Folder className="w-5 h-5 text-blue-500" />
                ) : (
                  <FileText className="w-5 h-5 text-gray-500" />
                )}
                <span className="text-sm">{item.name}</span>
                <span className="text-xs text-gray-400">
                  ({permissionMap[item.id] ?? "unknown"})
                </span>
              </div>

              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {item.type === "file" && (
                  <>
                    <PreviewDialog
                      storagePath={item.storage_path}
                      fileName={item.name}
                    />
                    <DownloadButton
                      storagePath={item.storage_path}
                      fileName={item.name}
                    />
                  </>
                )}
                {canEdit && (
                  <>
                    <RenameButton itemId={item.id} currentName={item.name} />
                    <DeleteButton itemId={item.id} />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
