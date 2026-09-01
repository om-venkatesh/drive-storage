import type { SupabaseClient } from "@supabase/supabase-js";

export type StorageSummary = {
  usedBytes: number;
  quotaBytes: number;
};

export type AppSettings = {
  defaultQuotaBytes: number;
  trashRetentionDays: number;
  autoDeleteEnabled: boolean;
  maxFileSizeBytes: number | null;
  adminIds: string[];
};

export type UserStorageRow = {
  user_id: string;
  email: string | null;
  used_bytes: number;
  quota_bytes: number | null;
};

const FALLBACK_DEFAULT_QUOTA_BYTES = 1073741824; // 1 GiB

// Used + effective quota for one user. The per-user override in user_storage
// wins; otherwise the global default from app_settings applies.
export async function getStorageSummary(
  supabase: SupabaseClient,
  userId: string,
): Promise<StorageSummary> {
  const [usageResult, settingsResult] = await Promise.all([
    supabase
      .from("user_storage")
      .select("used_bytes, quota_bytes")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("app_settings")
      .select("default_quota_bytes")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  return {
    usedBytes: usageResult.data?.used_bytes ?? 0,
    quotaBytes:
      usageResult.data?.quota_bytes ??
      settingsResult.data?.default_quota_bytes ??
      FALLBACK_DEFAULT_QUOTA_BYTES,
  };
}

// Global, owner-controlled settings (single row with id = 1).
export async function getAppSettings(
  supabase: SupabaseClient,
): Promise<AppSettings> {
  const { data } = await supabase
    .from("app_settings")
    .select(
      "default_quota_bytes, trash_retention_days, auto_delete_enabled, max_file_size_bytes, admin_ids",
    )
    .eq("id", 1)
    .maybeSingle();

  return {
    defaultQuotaBytes:
      data?.default_quota_bytes ?? FALLBACK_DEFAULT_QUOTA_BYTES,
    trashRetentionDays: data?.trash_retention_days ?? 30,
    autoDeleteEnabled: data?.auto_delete_enabled ?? true,
    maxFileSizeBytes: data?.max_file_size_bytes ?? null,
    adminIds: data?.admin_ids ?? [],
  };
}
