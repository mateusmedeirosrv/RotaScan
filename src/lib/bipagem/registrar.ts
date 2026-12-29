import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database.types";
import { dbOffline, type BipagemPendentePayload } from "./db-offline";

type Supabase = SupabaseClient<Database>;
type BipagemRow = Database["public"]["Tables"]["bipagens"]["Row"];

export type ResultadoBipagem =
  | { status: "confirmado"; bipagem: BipagemRow }
  | { status: "duplicado"; mensagem?: string }
  | { status: "erro"; mensagem: string }
  | { status: "pendente" };

// Bloqueio do índice bipagens_entrega_encomenda_ativa_key (migration 030):
// outro código da MESMA encomenda (Nr. Entrega + NF + Volume) já foi entregue.
export const MENSAGEM_ENCOMENDA_JA_ENTREGUE =
  "Encomenda já bipada na Entrega por outro código (mesmo Nr. Entrega, Nota Fiscal e Volume).";

export function isEncomendaJaEntregue(error: { message?: string; details?: string }) {
  return `${error.message ?? ""} ${error.details ?? ""}`.includes("bipagens_entrega_encomenda_ativa_key");
}

export function isUniqueViolation(error: { code?: string; message?: string }) {
  return error.code === "23505" || error.message?.includes("duplicate key") === true;
}

// postgrest-js retorna code: "" (string vazia) quando o fetch falha por
// problema de rede — diferente de um erro real do Postgres, que sempre
// vem com um code (ex. 23505). Ausência de code == "estava offline".
export function isFalhaDeRede(error: { code?: string }) {
  return !error.code;
}

export type BloqueioConfig = "BLOQUEAR" | "PERMITIR_COM_ALERTA" | "PERMITIR";

export async function buscarBloqueioConfig(supabase: Supabase): Promise<BloqueioConfig> {
  const { data } = await supabase
    .from("configuracoes")
    .select("valor")
    .eq("chave", "bipagem_entrega_sem_recebimento")
    .maybeSingle();

  return (data?.valor as BloqueioConfig | undefined) ?? "PERMITIR";
}

async function enfileirar(payload: BipagemPendentePayload): Promise<void> {
  await dbOffline.fila.add({
    payload,
    status: "pendente",
    criadoEm: new Date().toISOString(),
  });
}

export async function registrarBipagem(
  supabase: Supabase,
  input: Omit<BipagemPendentePayload, "bipado_em"> & { bipado_em?: string }
): Promise<ResultadoBipagem> {
  const payload: BipagemPendentePayload = {
    ...input,
    bipado_em: input.bipado_em ?? new Date().toISOString(),
  };

  if (!navigator.onLine) {
    await enfileirar(payload);
    return { status: "pendente" };
  }

  const { data, error } = await supabase
    .from("bipagens")
    .insert({ ...payload, sincronizado_em: new Date().toISOString() })
    .select()
    .single();

  if (error) {
    if (isFalhaDeRede(error)) {
      await enfileirar(payload);
      return { status: "pendente" };
    }
    if (isUniqueViolation(error)) {
      return isEncomendaJaEntregue(error)
        ? { status: "duplicado", mensagem: MENSAGEM_ENCOMENDA_JA_ENTREGUE }
        : { status: "duplicado" };
    }
    return { status: "erro", mensagem: error.message };
  }

  return { status: "confirmado", bipagem: data };
}

export async function buscarUltimasBipagens(
  supabase: Supabase,
  operacaoId: string,
  rotaId: string,
  limite = 10
): Promise<BipagemRow[]> {
  const { data, error } = await supabase
    .from("bipagens")
    .select("*")
    .eq("operacao_id", operacaoId)
    .eq("rota_id", rotaId)
    .order("bipado_em", { ascending: false })
    .limit(limite);

  if (error) throw error;
  return data ?? [];
}

export async function buscarContagemPorRota(
  supabase: Supabase,
  operacaoId: string
): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from("bipagens")
    .select("rota_id")
    .eq("operacao_id", operacaoId);

  if (error) throw error;

  const contagens: Record<string, number> = {};
  for (const linha of data ?? []) {
    contagens[linha.rota_id] = (contagens[linha.rota_id] ?? 0) + 1;
  }
  return contagens;
}

// Bipagens de uma rota + motorista da operação (a operação já fixa transportadora e data),
// paginadas. motoristaId null = bipagens sem motorista (Recebimento/Conferência).
// termo filtra pelo código.
export async function buscarBipagensParaExclusao(
  supabase: Supabase,
  filtro: {
    operacaoId: string;
    rotaId: string;
    motoristaId: string | null;
    termo: string;
    pagina: number;
    porPagina: number;
  }
): Promise<{ itens: BipagemRow[]; total: number }> {
  const inicio = filtro.pagina * filtro.porPagina;
  let query = supabase
    .from("bipagens")
    .select("*", { count: "exact" })
    .eq("operacao_id", filtro.operacaoId)
    .eq("rota_id", filtro.rotaId)
    .order("bipado_em", { ascending: false })
    .range(inicio, inicio + filtro.porPagina - 1);

  query = filtro.motoristaId
    ? query.eq("motorista_id", filtro.motoristaId)
    : query.is("motorista_id", null);

  const limpo = filtro.termo.trim();
  if (limpo) query = query.ilike("codigo", `%${limpo.replace(/[%_\\]/g, "\\$&")}%`);

  const { data, error, count } = await query;
  if (error) throw error;
  return { itens: data ?? [], total: count ?? 0 };
}

export async function desfazerBipagem(supabase: Supabase, bipagemId: string): Promise<void> {
  const { error } = await supabase.rpc("desfazer_bipagem", { p_bipagem_id: bipagemId });
  if (error) throw error;
}

export async function existeRecebimentoPrevio(
  supabase: Supabase,
  transportadoraId: string,
  codigo: string
): Promise<boolean> {
  const { count, error } = await supabase
    .from("bipagens")
    .select("id", { count: "exact", head: true })
    .eq("transportadora_id", transportadoraId)
    .eq("codigo", codigo)
    .eq("tipo_evento", "RECEBIMENTO");

  if (error) throw error;
  return (count ?? 0) > 0;
}

export const MENSAGEM_SEM_CONFERENCIA =
  "Código não listado na Conferência. Use \"Adicionar Sem Conferência\" para lançar manualmente.";

// Entrega só libera para o motorista códigos bipados na Conferência
// (exceto no modo "Adicionar Sem Conferência", flag duplicado = true).
export async function existeConferencia(
  supabase: Supabase,
  transportadoraId: string,
  codigo: string
): Promise<boolean> {
  const { count, error } = await supabase
    .from("bipagens")
    .select("id", { count: "exact", head: true })
    .eq("transportadora_id", transportadoraId)
    .eq("codigo", codigo)
    .eq("tipo_evento", "CONFERENCIA");

  if (error) throw error;
  return (count ?? 0) > 0;
}

export async function tentarOverride(
  supabase: Supabase,
  params: { senhaTentativa: string; codigo: string; operacaoId: string; rotaId: string }
): Promise<boolean> {
  const { data, error } = await supabase.rpc("tentar_override", {
    senha_tentativa: params.senhaTentativa,
    p_codigo: params.codigo,
    p_operacao_id: params.operacaoId,
    p_rota_id: params.rotaId,
  });

  if (error) throw error;
  return data === true;
}
