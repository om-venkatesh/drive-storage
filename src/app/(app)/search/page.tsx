import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import PreviewDialog from "@/components/PreviewDialog";
import DeleteButton from "@/components/DeleteButton";
import DownloadButton from "@/components/DownloadButton";
import RenameButton from "@/components/RenameButton";
import ShareButton from "@/components/ShareButton";
import MoveDialog from "@/components/MoveDialog";

import { Folder, FileText } from "lucide-react";

type FolderRecord = {
  id: string;
  name: string;
  parent_id: string | null;
};

async function getFolderPath(
  supabase: any,
  parentId: string | null,
): Promise<string> {
  if (!parentId) return "My Drive";

  const parts: string[] = [];
  let currentId: string | null = parentId;

  while (currentId) {
    const { data: folder, error }: { data: FolderRecord | null; error: any } =
      await supabase
        .from("files")
        .select("id, name, parent_id")
        .eq("id", currentId)
        .single();

    if (error || !folder) break;

    parts.unshift(folder.name);
    currentId = folder.parent_id;
  }

  return `My Drive > ${parts.join(" > ")}`;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let items: any[] = [];

  if (q && q.trim() !== "") {
    const { data, error } = await supabase
      .from("files")
      .select("*")
      .eq("owner_id", user.id)
      .eq("is_trashed", false)
      .ilike("name", `%${q}%`)
      .order("name", { ascending: true });

    if (error) {
      console.error(error);
    }

    items = [];

    for (const item of data ?? []) {
      const path = await getFolderPath(supabase, item.parent_id);

      items.push({
        ...item,
        path,
      });
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-black mb-4">
        Search results {q ? `for "${q}"` : ""}
      </h1>

      {!q && <p className="text-gray-500 text-sm">Type something to search</p>}

      {q && items.length === 0 && (
        <p className="text-gray-500 text-sm">No results found</p>
      )}

      <div className="flex flex-col gap-1">
        {items.map((item) => (
          <div
            key={item.id}
            className="group flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-zinc-900 hover:bg-zinc-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {item.type === "folder" ? (
                <Folder className="w-5 h-5 text-blue-500" />
              ) : (
                <FileText className="w-5 h-5 text-gray-500" />
              )}

              <div className="min-w-0">
                <p className="text-sm text-black truncate">{item.name}</p>

                <p className="text-xs text-gray-500 break-words">{item.path}</p>
              </div>
            </div>
            {item.type === "file" && (
              <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                <PreviewDialog
                  storagePath={item.storage_path}
                  fileName={item.name}
                />

                <DownloadButton
                  storagePath={item.storage_path}
                  fileName={item.name}
                />

                <RenameButton itemId={item.id} currentName={item.name} />

                <DeleteButton itemId={item.id} />

                <MoveDialog itemId={item.id} />

                <ShareButton fileId={item.id} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
