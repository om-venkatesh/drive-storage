import type { SupabaseClient } from "@supabase/supabase-js";
import { formatBytes } from "./format";

export type UploadOutcome = {
  uploaded: number;
  failed: number;
  skipped: number;
};

export type UploadCallbacks = {
  onProgress?: (done: number, total: number) => void;
  onMessage?: (message: string) => void;
};

export type UploadParams = {
  files: File[];
  userId: string;
  parentId: string | null;
  remainingBytes: number;
  maxFileSizeBytes: number | null;
};

// Shared upload pipeline used by both the Upload button and the drag & drop
// zone. The pre-flight checks here are a convenience for the UI — the
// database trigger on storage.objects is the real quota enforcement.
export async function uploadFiles(
  supabase: SupabaseClient,
  params: UploadParams,
  callbacks: UploadCallbacks = {},
): Promise<UploadOutcome> {
  const { files, userId, parentId, remainingBytes, maxFileSizeBytes } = params;
  const { onProgress, onMessage } = callbacks;

  const outcome: UploadOutcome = { uploaded: 0, failed: 0, skipped: 0 };
  let remaining = remainingBytes;
  const total = files.length;

  for (let i = 0; i < total; i++) {
    try {
      const file = files[i];

      if (maxFileSizeBytes !== null && file.size > maxFileSizeBytes) {
        onMessage?.(
          `"${file.name}" is too large. The maximum file size is ${formatBytes(maxFileSizeBytes)}.`,
        );
        outcome.skipped++;
        continue;
      }

      if (file.size > remaining) {
        onMessage?.(
          `Not enough storage space for "${file.name}". ${formatBytes(remaining)} remaining — delete files to free up space.`,
        );
        outcome.skipped++;
        continue;
      }

      let query = supabase
        .from("files")
        .select("id")
        .eq("owner_id", userId)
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
        outcome.failed++;
        continue;
      }

      if (existingItem && existingItem.length > 0) {
        onMessage?.(`"${file.name}" already exists in this folder.`);
        outcome.skipped++;
        continue;
      }

      const storagePath = `${userId}/${Date.now()}-${file.name}`;

      const { error: uploadError } = await supabase.storage
        .from("files")
        .upload(storagePath, file);

      if (uploadError) {
        if (uploadError.message?.includes("STORAGE_QUOTA_EXCEEDED")) {
          onMessage?.(
            `Not enough storage space for "${file.name}". Delete files to free up space or ask the owner for more storage.`,
          );
        } else if (uploadError.message?.includes("FILE_TOO_LARGE")) {
          onMessage?.(
            `"${file.name}" is larger than the maximum allowed file size.`,
          );
        } else {
          console.error(
            `Upload failed for ${file.name}:`,
            uploadError.message,
          );
        }
        outcome.failed++;
        continue;
      }

      const { error: insertError } = await supabase.from("files").insert({
        name: file.name,
        type: "file",
        owner_id: userId,
        parent_id: parentId,
        storage_path: storagePath,
        size: file.size,
      });

      if (insertError) {
        await supabase.storage.from("files").remove([storagePath]);

        console.error(insertError.message);
        onMessage?.(`Failed to save "${file.name}".`);
        outcome.failed++;
        continue;
      }

      remaining -= file.size;
      outcome.uploaded++;
    } finally {
      onProgress?.(i + 1, total);
    }
  }

  return outcome;
}
