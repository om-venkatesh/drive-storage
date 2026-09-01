"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatBytes } from "@/lib/format";
import { Upload } from "lucide-react";

export default function UploadButton({
  parentId,
  remainingBytes,
  maxFileSizeBytes,
}: {
  parentId: string | null;
  remainingBytes: number;
  maxFileSizeBytes: number | null;
}) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const supabase = createClient();
  const router = useRouter();

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setProgress({ done: 0, total: files.length });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setUploading(false);
      return;
    }

    // Pre-flight budget, decremented locally as uploads succeed. The database
    // trigger on storage.objects is the real enforcement; this just avoids
    // starting uploads that are guaranteed to fail.
    let remaining = remainingBytes;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      if (maxFileSizeBytes !== null && file.size > maxFileSizeBytes) {
        alert(
          `"${file.name}" is too large. The maximum file size is ${formatBytes(maxFileSizeBytes)}.`,
        );
        setProgress((prev) => ({ ...prev, done: prev.done + 1 }));
        continue;
      }

      if (file.size > remaining) {
        alert(
          `Not enough storage space for "${file.name}". ${formatBytes(remaining)} remaining — delete files to free up space.`,
        );
        setProgress((prev) => ({ ...prev, done: prev.done + 1 }));
        continue;
      }

      let query = supabase
        .from("files")
        .select("id")
        .eq("owner_id", user.id)
        .eq("name", file.name)
        .eq("is_trashed", false);

      if (parentId === null) {
        query = query.is("parent_id", null);
      } else {
        query = query.eq("parent_id", parentId);
      }

      const { data: existingItem, error: checkError } = await query.limit(1);

      if (checkError) {
        console.error(`Error checking ${file.name}:`, checkError.message);
        setProgress((prev) => ({ ...prev, done: prev.done + 1 }));
        continue;
      }

      if (existingItem && existingItem.length > 0) {
        alert(`"${file.name}" already exists in this folder.`);
        setProgress((prev) => ({ ...prev, done: prev.done + 1 }));
        continue;
      }

      const storagePath = `${user.id}/${Date.now()}-${file.name}`;

      const { error: uploadError } = await supabase.storage
        .from("files")
        .upload(storagePath, file);

      if (uploadError) {
        if (uploadError.message?.includes("STORAGE_QUOTA_EXCEEDED")) {
          alert(
            `Not enough storage space for "${file.name}". Delete files to free up space or ask the owner for more storage.`,
          );
        } else if (uploadError.message?.includes("FILE_TOO_LARGE")) {
          alert(
            `"${file.name}" is larger than the maximum allowed file size.`,
          );
        } else {
          console.error(`Upload failed for ${file.name}:`, uploadError.message);
        }
        setProgress((prev) => ({ ...prev, done: prev.done + 1 }));
        continue;
      }

      const { error: insertError } = await supabase.from("files").insert({
        name: file.name,
        type: "file",
        owner_id: user.id,
        parent_id: parentId,
        storage_path: storagePath,
        size: file.size,
      });

      if (insertError) {
        await supabase.storage.from("files").remove([storagePath]);

        console.error(insertError.message);
        alert(`Failed to save "${file.name}".`);
        continue;
      }

      remaining -= file.size;
      setProgress((prev) => ({ ...prev, done: prev.done + 1 }));
    }

    setUploading(false);
    e.target.value = "";
    router.refresh();
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFilesSelected}
        className="hidden"
      />

      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
        className="flex items-center gap-2 px-4 py-2 bg-white border border-zinc-200 text-zinc-700 rounded-lg text-sm hover:bg-zinc-50 transition-colors disabled:opacity-50"
      >
        <Upload className="w-4 h-4" />
        {uploading
          ? `Uploading ${progress.done}/${progress.total}...`
          : "Upload"}
      </button>
    </>
  );
}

