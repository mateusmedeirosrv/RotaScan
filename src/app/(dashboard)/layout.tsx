import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { DashboardNav } from "@/components/dashboard-nav";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/components/query-provider";
import { OfflineSyncProvider } from "@/components/offline-sync-provider";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: colaborador } = await supabase
    .from("colaboradores")
    .select("papel, nome")
    .eq("user_id", user.id)
    .single();

  return (
    <QueryProvider>
      <OfflineSyncProvider>
        <DashboardNav
          papel={colaborador?.papel ?? null}
          nome={colaborador?.nome ?? null}
        />
        <div className="w-full min-w-0 flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pl-60">
          {children}
        </div>
        <Toaster />
      </OfflineSyncProvider>
    </QueryProvider>
  );
}
