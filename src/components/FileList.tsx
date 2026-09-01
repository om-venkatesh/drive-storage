"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { Folder, FileText, Trash2, X } from "lucide-react";
import { formatBytes } from "@/lib/format";
import RenameButton from "@/components/RenameButton";
import DeleteButton from "@/components/DeleteButton";
import MoveDialog from "@/components/MoveDialog";
import ShareButton from "@/components/ShareButton";
import DownloadButton from "@/components/DownloadButton";
import PreviewDialog from "@/components/PreviewDialog";
import RowActions from "@/components/RowActions";
import StarButton from "@/components/StarButton";

type FileItem = {
  id: string;
  name: string;
  type: string;
  storage_path: string | null;
  size: number | null;
  is_starred: boolean;
};

export default function FileList({ items }: { items: FileItem[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const supabase = createClient();
  const router = useRouter();

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function clearSelection() {
    setSelected(new Set());
  }

  async function handleBulkDelete() {
    const confirmed = confirm(`Move ${selected.size} item(s) to trash?`);
    if (!confirmed) return;

    const ids = Array.from(selected);

    const { error } = await supabase
      .from("files")
      .update({ is_trashed: true })
      .in("id", ids);

    if (error) {
      alert("Error deleting: " + error.message);
      return;
    }

    clearSelection();
    router.refresh();
  }

  return (
    <div>
      {selected.size > 0 && (
        <div className="flex items-center justify-between bg-indigo-50 border border-indigo-100 rounded-lg px-4 py-2 mb-3">
          <span className="text-sm text-indigo-900 font-medium">
            {selected.size} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleBulkDelete}
              className="flex items-center gap-1.5 text-sm text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
            <button
              onClick={clearSelection}
              className="flex items-center gap-1.5 text-sm text-zinc-600 hover:bg-zinc-100 px-3 py-1.5 rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1">
        {items.map((item) =>
          item.type === "folder" ? (
            <div
              key={item.id}
              className="group flex items-center gap-3 px-3 py-2 rounded-lg text-zinc-900 hover:bg-zinc-50 transition-colors"
            >
              <input
                type="checkbox"
                checked={selected.has(item.id)}
                onChange={() => toggleSelect(item.id)}
                className="w-4 h-4 accent-indigo-600"
              />
              <Link
                href={`/folder/${item.id}`}
                className="flex items-center gap-3 flex-1 justify-between"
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
            </div>
          ) : (
            <div
              key={item.id}
              className="group flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-zinc-900 hover:bg-zinc-50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <input
                  type="checkbox"
                  checked={selected.has(item.id)}
                  onChange={() => toggleSelect(item.id)}
                  className="w-4 h-4 accent-indigo-600"
                />
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <FileText className="w-5 h-5 text-gray-500 shrink-0" />
                  <span className="text-sm truncate">{item.name}</span>
                  {item.size != null && item.size > 0 && (
                    <span className="text-xs text-zinc-400 shrink-0 hidden md:inline">
                      {formatBytes(item.size)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 justify-end transition-opacity shrink-0">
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
