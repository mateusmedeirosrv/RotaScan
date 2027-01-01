import { PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { PainelPendencias } from "./painel-pendencias";

// Data de hoje no fuso de Jataí/GO (YYYY-MM-DD)
function hojeSaoPaulo() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const hoje = hojeSaoPaulo();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: colaborador }, { data: pendencias, error }] = await Promise.all([
    user
      ? supabase.from("colaboradores").select("nome").eq("user_id", user.id).single()
      : Promise.resolve({ data: null }),
    supabase.rpc("painel_entregas_pendentes", { p_hoje: hoje }),
  ]);

  const primeiroNome = (colaborador?.nome ?? user?.email ?? "").split(" ")[0];

  return (
    <main className="space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader title={primeiroNome ? `Olá, ${primeiroNome}` : "Início"} />

      <div>
        <h2 className="text-lg font-semibold">Entregas pendentes</h2>
        <p className="mb-4 text-sm text-muted-foreground">Encomendas conferidas, separadas por dia de prazo</p>
        {error ? (
          <p className="text-sm text-red-600">Não foi possível carregar as entregas pendentes.</p>
        ) : (
          <PainelPendencias linhas={pendencias ?? []} hoje={hoje} diaSelecionado={params.dia} />
        )}
      </div>
    </main>
  );
}
