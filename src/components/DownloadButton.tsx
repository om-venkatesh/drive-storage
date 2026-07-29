"use client";

import { createClient } from "@/lib/supabase/client";
import { Download } from "lucide-react";

export default function DownloadButton({
  storagePath,
  fileName,
}: {
  storagePath: string;
  fileName: string;
}) {
  const supabase = createClient();

  async function handleDownload() {
    const { data, error } = await supabase.storage
      .from("files")
      .download(storagePath);

    if (error || !data) {
      alert("Error downloading: " + error?.message);
      return;
    }

    const url = URL.createObjectURL(data);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <button
      onClick={handleDownload}
      title="Download"
      className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
    >
      <Download className="w-4 h-4" />
    </button>
  );
}
