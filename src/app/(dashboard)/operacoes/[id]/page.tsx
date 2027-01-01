import { formatarDataBr } from "@/lib/encomendas/consulta";
import { StatusBadge } from "@/components/status-badge";
import { PageHeader } from "@/components/page-header";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth/guards";
import { ManifestoUpload } from "./manifesto-upload";
import { FinalizarOperacaoButton } from "./finalizar-button";
import { InativarOperacaoButton } from "./inativar-button";
import { ExcluirOperacaoButton } from "./excluir-button";
import { BipagemConsole } from "./bipagem-console";
import { ConflitosSection } from "./conflitos-section";
import { ConferenciaConsole } from "./conferencia-console";
import { EntregasImportacaoSection } from "./entregas-importacao-section";
import { ExportarEntregasPdfButton } from "./exportar-entregas-pdf";

const TIPO_EVENTO_LABEL: Record<string, string> = {
  RECEBIMENTO: "Recebimento",
  ENTREGA: "Entrega",
  DEVOLUCAO_ORIGEM: "Devolução à Origem",
  RETORNO: "Retorno",
  CONFERENCIA: "Conferência",
  ENTREGA_IMPORTACAO: "Entregas de Importação",
};

export default async function OperacaoDetalhePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, colaborador } = await requireAuth();

  const { data: operacao } = await supabase
    .from("operacoes")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!operacao) redirect("/operacoes");

  const { data: transportadora } = await supabase
    .from("transportadoras")
    .select("*")
    .eq("id", operacao.transportadora_id)
    .maybeSingle();

  const { data: manifesto } = await supabase
    .from("manifestos")
    .select("*")
    .eq("operacao_id", id)
    .maybeSingle();

  const ehRecebimento = operacao.tipo_evento === "RECEBIMENTO";
  // Conferência também não tem rota/motorista: usa a rota padrão "Recebimento"
  const ehConferencia = operacao.tipo_evento === "CONFERENCIA";
  const ehEntrega = operacao.tipo_evento === "ENTREGA";
  // Só importa planilha para consulta: sem bipagem, rota ou motorista
  const ehImportacao = operacao.tipo_evento === "ENTREGA_IMPORTACAO";
  const finalizada = operacao.status === "FINALIZADA";

  let dadosBipagem: {
    rotas: { id: string; nome: string }[];
    motoristas: { id: string; nome: string }[];
    bloqueioConfig: "BLOQUEAR" | "PERMITIR_COM_ALERTA" | "PERMITIR";
    sons: { confirmado: string; duplicado: string; erro: string };
    transportadoras: { id: string; nome: string }[];
  } | null = null;

  if (!finalizada && !ehImportacao) {
    const [
      { data: rotas },
      { data: motoristas },
      { data: config },
      { data: sonsConfig },
      { data: transportadorasLista },
    ] =
      await Promise.all([
        supabase
          .from("rotas")
          .select("id, nome")
          .eq("galpao_id", operacao.galpao_id)
          .eq("ativa", true)
          .eq("eh_recebimento", ehRecebimento || ehConferencia)
          .order("nome"),
        supabase
          .from("motoristas")
          .select("id, nome")
          .eq("galpao_id", operacao.galpao_id)
          .eq("ativo", true)
          .order("nome"),
        supabase
          .from("configuracoes")
          .select("valor")
          .eq("chave", "bipagem_entrega_sem_recebimento")
          .maybeSingle(),
        supabase
          .from("configuracoes")
          .select("chave, valor")
          .in("chave", ["som_confirmado_arquivo", "som_duplicado_arquivo", "som_erro_arquivo"]),
        ehConferencia
          ? supabase.from("transportadoras").select("id, nome").order("nome")
          : Promise.resolve({ data: [] as { id: string; nome: string }[] }),
      ]);

    const valoresSons = Object.fromEntries((sonsConfig ?? []).map((c) => [c.chave, c.valor]));

    dadosBipagem = {
      rotas: rotas ?? [],
      motoristas: motoristas ?? [],
      bloqueioConfig:
        (config?.valor as "BLOQUEAR" | "PERMITIR_COM_ALERTA" | "PERMITIR" | undefined) ??
        "PERMITIR",
      sons: {
        confirmado: valoresSons.som_confirmado_arquivo ?? "/sounds/confirmado.wav",
        duplicado: valoresSons.som_duplicado_arquivo ?? "/sounds/duplicado.wav",
        erro: valoresSons.som_erro_arquivo ?? "/sounds/erro.wav",
      },
      transportadoras: transportadorasLista ?? [],
    };
  }

  const conferencia =
    ehRecebimento && manifesto
      ? {
          encontradas: manifesto.encontradas,
          faltantes: manifesto.faltantes,
          extras: manifesto.extras,
        }
      : null;

  return (
    <main className="space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        voltar={{ href: "/operacoes", label: "Operações" }}
        title={<>{transportadora?.nome ?? "—"} · {TIPO_EVENTO_LABEL[operacao.tipo_evento]}</>}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {formatarDataBr(operacao.data)}
            <StatusBadge tom={finalizada ? "neutro" : "andamento"}>
              {finalizada ? "Finalizada" : "Em andamento"}
            </StatusBadge>
            {!operacao.ativa && <StatusBadge tom="neutro">Inativa</StatusBadge>}
          </span>
        }
        action={
          <>
          {colaborador.papel === "admin" && (
            <InativarOperacaoButton operacaoId={operacao.id} ativa={operacao.ativa} />
          )}
          {colaborador.papel === "admin" && !operacao.ativa && (
            <ExcluirOperacaoButton operacaoId={operacao.id} />
          )}
          {!finalizada && (
            <FinalizarOperacaoButton
              operacaoId={operacao.id}
              semManifesto={ehRecebimento && !manifesto}
            />
          )}
          </>
        }
      />

      {ehRecebimento && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium">Manifesto</h2>
          {manifesto ? (
            <p className="text-sm text-muted-foreground">
              {manifesto.nome_arquivo} — {manifesto.total_itens} item(ns)
              importado(s)
            </p>
          ) : finalizada ? (
            <p className="text-sm text-muted-foreground">
              Nenhum manifesto importado.
            </p>
          ) : (
            <ManifestoUpload operacaoId={operacao.id} />
          )}
        </div>
      )}

      {ehImportacao && (
        <EntregasImportacaoSection operacaoId={operacao.id} finalizada={finalizada} />
      )}

      {!finalizada && dadosBipagem && ehConferencia && (
        dadosBipagem.rotas[0] ? (
          <ConferenciaConsole
            operacaoId={operacao.id}
            colaboradorId={colaborador.id}
            transportadoraId={operacao.transportadora_id}
            rotaId={dadosBipagem.rotas[0].id}
            transportadoras={dadosBipagem.transportadoras}
            sons={dadosBipagem.sons}
          />
        ) : (
          <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
            Rota padrão &quot;Recebimento&quot; não encontrada neste galpão.
          </div>
        )
      )}

      {finalizada && ehEntrega && (
        <ExportarEntregasPdfButton
          operacaoId={operacao.id}
          transportadoraId={operacao.transportadora_id}
          transportadoraNome={transportadora?.nome ?? ""}
          dataOperacao={operacao.data}
        />
      )}

      {!finalizada && dadosBipagem && !ehConferencia && (
        <BipagemConsole
          operacaoId={operacao.id}
          colaboradorId={colaborador.id}
          transportadoraId={operacao.transportadora_id}
          regexValidacao={transportadora?.regex_validacao ?? null}
          tipoEvento={operacao.tipo_evento}
          rotas={dadosBipagem.rotas}
          motoristas={dadosBipagem.motoristas}
          bloqueioConfig={dadosBipagem.bloqueioConfig}
          sons={dadosBipagem.sons}
          transportadoraNome={transportadora?.nome ?? ""}
          dataOperacao={operacao.data}
        />
      )}

      {!ehImportacao && <ConflitosSection operacaoId={operacao.id} />}

      {conferencia && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium">Conferência</h2>
          <div className="flex gap-6 text-sm">
            <span>
              <span className="font-medium">{conferencia.encontradas}</span>{" "}
              encontradas
            </span>
            <span>
              <span className="font-medium">{conferencia.faltantes}</span>{" "}
              faltantes
            </span>
            <span>
              <span className="font-medium">{conferencia.extras}</span> extras
            </span>
          </div>
        </div>
      )}
    </main>
  );
}
