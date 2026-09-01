import UserQuotaEditor from "@/components/UserQuotaEditor";
import { formatBytes } from "@/lib/format";
import type { UserStorageRow } from "@/lib/storage";

export default function AdminUserList({
  users,
  defaultQuotaBytes,
}: {
  users: UserStorageRow[];
  defaultQuotaBytes: number;
}) {
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold text-zinc-900 mb-1">Users</h2>
      <p className="text-sm text-zinc-500 mb-4">
        A per-user quota override takes priority over the default quota. Leave
        the field empty and save to fall back to the default.
      </p>

      {users.length === 0 ? (
        <p className="text-sm text-zinc-500">No users found.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {users.map((u) => {
            const effectiveQuota = u.quota_bytes ?? defaultQuotaBytes;
            const percent =
              effectiveQuota > 0
                ? Math.min(100, (u.used_bytes / effectiveQuota) * 100)
                : 0;

            return (
              <div
                key={u.user_id}
                className="flex flex-wrap items-center justify-between gap-3 bg-white border border-zinc-200 rounded-lg px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm text-zinc-900 truncate">
                    {u.email ?? u.user_id}
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {formatBytes(u.used_bytes)} of {formatBytes(effectiveQuota)}{" "}
                    used ({Math.round(percent)}%)
                    {u.quota_bytes === null && " · default quota"}
                  </p>
                </div>
                <UserQuotaEditor userId={u.user_id} quotaBytes={u.quota_bytes} />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
