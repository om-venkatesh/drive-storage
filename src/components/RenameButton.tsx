"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Pencil } from "lucide-react";

export default function RenameButton({
  itemId,
  currentName,
}: {
  itemId: string;
  currentName: string;
}) {
  const supabase = createClient();
  const router = useRouter();

  async function handleRename() {
    const newName = prompt("New name:", currentName);
    if (!newName || newName === currentName) return;

    const { error } = await supabase
      .from("files")
      .update({ name: newName })
      .eq("id", itemId);

    if (error) {
      alert("Error renaming: " + error.message);
      return;
    }

    router.refresh();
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
