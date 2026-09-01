"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import { Star } from "lucide-react";

// Star toggle shown on file/folder rows. preventDefault + stopPropagation so
// clicking it inside a row Link doesn't navigate.
export default function StarButton({
  itemId,
  starred,
}: {
  itemId: string;
  starred: boolean;
}) {
  const [busy, setBusy] = useState(false);

  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;

    setBusy(true);
    const { error } = await supabase
      .from("files")
      .update({ is_starred: !starred })
      .eq("id", itemId);
    setBusy(false);

    if (error) {
      toast("Failed to update star: " + error.message, "error");
      return;
    }

    router.refresh();
  }

  return (
    <button
      onClick={toggle}
      disabled={busy}
      title={starred ? "Remove star" : "Add star"}
      className="p-2 rounded-lg text-zinc-400 hover:text-amber-500 hover:bg-amber-50 transition-colors disabled:opacity-50"
    >
      <Star
        className={`w-4 h-4 ${starred ? "fill-amber-400 text-amber-400" : ""}`}
      />
    </button>
  );
}
