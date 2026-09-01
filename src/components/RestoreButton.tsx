"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import { RotateCcw } from "lucide-react";

export default function RestoreButton({ itemId }: { itemId: string }) {
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();

  async function handleRestore() {
    const { error } = await supabase
      .from("files")
      .update({ is_trashed: false })
      .eq("id", itemId);

    if (error) {
      toast("Error restoring: " + error.message, "error");
      return;
    }

    toast("Restored.", "success");
    router.refresh();
  }

  return (
  <button
    onClick={handleRestore}
    title="Restore"
    className="p-2 rounded-lg text-zinc-500 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
  >
    <RotateCcw className="w-4 h-4" />
  </button>
);
}
