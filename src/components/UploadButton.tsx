"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadFiles } from "@/lib/upload";
import { useToast } from "@/context/ToastContext";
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
  const { toast } = useToast();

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

    const outcome = await uploadFiles(
      supabase,
      {
        files: Array.from(files),
        userId: user.id,
        parentId,
        remainingBytes,
        maxFileSizeBytes,
      },
      {
        onProgress: (done, total) => setProgress({ done, total }),
        onMessage: (message) => toast(message, "error"),
      },
    );

    if (outcome.uploaded > 0) {
      toast(
        `Uploaded ${outcome.uploaded} file${outcome.uploaded === 1 ? "" : "s"}.`,
        "success",
      );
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


