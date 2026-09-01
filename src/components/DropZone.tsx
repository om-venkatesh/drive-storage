"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadFiles } from "@/lib/upload";
import { useToast } from "@/context/ToastContext";
import { UploadCloud } from "lucide-react";

// Drag & drop upload zone shown on My Drive and inside folders. Shares the
// same upload pipeline (quota pre-flight, duplicate check, DB insert) as the
// Upload button. Clicking the zone opens a file browser too.
export default function DropZone({
  parentId,
  remainingBytes,
  maxFileSizeBytes,
}: {
  parentId: string | null;
  remainingBytes: number;
  maxFileSizeBytes: number | null;
}) {
  const [dragActive, setDragActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const supabase = createClient();
  const router = useRouter();
  const { toast } = useToast();

  async function handleFiles(files: File[]) {
    if (files.length === 0 || busy) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    setBusy(true);
    const outcome = await uploadFiles(
      supabase,
      {
        files,
        userId: user.id,
        parentId,
        remainingBytes,
        maxFileSizeBytes,
      },
      { onMessage: (message) => toast(message, "error") },
    );
    setBusy(false);

    if (outcome.uploaded > 0) {
      toast(
        `Uploaded ${outcome.uploaded} file${outcome.uploaded === 1 ? "" : "s"}.`,
        "success",
      );
    }
    router.refresh();
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    void handleFiles(Array.from(e.dataTransfer.files));
  }

  function onDragLeave(e: React.DragEvent) {
    // Only clear when the pointer actually left the zone (not a child).
    if (
      !e.relatedTarget ||
      !e.currentTarget.contains(e.relatedTarget as Node)
    ) {
      setDragActive(false);
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={() => inputRef.current?.click()}
      className={`mb-6 rounded-xl border-2 border-dashed px-6 py-8 text-center cursor-pointer transition-colors ${
        dragActive
          ? "border-indigo-400 bg-indigo-50"
          : "border-zinc-300 bg-white hover:bg-zinc-50"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        onChange={(e) => {
          void handleFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
        className="hidden"
      />

      <UploadCloud
        className={`w-6 h-6 mx-auto ${dragActive ? "text-indigo-500" : "text-zinc-400"}`}
      />
      <p className="text-sm text-zinc-600 mt-2">
        {busy
          ? "Uploading..."
          : dragActive
            ? "Drop files to upload"
            : "Drag & drop files here, or click to browse"}
      </p>
    </div>
  );
}
