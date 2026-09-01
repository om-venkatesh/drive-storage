"use client";

import Link from "next/link";
import { HardDrive, Users, Trash2, Shield, Star, PieChart, X } from "lucide-react";
import StorageMeter from "@/components/StorageMeter";
import type { StorageSummary } from "@/lib/storage";

export default function Sidebar({
  isOpen,
  onClose,
  storage,
  isAdmin,
}: {
  isOpen: boolean;
  onClose: () => void;
  storage: StorageSummary;
  isAdmin: boolean;
}) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 md:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed md:static top-0 left-0 h-screen w-60 bg-white border-r border-zinc-200 flex flex-col p-4 z-50 transition-transform duration-200 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } md:translate-x-0`}
      >
        <div className="flex items-center justify-between mb-8 px-2">
          <div className="text-lg font-semibold text-zinc-900">
            Drive Clone
          </div>
          <button onClick={onClose} className="md:hidden text-zinc-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex flex-col gap-1">
          <Link
            href="/"
            onClick={onClose}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <HardDrive className="w-4 h-4" />
            My Drive
          </Link>
          <Link
            href="/starred"
            onClick={onClose}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <Star className="w-4 h-4" />
            Starred
          </Link>
          <Link
            href="/shared"
            onClick={onClose}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <Users className="w-4 h-4" />
            Shared with me
          </Link>
          <Link
            href="/storage"
            onClick={onClose}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <PieChart className="w-4 h-4" />
            Storage
          </Link>
          <Link
            href="/trash"
            onClick={onClose}
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Trash
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              onClick={onClose}
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-zinc-700 hover:bg-zinc-100 transition-colors"
            >
              <Shield className="w-4 h-4" />
              Admin
            </Link>
          )}
        </nav>

        <StorageMeter storage={storage} />
      </aside>
    </>
  );
}
