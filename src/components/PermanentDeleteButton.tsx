"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import { X } from "lucide-react";

export default function PermanentDeleteButton({ itemId }: { itemId: string }) {
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();

  async function handleDelete() {
    const confirmed = confirm(
      "Permanently delete this? This cannot be undone.",
    );
    if (!confirmed) return;

    const { error } = await supabase.from("files").delete().eq("id", itemId);

    if (error) {
      toast("Error deleting: " + error.message, "error");
      return;
    }

    toast("Deleted forever.", "success");
    router.refresh();
  }

  return (
    <button
      onClick={handleDelete}
      title="Delete forever"
      className="p-2 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 transition-colors"
    >
      <X className="w-4 h-4" />
    </button>
  );
}

