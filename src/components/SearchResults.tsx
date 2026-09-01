"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { FileRow } from "@/lib/database-types";
import { useAuth } from "@/context/AuthContext";
import { useSearch } from "@/context/SearchContext";
import { useRouter } from "next/navigation";

import PreviewDialog from "@/components/PreviewDialog";
import DeleteButton from "@/components/DeleteButton";
import DownloadButton from "@/components/DownloadButton";
import RenameButton from "@/components/RenameButton";
import ShareButton from "@/components/ShareButton";
import MoveDialog from "@/components/MoveDialog";

import { Folder, FileText, Loader2 } from "lucide-react";

type FolderRecord = {
  id: string;
  name: string;
  parent_id: string | null;
};

type SearchItem = {
  id: string;
  name: string;
  type: string;
  parent_id: string | null;
  storage_path: string | null;
  isOwned: boolean;
  permission?: string;
  path: string;
};

async function getFolderPath(
  supabase: ReturnType<typeof createClient>,
  parentId: string | null,
): Promise<string> {
  if (!parentId) return "My Drive";

  const parts: string[] = [];
  let currentId: string | null = parentId;

  while (currentId) {
    const { data: folder } = (await supabase
      .from("files")
      .select("id, name, parent_id")
      .eq("id", currentId)
      .single()) as { data: FolderRecord | null };

    if (!folder) break;

    parts.unshift(folder.name);
    currentId = folder.parent_id;
  }

  return `My Drive > ${parts.join(" > ")}`;
}

export default function SearchResults() {
  const supabase = useRef(createClient()).current;

  const { user } = useAuth();
  const { searchValue } = useSearch();
  const latestQuery = useRef("");

  const router = useRouter();

  const [items, setItems] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    const query = searchValue.trim();

    if (query.length < 3) {
      void Promise.resolve().then(() => {
        setItems([]);
        setLoading(false);
      });
      return;
    }

    latestQuery.current = query;

    const timer = setTimeout(() => {
      setLoading(true);
      void fetchResults(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchValue, user, router]);

  async function fetchResults(query: string) {
    if (!user) return;

    try {
      const { data: shares } = await supabase
        .from("shares")
        .select("file_id, permission")
        .eq("shared_with_user_id", user.id);

      const sharedIds = shares?.map((s) => s.file_id) ?? [];

      const permissionMap: Record<string, string> = {};

      shares?.forEach((s) => {
        permissionMap[s.file_id] = s.permission;
      });

      const { data: ownedResults } = await supabase
        .from("files")
        .select("*")
        .eq("owner_id", user.id)
        .eq("is_trashed", false)
        .ilike("name", `%${query}%`)
        .order("name", { ascending: true });

      let sharedResults: FileRow[] = [];

      if (sharedIds.length > 0) {
        const { data } = await supabase
          .from("files")
          .select("*")
          .in("id", sharedIds)
          .eq("is_trashed", false)
          .ilike("name", `%${query}%`)
          .order("name", { ascending: true });

        sharedResults = data ?? [];
      }

      const combined = [
        ...(ownedResults ?? []).map((item) => ({
          ...item,
          isOwned: true,
        })),
        ...sharedResults.map((item) => ({
          ...item,
          isOwned: false,
          permission: permissionMap[item.id],
        })),
      ];

      const results: SearchItem[] = [];

      for (const item of combined) {
        const path = await getFolderPath(supabase, item.parent_id);

        results.push({
          ...item,
          path,
        });
      }
      if (latestQuery.current === query) {
        setItems(results);
      }
    } finally {
      if (latestQuery.current === query) {
        setLoading(false);
      }
    }
  }

  function refetch() {
    const query = searchValue.trim();
    if (query.length >= 3) {
      fetchResults(query);
    }
  }

  if (searchValue.trim().length < 3) {
    return (
      <div>
        <h1 className="text-2xl font-bold mb-4">Search Results</h1>

        <p className="text-zinc-500">Type at least 3 characters to search.</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-zinc-900 mb-4">Search Results</h1>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      ) : items.length === 0 ? (
        <p className="text-zinc-500 text-sm">No results found</p>
      ) : (
        <div className="flex flex-col gap-1">
          {items.map((item) => {
            const canEdit = item.isOwned || item.permission === "write";

            return (
              <div
                key={item.id}
                className="group flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg text-zinc-900 hover:bg-zinc-50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {item.type === "folder" ? (
                    <Folder className="w-5 h-5 text-blue-500 shrink-0" />
                  ) : (
                    <FileText className="w-5 h-5 text-gray-500 shrink-0" />
                  )}

                  <div className="min-w-0">
                    <p className="text-sm text-zinc-900 truncate">
                      {item.name}

                      {!item.isOwned && (
                        <span className="text-xs text-gray-400 ml-2">
                          (shared, {item.permission})
                        </span>
                      )}
                    </p>

                    <p className="text-xs text-gray-500 truncate">
                      {item.path}
                    </p>
                  </div>
                </div>

                {item.type === "file" && (
                  <div className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
                    <PreviewDialog
                      storagePath={item.storage_path ?? ""}
                      fileName={item.name}
                    />

                    <DownloadButton
                      storagePath={item.storage_path ?? ""}
                      fileName={item.name}
                    />

                    {canEdit && (
                      <>
                        <RenameButton
                          itemId={item.id}
                          currentName={item.name}
                          onSuccess={refetch}
                        />

                        <MoveDialog itemId={item.id} onSuccess={refetch}/>
                      </>
                    )}

                    {item.isOwned && (
                      <>
                        <DeleteButton itemId={item.id} onSuccess={refetch} />

                        <ShareButton fileId={item.id} />
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
