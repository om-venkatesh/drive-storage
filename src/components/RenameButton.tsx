"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import { Pencil } from "lucide-react";

export default function RenameButton({
  itemId,
  currentName,
  onSuccess,
}: {
  itemId: string;
  currentName: string;
  onSuccess?: () => void;
}) {
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();

  async function handleRename() {
    const input = prompt("New name:", currentName);
    if (!input) return;

    const newName = input.trim();

    if (!newName || newName === currentName) return;

    const { data: currentItem, error: currentItemError } = await supabase
      .from("files")
      .select("owner_id, parent_id")
      .eq("id", itemId)
      .single();

    if (currentItemError) {
      toast(currentItemError.message, "error");
      return;
    }

    let query = supabase
      .from("files")
      .select("id")
      .eq("owner_id", currentItem.owner_id)
      .eq("name", newName)
      .eq("is_trashed", false)
      .neq("id", itemId);

    if (currentItem.parent_id === null) {
      query = query.is("parent_id", null);
    } else {
      query = query.eq("parent_id", currentItem.parent_id);
    }

    const { data: existingItem, error: checkError } = await query.limit(1);

    if (checkError) {
      toast(checkError.message, "error");
      return;
    }

    if (existingItem && existingItem.length > 0) {
      toast("A file or folder with this name already exists.", "error");
      return;
    }

    const { error } = await supabase
      .from("files")
      .update({ name: newName })
      .eq("id", itemId);

    if (error) {
      toast("Error renaming: " + error.message, "error");
      return;
    }

    toast("Renamed.", "success");
    router.refresh();
    onSuccess?.();
  }

  return (
    <button
      onClick={handleRename}
      title="Rename"
      className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
    >
      <Pencil className="w-4 h-4" />
    </button>
  );
}