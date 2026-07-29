"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { FolderPlus } from "lucide-react";

export default function CreateFolderButton({
  parentId,
}: {
  parentId: string | null;
}) {
  const supabase = createClient();
  const router = useRouter();

  async function handleCreateFolder() {
    const name = prompt("Folder name:");
    if (!name) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from("files").insert({
      name,
      type: "folder",
      owner_id: user.id,
      parent_id: parentId,
    });

    if (error) {
      alert("Error creating folder: " + error.message);
      return;
    }

    router.refresh();
  }

  return (
    <button
      onClick={handleCreateFolder}
      className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-700 transition-colors"
    >
      <FolderPlus className="w-4 h-4" />
      New Folder
    </button>
  );
}
