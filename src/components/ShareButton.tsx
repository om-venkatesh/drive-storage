"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { UserPlus } from "lucide-react";

export default function ShareButton({ fileId }: { fileId: string }) {
  const supabase = createClient();
  const router = useRouter();

  async function handleShare() {
    const email = prompt("Enter the email of the person to share with:");
    if (!email) return;

    const permissionInput = prompt("Permission level: type 'read' or 'write'");
    if (permissionInput !== "read" && permissionInput !== "write") {
      alert("Invalid permission. Must be 'read' or 'write'.");
      return;
    }

    const { data: userId, error: lookupError } = await supabase.rpc(
      "get_user_id_by_email",
      { lookup_email: email },
    );

    console.log("USER ID:", userId);
    console.log("LOOKUP ERROR:", lookupError);

    if (lookupError || !userId) {
      alert("No user found with that email.");
      return;
    }

    const { error: insertError } = await supabase.from("shares").insert({
      file_id: fileId,
      shared_with_user_id: userId,
      permission: permissionInput,
    });

    if (insertError) {
      alert("Error sharing: " + insertError.message);
      return;
    }

    alert("Shared successfully!");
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
