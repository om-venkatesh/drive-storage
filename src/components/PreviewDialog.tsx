"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Eye, X } from "lucide-react";

function getFileKind(fileName: string): "image" | "pdf" | "other" {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) return "image";
  if (ext === "pdf") return "pdf";
  return "other";
}

export default function PreviewDialog({
  storagePath,
  fileName,
}: {
  storagePath: string;
  fileName: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  const kind = getFileKind(fileName);

  async function openPreview() {
    setIsOpen(true);
    setLoading(true);

    const { data, error } = await supabase.storage
      .from("files")
      .createSignedUrl(storagePath, 60);

    if (error || !data) {
      setLoading(false);
      return;
    }

    setSignedUrl(data.signedUrl);
    setLoading(false);
  }

  function closePreview() {
    setIsOpen(false);
    setSignedUrl(null);
  }

  return (
    <>
      <button
        onClick={openPreview}
        title="Preview"
        className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
      >
        <Eye className="w-4 h-4" />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-8"
          onClick={closePreview}
        >
          <div
            className="bg-white rounded-lg w-full max-w-3xl max-h-full overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200">
              <span className="text-sm font-medium text-zinc-900 truncate">
                {fileName}
              </span>
              <button
                onClick={closePreview}
                className="p-1 rounded-lg text-zinc-500 hover:bg-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-auto flex items-center justify-center bg-zinc-50 min-h-[300px]">
              {loading && (
                <p className="text-sm text-zinc-500">Loading preview...</p>
              )}

              {!loading && signedUrl && kind === "image" && (
                <img
                  src={signedUrl}
                  alt={fileName}
                  className="max-w-full max-h-[70vh] object-contain"
                />
              )}

              {!loading && signedUrl && kind === "pdf" && (
                <iframe
                  src={signedUrl}
                  className="w-full h-[70vh]"
                  title={fileName}
                />
              )}

              {!loading && signedUrl && kind === "other" && (
                <p className="text-sm text-zinc-500 p-8 text-center">
                  No preview available for this file type. Use Download instead.
                </p>
              )}

              {!loading && !signedUrl && (
                <p className="text-sm text-red-500 p-8">
                  {"Couldn't load preview."}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}