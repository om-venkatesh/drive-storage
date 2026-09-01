const KB = 1024;
const MB = KB * 1024;
const GB = MB * 1024;
const TB = GB * 1024;

// Format a byte count for display, e.g. 1536 -> "1.5 KB"
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";

  if (bytes < KB) return `${Math.round(bytes)} B`;
  if (bytes < MB) return `${(bytes / KB).toFixed(1)} KB`;
  if (bytes < GB) return `${(bytes / MB).toFixed(1)} MB`;
  if (bytes < TB) return `${(bytes / GB).toFixed(1)} GB`;
  return `${(bytes / TB).toFixed(1)} TB`;
}

export function gbToBytes(gb: number): number {
  return Math.round(gb * GB);
}

export function bytesToGb(bytes: number): number {
  return Math.round((bytes / GB) * 100) / 100;
}

export function mbToBytes(mb: number): number {
  return Math.round(mb * MB);
}

export function bytesToMb(bytes: number): number {
  return Math.round((bytes / MB) * 100) / 100;
}

// Relative time for notifications: "just now", "5m ago", "2h ago", "3d ago",
// otherwise the localized date.
export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";

  const seconds = Math.floor((Date.now() - then) / 1000);
  if (seconds < 60) return "just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Date(iso).toLocaleDateString();
}
