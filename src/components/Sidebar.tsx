import Link from "next/link";
import { HardDrive, Users, Trash2 } from "lucide-react";

export default function Sidebar() {
  return (
    <aside className="hidden md:flex w-60 h-screen bg-white border-r border-zinc-200 flex-col p-4">
      <div className="text-lg font-semibold text-zinc-900 mb-8 px-2">
        Drive Clone
      </div>

      <nav className="flex flex-col gap-1">
        <Link
          href="/"
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
        >
          <HardDrive className="w-4 h-4" />
          My Drive
        </Link>
        <Link
          href="/shared"
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
        >
          <Users className="w-4 h-4" />
          Shared with me
        </Link>
        <Link
          href="/trash"
          className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          Trash
        </Link>
      </nav>
    </aside>
  );
}