"use client";

import { useSearch } from "@/context/SearchContext";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import NotificationBell from "@/components/NotificationBell";
import { Search, LogOut, Menu } from "lucide-react";

export default function Navbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { user, signOut } = useAuth();
  const { searchValue, setSearchValue } = useSearch();
  const router = useRouter();

  useEffect(() => {
    const query = searchValue.trim();

    if (query.length >= 3 && window.location.pathname !== "/search") {
      router.push("/search");
    }
  }, [searchValue, router]);
  
  function handleSearch(e: React.FormEvent) {
    e.preventDefault();

    const query = searchValue.trim();

    if (!query) return;

    router.push(`/search?q=${encodeURIComponent(query)}`);
  }

  async function handleSignOut() {
    router.push("/login");
    await signOut();
  }

  return (
    <header className="h-16 border-b border-zinc-200 bg-white flex items-center justify-between px-6 gap-4">
      <button
        onClick={onMenuClick}
        className="md:hidden text-zinc-600 p-2 -ml-2"
      >
        <Menu className="w-5 h-5" />
      </button>
      <div className="w-full md:w-1/2 relative">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search in Drive"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSearch(e);
          }}
          className="w-full pl-10 pr-4 py-2 rounded-lg bg-zinc-100 text-sm text-zinc-900 outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300 border border-transparent transition-all"
        />
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <NotificationBell />
        {user && (
          <span className="text-sm text-zinc-500 hidden sm:inline">
            {user.email}
          </span>
        )}
        <button
          onClick={handleSignOut}
          className="flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900 px-3 py-1.5 rounded-lg hover:bg-zinc-100 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Sign out</span>
        </button>
        <div className="w-8 h-8 rounded-full bg-indigo-500 flex items-center justify-center text-white text-xs font-medium">
          {user?.email?.[0]?.toUpperCase() ?? "?"}
        </div>
      </div>
    </header>
  );
}
