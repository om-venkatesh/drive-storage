import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Folder, FileText } from "lucide-react";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let items: any[] = [];

  if (q && q.trim() !== "") {
    const { data, error } = await supabase
      .from("files")
      .select("*")
      .eq("owner_id", user!.id)
      .eq("is_trashed", false)
      .ilike("name", `%${q}%`)
      .order("name", { ascending: true });

    if (error) {
      console.error(error);
    }

    items = data ?? [];
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-black mb-4">
        Search results {q ? `for "${q}"` : ""}
      </h1>

      {!q && <p className="text-gray-500 text-sm">Type something to search</p>}

      {q && items.length === 0 && (
        <p className="text-gray-500 text-sm">No results found</p>
      )}

      <div className="flex flex-col gap-1">
        {items.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-3 px-3 py-2 rounded-md text-black"
          >
            {item.type === "folder" ? (
              <Folder className="w-5 h-5 text-blue-500" />
            ) : (
              <FileText className="w-5 h-5 text-gray-500" />
            )}
            <span className="text-sm">{item.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
