"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Trash2 } from "lucide-react";

export default function DeleteButton({
  itemId,
  onSuccess,
}: {
  itemId: string;
  onSuccess?: () => void;
}) {
  const supabase = createClient();
  const router = useRouter();

  async function handleDelete() {
    const confirmed = confirm("Move to trash?");
    if (!confirmed) return;

    const { error } = await supabase
      .from("files")
      .update({ is_trashed: true })
      .eq("id", itemId);

    if (error) {
      alert("Error deleting: " + error.message);
      return;
    }

    router.refresh();
    onSuccess?.();
  }

  return (
    <button
      onClick={handleDelete}
      title="Move to trash"
      className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 transition-colors"
    >
      <Trash2 className="w-4 h-4" />
    </button>
  );
}

