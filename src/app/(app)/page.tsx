import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import CreateFolderButton from "@/components/CreateFolderButton";
import UploadButton from "@/components/UploadButton";
import FileList from "@/components/FileList";
import DropZone from "@/components/DropZone";
import { getAppSettings, getStorageSummary } from "@/lib/storage";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: items, error } = await supabase
    .from("files")
    .select("*")
    .eq("owner_id", user!.id)
    .eq("is_trashed", false)
    .is("parent_id", null)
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
      <h1 className="text-2xl font-bold text-black mb-4">My Drive</h1>
      <div className="flex items-center gap-2 mb-4">
        <CreateFolderButton parentId={null} />
        <UploadButton
          parentId={null}
          remainingBytes={Math.max(0, storage.quotaBytes - storage.usedBytes)}
          maxFileSizeBytes={settings.maxFileSizeBytes}
        />
      </div>

      <DropZone
        parentId={null}
        remainingBytes={Math.max(0, storage.quotaBytes - storage.usedBytes)}
        maxFileSizeBytes={settings.maxFileSizeBytes}
      />

      {items && items.length === 0 && (
        <p className="text-gray-500 text-sm">No files yet</p>
      )}

      <FileList items={items ?? []} />
    </div>
  );
}