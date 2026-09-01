import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import CreateFolderButton from "@/components/CreateFolderButton";
import UploadButton from "@/components/UploadButton";
import RenameButton from "@/components/RenameButton";
import DeleteButton from "@/components/DeleteButton";
import RowActions from "@/components/RowActions";
import DownloadButton from "@/components/DownloadButton";
import MoveDialog from "@/components/MoveDialog";
import ShareButton from "@/components/ShareButton";
import PreviewDialog from "@/components/PreviewDialog";
import { Folder, FileText } from "lucide-react";
import Link from "next/link";
import { getAppSettings, getStorageSummary } from "@/lib/storage";
import StarButton from "@/components/StarButton";
import DropZone from "@/components/DropZone";

export default async function FolderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const breadcrumbs: { id: string; name: string }[] = [];
  let currentId: string | null = id;

  while (currentId !== null) {
    const result = await supabase
      .from("files")
      .select("id, name, parent_id")
      .eq("id", currentId)
      .single();

    const folder = result.data as {
      id: string;
      name: string;
      parent_id: string | null;
    } | null;

    if (!folder) break;

    breadcrumbs.unshift({ id: folder.id, name: folder.name });
    currentId = folder.parent_id;
  }

  const { data: items, error } = await supabase
    .from("files")
    .select("*")
    .eq("owner_id", user!.id)
    .eq("is_trashed", false)
    .eq("parent_id", id)
    .order("type", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    console.error(error);
  }

  const [storage, settings] = await Promise.all([
    getStorageSummary(supabase, user!.id),
    getAppSettings(supabase),
  ]);

  return (
    <div>
      <div className="flex items-center gap-2 text-sm text-gray-600 mb-4">
        <Link href="/" className="hover:underline text-black">
          My Drive
        </Link>
        {breadcrumbs.map((crumb) => (
          <span key={crumb.id} className="flex items-center gap-2">
            <span>/</span>
            <Link
              href={`/folder/${crumb.id}`}
              className="hover:underline text-black"
            >
              {crumb.name}
            </Link>
          </span>
        ))}
      </div>

      <h1 className="text-2xl font-bold text-black mb-4">
        {breadcrumbs[breadcrumbs.length - 1]?.name ?? "Folder"}
      </h1>
      <div className="flex items-center gap-2 mb-4">
        <CreateFolderButton parentId={id} />
        <UploadButton
          parentId={id}
          remainingBytes={Math.max(0, storage.quotaBytes - storage.usedBytes)}
          maxFileSizeBytes={settings.maxFileSizeBytes}
        />
      </div>

      <DropZone
        parentId={id}
        remainingBytes={Math.max(0, storage.quotaBytes - storage.usedBytes)}
        maxFileSizeBytes={settings.maxFileSizeBytes}
      />

      {items && items.length === 0 && (
        <p className="text-gray-500 text-sm">No files yet</p>
      )}

      <div className="flex flex-col gap-1">
        {items?.map((item) =>
          item.type === "folder" ? (
            <Link
              key={item.id}
              href={`/folder/${item.id}`}
              className="group flex items-center gap-3 px-3 py-2 rounded-lg text-zinc-900 justify-between hover:bg-zinc-50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <Folder className="w-5 h-5 text-blue-500 shrink-0" />
                <span className="text-sm truncate">{item.name}</span>
              </div>
              <RowActions>
                <StarButton itemId={item.id} starred={item.is_starred} />
                <RenameButton itemId={item.id} currentName={item.name} />
                <DeleteButton itemId={item.id} />
                <MoveDialog itemId={item.id} />
              </RowActions>
            </Link>
          ) : (
            <div
              key={item.id}
              className="group flex items-center gap-3 px-3 py-2 rounded-lg text-zinc-900 justify-between hover:bg-zinc-50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <FileText className="w-5 h-5 text-gray-500 shrink-0" />
                <span className="text-sm truncate">{item.name}</span>
              </div>
              <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                <StarButton itemId={item.id} starred={item.is_starred} />
                <PreviewDialog
                  storagePath={item.storage_path ?? ""}
                  fileName={item.name}
                />
                <DownloadButton
                  storagePath={item.storage_path ?? ""}
                  fileName={item.name}
                />
                <RenameButton itemId={item.id} currentName={item.name} />
                <DeleteButton itemId={item.id} />
                <MoveDialog itemId={item.id} />
                <ShareButton fileId={item.id} />
              </div>
            </div>
          ),
        )}
      </div>
    </div>
  );
}
