"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import { FolderPlus } from "lucide-react";

export default function CreateFolderButton({
  parentId,
}: {
  parentId: string | null;
}) {
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();

  async function handleCreateFolder() {
    const input = prompt("Folder name:");
    if (!input) return;

    const name = input.trim();

    if (!name) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    let query = supabase
      .from("files")
      .select("id")
      .eq("owner_id", user.id)
      .eq("name", name)
      .eq("is_trashed", false);

    if (parentId === null) {
      query = query.is("parent_id", null);
    } else {
      query = query.eq("parent_id", parentId);
    }

    const { data: existingItem, error: checkError } = await query.limit(1);

    if (checkError) {
      toast(checkError.message, "error");
      return;
    }

    if (existingItem && existingItem.length > 0)  {
      toast("A file or folder with this name already exists.", "error");
      return;
    }

    const { error } = await supabase.from("files").insert({
      name,
      type: "folder",
      owner_id: user.id,
      parent_id: parentId,
    });

    if (error) {
      toast("Error creating folder: " + error.message, "error");
      return;
    }

    toast("Folder created.", "success");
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
