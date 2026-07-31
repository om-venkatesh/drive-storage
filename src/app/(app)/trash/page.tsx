import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import RestoreButton from "@/components/RestoreButton";
import PermanentDeleteButton from "@/components/PermanentDeleteButton";
import { Folder, FileText } from "lucide-react";

export default async function TrashPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: items, error } = await supabase
    .from("files")
    .select("*")
    .eq("owner_id", user!.id)
    .eq("is_trashed", true)
    .order("name", { ascending: true });

  if (error) {
    console.error(error);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-zinc-900 mb-4">Trash</h1>

      {items && items.length === 0 && (
        <p className="text-zinc-500 text-sm">Trash is empty</p>
      )}

      <div className="flex flex-col gap-1">
        {items?.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-zinc-900 hover:bg-zinc-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {item.type === "folder" ? (
                <Folder className="w-5 h-5 text-blue-500 shrink-0" />
              ) : (
                <FileText className="w-5 h-5 text-gray-500 shrink-0" />
              )}
              <span className="text-sm truncate">{item.name}</span>
            </div>
            <div className="flex items-center gap-2 justify-end shrink-0">
              {" "}
              <RestoreButton itemId={item.id} />
              <PermanentDeleteButton itemId={item.id} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
