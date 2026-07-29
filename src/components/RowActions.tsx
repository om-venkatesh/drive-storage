"use client";

export default function RowActions({ children }: { children: React.ReactNode }) {
  return (
    <div
      onClick={(e) => e.preventDefault()}
      className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
    >
      {children}
    </div>
  );
}