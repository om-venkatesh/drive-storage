"use client";

export default function RowActions({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      onClick={(e) => e.preventDefault()}
      className="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
    >
      {children}
    </div>
  );
}
