"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/context/ToastContext";
import { UserPlus } from "lucide-react";

export default function ShareButton({ fileId }: { fileId: string }) {
  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();

  async function handleShare() {
    const email = prompt("Enter the email of the person to share with:");
    if (!email) return;

    const permissionInput = prompt("Permission level: type 'read' or 'write'");
    if (permissionInput !== "read" && permissionInput !== "write") {
      toast("Invalid permission. Must be 'read' or 'write'.", "error");
      return;
    }

    const { data: userId, error: lookupError } = await supabase.rpc(
      "get_user_id_by_email",
      { lookup_email: email },
    );

    if (lookupError || !userId) {
      toast("No user found with that email.", "error");
      return;
    }

    const { error: insertError } = await supabase.from("shares").insert({
      file_id: fileId,
      shared_with_user_id: userId,
      permission: permissionInput,
    });

    if (insertError) {
      toast("Error sharing: " + insertError.message, "error");
      return;
    }

    toast("Shared successfully!", "success");
    router.refresh();
  }

  return (
    <button
      onClick={handleShare}
      title="Share"
      className="p-2 rounded-lg text-zinc-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
    >
      <UserPlus className="w-4 h-4" />
    </button>
  );
}
