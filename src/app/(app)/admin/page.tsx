import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AdminSettingsForm from "@/components/AdminSettingsForm";
import AdminUserList from "@/components/AdminUserList";
import AdminsPanel from "@/components/AdminsPanel";
import NotificationsPanel, {
  type NotificationRow,
} from "@/components/NotificationsPanel";
import { getAppSettings } from "@/lib/storage";
import type { UserStorageRow } from "@/lib/storage";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const settings = await getAppSettings(supabase);

  // Server-side gate: only user ids listed in app_settings.admin_ids may
  // open this page. Non-admins are redirected home.
  if (!settings.adminIds.includes(user.id)) {
    redirect("/");
  }

  const [{ data: users, error }, { data: recentNotifications }] =
    await Promise.all([
      supabase.rpc("list_user_storage"),
      supabase
        .from("notifications")
        .select("id, title, body, created_at")
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  if (error) {
    console.error(error);
  }

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold text-zinc-900 mb-6">Admin settings</h1>

      <AdminSettingsForm settings={settings} />

      <AdminUserList
        users={(users as UserStorageRow[] | null) ?? []}
        defaultQuotaBytes={settings.defaultQuotaBytes}
      />

      <AdminsPanel
        adminIds={settings.adminIds}
        currentUserId={user.id}
        users={(users as UserStorageRow[] | null) ?? []}
      />

      <NotificationsPanel
        recent={(recentNotifications as NotificationRow[] | null) ?? []}
      />
    </div>
  );
}
