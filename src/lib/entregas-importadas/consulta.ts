import type { SupabaseClient } from "@supabase/supabase-js";
import type { EncomendaInput } from "@/lib/encomendas/planilha";
import type { Database, TipoEvento } from "@/lib/types/database.types";

type Supabase = SupabaseClient<Database>;

export type EntregaImportada = Database["public"]["Tables"]["entregas_importadas"]["Row"];

export type EntregaImportadaInput = EncomendaInput & {
  nr_entrega: string;
  motorista_login: string | null;
};

export type FiltrosImportacao = {
  texto: string;
  remessa: string;
  destinatario: string;
  motorista: string;
  dataInicio: string;
  dataFim: string;
  operacao: string;
};

export const FILTROS_IMPORTACAO_VAZIOS: FiltrosImportacao = {
  texto: "",
  remessa: "",
  destinatario: "",
  motorista: "",
  dataInicio: "",
  dataFim: "",
  operacao: "",
};

const PARAMS: Record<keyof FiltrosImportacao, string> = {
  texto: "texto",
  remessa: "remessa",
  destinatario: "destinatario",
  motorista: "motorista",
  dataInicio: "inicio",
  dataFim: "fim",
  operacao: "operacao",
};

const CAMPOS = Object.keys(PARAMS) as (keyof FiltrosImportacao)[];

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function lerFiltrosImportacao(
  params: Record<string, string | string[] | undefined>
): FiltrosImportacao {
  const filtros = { ...FILTROS_IMPORTACAO_VAZIOS };
  for (const campo of CAMPOS) {
    const valor = params[PARAMS[campo]];
    filtros[campo] = (Array.isArray(valor) ? valor[0] : valor) ?? "";
  }
  if (!DATA_ISO.test(filtros.dataInicio)) filtros.dataInicio = "";
  if (!DATA_ISO.test(filtros.dataFim)) filtros.dataFim = "";
  if (!UUID.test(filtros.operacao)) filtros.operacao = "";
  return filtros;
}

export function filtrosImportacaoParaParams(filtros: FiltrosImportacao) {
  const params = new URLSearchParams();
  for (const campo of CAMPOS) {
    const valor = filtros[campo].trim();
    if (valor) params.set(PARAMS[campo], valor);
  }
  return params;
}

// Equivalente a normalizar_busca() no banco (migration 038).
export function normalizarBusca(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function palavras(texto: string) {
  return normalizarBusca(texto).split(/\s+/).filter(Boolean);
}

function padraoLike(termo: string) {
  return `%${termo.replace(/[\\%_]/g, "\\$&")}%`;
}

// Vários códigos colados juntos (todos com dígitos) = busca exata em lote.
function lerLoteCodigos(texto: string): string[] | null {
  const termos = texto.split(/[\s,;]+/).filter(Boolean);
  return termos.length > 1 && termos.every((t) => /\d/.test(t)) ? termos : null;
}

// Texto do campo único da Pesquisa de bipagens → filtros desta consulta.
export function filtrosImportacaoDoTexto(texto: string): FiltrosImportacao {
  return {
    ...FILTROS_IMPORTACAO_VAZIOS,
    [lerLoteCodigos(texto) ? "remessa" : "texto"]: texto.trim(),
  };
}

// Motorista cadastrado → condição sobre os nomes da planilha: todas as palavras
// do nome aparecem ("CLEITON MORAIS" no login), ou o apelido da planilha é uma
// delas ("FONSECA" para "Lucienio Rodrigues Fonseca"). busca_motorista começa
// pelo apelido, seguido de espaço.
function condicaoMotorista(nome: string): string | null {
  const termos = (normalizarBusca(nome).match(/[a-z0-9]+/g) ?? []).filter((t) => t.length > 2);
  if (!termos.length) return null;
  const todas = termos.map((t) => `busca_motorista.like."%${t}%"`).join(",");
  const apelido = termos.map((t) => `busca_motorista.like."${t} %"`).join(",");
  return `and(${todas}),${apelido}`;
}

export function consultarEntregasImportadas(
  supabase: Supabase,
  filtros: FiltrosImportacao,
  opcoes: {
    apenasContagem?: boolean;
    transportadoraIds?: string[];
    // Nomes de motoristas cadastrados (filtro Motorista da Pesquisa)
    nomesMotoristas?: string[];
  } = {}
) {
  let query = supabase
    .from("entregas_importadas")
    .select("*", { count: "exact", head: opcoes.apenasContagem ?? false });

  const lote = lerLoteCodigos(filtros.remessa);
  if (lote) {
    const valores = [...new Set(lote.flatMap((t) => [t, t.toUpperCase()]))]
      .map((t) => `"${t.replace(/["\\]/g, "\\$&")}"`)
      .join(",");
    query = query.or(
      ["nr_entrega", "nota_fiscal", "pedido", "romaneio"].map((c) => `${c}.in.(${valores})`).join(",")
    );
  } else {
    for (const p of palavras(filtros.remessa)) query = query.like("busca_remessa", padraoLike(p));
  }

  // Cada palavra precisa aparecer, em qualquer ordem: "maria silva" acha
  // "MARIA APARECIDA DA SILVA".
  for (const p of palavras(filtros.texto)) query = query.like("busca", padraoLike(p));
  for (const p of palavras(filtros.destinatario)) {
    query = query.like("busca_destinatario", padraoLike(p));
  }
  for (const p of palavras(filtros.motorista)) query = query.like("busca_motorista", padraoLike(p));

  if (filtros.dataInicio) query = query.gte("data_romaneio", filtros.dataInicio);
  if (filtros.dataFim) query = query.lte("data_romaneio", filtros.dataFim);
  if (filtros.operacao) query = query.eq("operacao_id", filtros.operacao);

  if (opcoes.transportadoraIds?.length) {
    query = query.in("transportadora_id", opcoes.transportadoraIds);
  }
  if (opcoes.nomesMotoristas?.length) {
    const condicoes = opcoes.nomesMotoristas.map(condicaoMotorista).filter(Boolean);
    if (condicoes.length) query = query.or(condicoes.join(","));
  }

  if (opcoes.apenasContagem) return query;
  return query
    .order("data_romaneio", { ascending: false, nullsFirst: false })
    .order("id");
}

// Quantidade de entregas por operação de importação (as demais são ignoradas).
export async function contarEntregasImportadas(
  supabase: Supabase,
  operacoes: { id: string; tipo_evento: TipoEvento }[]
) {
  const ids = operacoes.filter((o) => o.tipo_evento === "ENTREGA_IMPORTACAO").map((o) => o.id);
  if (!ids.length) return new Map<string, number>();
  const { data } = await supabase.rpc("contar_entregas_importadas", { p_operacao_ids: ids });
  return new Map((data ?? []).map((l) => [l.operacao_id, Number(l.total)]));
}
