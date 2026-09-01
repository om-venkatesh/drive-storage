import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import FileList from "@/components/FileList";

export default async function StarredPage() {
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
    .eq("is_starred", true)
    .eq("is_trashed", false)
    .order("type", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    console.error(error);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-black mb-4">Starred</h1>

      {items && items.length === 0 && (
        <p className="text-gray-500 text-sm">
          No starred files. Use the star icon on any file or folder to pin it
          here.
        </p>
      )}

      <FileList items={items ?? []} />
    </div>
  );
}
