import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import { getAppSettings, getStorageSummary } from "@/lib/storage";

export default async function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [storage, settings] = await Promise.all([
    getStorageSummary(supabase, user.id),
    getAppSettings(supabase),
  ]);

  return (
    <AppShell storage={storage} isAdmin={settings.adminIds.includes(user.id)}>
      {children}
    </AppShell>
  );
}
