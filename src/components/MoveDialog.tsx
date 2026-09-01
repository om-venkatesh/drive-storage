"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import { FolderInput, Folder } from "lucide-react";

export default function MoveDialog({
  itemId,
  onSuccess,
}: {
  itemId: string;
  onSuccess?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();

  async function openDialog() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data } = await supabase
      .from("files")
      .select("id, name")
      .eq("owner_id", user!.id)
      .eq("type", "folder")
      .eq("is_trashed", false)
      .order("name", { ascending: true });

    setFolders(data ?? []);
    setIsOpen(true);
  }

  async function handleMoveTo(destinationId: string | null) {
    const { error } = await supabase
      .from("files")
      .update({ parent_id: destinationId })
      .eq("id", itemId);

    if (error) {
      toast("Error moving: " + error.message, "error");
      return;
    }

    setIsOpen(false);
    toast("Moved.", "success");
    router.refresh();
    onSuccess?.();
  }

  return (
    <>
      <button
        onClick={openDialog}
        title="Move"
        className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
      >
        <FolderInput className="w-4 h-4" />
      </button>

      {isOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-80 max-h-96 overflow-y-auto">
            <h2 className="text-black font-semibold mb-4">Move to...</h2>

            <button
              onClick={() => handleMoveTo(null)}
              className="w-full text-left px-3 py-2 rounded-md hover:bg-gray-100 text-black text-sm mb-1"
            >
              📁 My Drive (root)
            </button>

            {folders.map((folder) => (
              <button
                key={folder.id}
                onClick={() => handleMoveTo(folder.id)}
                className="w-full text-left px-3 py-2 rounded-md hover:bg-gray-100 text-black text-sm mb-1"
              >
                <Folder className="w-4 h-4 text-indigo-500 inline mr-2" />
                {folder.name}
              </button>
            ))}

            <button
              onClick={() => setIsOpen(false)}
              className="w-full text-center px-3 py-2 rounded-md hover:bg-gray-100 text-gray-500 text-sm mt-2"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}
