import { PageHeader } from "@/components/page-header";
import { requireAdmin } from "@/lib/auth/guards";
import { AuditoriaTable } from "./auditoria-table";

export default async function AuditoriaPage() {
  const supabase = await requireAdmin();

  const [{ data: linhas }, { data: colaboradores }] = await Promise.all([
    supabase
      .from("auditoria")
      .select("*")
      .order("criado_em", { ascending: false })
      .limit(200),
    supabase.from("colaboradores").select("user_id, nome"),
  ]);

  const nomesPorUsuarioId = new Map(
    (colaboradores ?? []).map((c) => [c.user_id, c.nome])
  );

  return (
    <main className="space-y-4 p-4 sm:p-6 lg:p-8">
      <PageHeader title="Auditoria" description="Últimos 200 registros" />
      <AuditoriaTable linhas={linhas ?? []} nomesPorUsuarioId={nomesPorUsuarioId} />
    </main>
  );
}
