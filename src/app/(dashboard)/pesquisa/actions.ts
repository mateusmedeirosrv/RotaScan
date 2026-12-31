"use server";

import { requireAuth } from "@/lib/auth/guards";
import {
  TIPO_EVENTO_LABEL,
  carregarCadastros,
  carregarEncomendas,
  carregarOperacoes,
  consultarBipagens,
  consultarImportacao,
  tiposSelecionados,
  type FiltrosPesquisa,
} from "./consulta";
import { linhaExcelImportada } from "@/lib/entregas-importadas/exportacao";
import { formatarDataBr, formatarPrazo, formatarVolume } from "@/lib/encomendas/consulta";

const LIMITE_EXPORT = 20000;
const LOTE = 1000;

const EXPORT_FALHOU = {
  error: "Não foi possível exportar a pesquisa.",
  linhas: [],
  importadas: [],
  truncado: false,
};

export async function exportarPesquisa(filtros: FiltrosPesquisa) {
  const { supabase } = await requireAuth();

  const tipos = tiposSelecionados(filtros);
  const cadastros = await carregarCadastros(supabase);

  const bipagens = [];
  for (let inicio = 0; tipos.bipagens && inicio < LIMITE_EXPORT; inicio += LOTE) {
    const { data, error } = await consultarBipagens(supabase, filtros).range(
      inicio,
      inicio + LOTE - 1
    );
    if (error) return EXPORT_FALHOU;
    bipagens.push(...(data ?? []));
    if ((data ?? []).length < LOTE) break;
  }

  const entregas = [];
  for (let inicio = 0; tipos.importacao && inicio < LIMITE_EXPORT; inicio += LOTE) {
    const { data, error } = await consultarImportacao(supabase, filtros, cadastros.motoristas).range(
      inicio,
      inicio + LOTE - 1
    );
    // PGRST103: página além do fim (total múltiplo exato do lote)
    if (error && error.code !== "PGRST103") return EXPORT_FALHOU;
    entregas.push(...(data ?? []));
    if ((data ?? []).length < LOTE) break;
  }

  const nome = (lista: { id: string; nome: string }[]) => new Map(lista.map((i) => [i.id, i.nome]));
  const transportadoras = nome(cadastros.transportadoras);
  const motoristas = nome(cadastros.motoristas);
  const rotas = nome(cadastros.rotas);
  const colaboradores = nome(cadastros.colaboradores);
  const [operacoes, encomendas] = await Promise.all([
    carregarOperacoes(supabase, bipagens.map((b) => b.operacao_id)),
    carregarEncomendas(supabase, bipagens),
  ]);

  const linhas = bipagens.map((b) => {
    const operacao = operacoes.get(b.operacao_id);
    const encomenda = encomendas.get(`${b.transportadora_id}|${b.codigo}`);
    return {
      Romaneio: encomenda?.romaneio ?? "",
      "Data Romaneio": formatarDataBr(encomenda?.data_romaneio),
      "Data/Hora": new Date(b.bipado_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }),
      Código: b.codigo,
      Tipo: TIPO_EVENTO_LABEL[b.tipo_evento] ?? b.tipo_evento,
      Transportadora: transportadoras.get(b.transportadora_id) ?? "—",
      Rota: rotas.get(b.rota_id) ?? "—",
      Motorista: b.motorista_id ? motoristas.get(b.motorista_id) ?? "—" : "—",
      Colaborador: colaboradores.get(b.colaborador_id) ?? "—",
      "Nr. Entrega": encomenda?.nr_entrega ?? "",
      Placa: encomenda?.placa ?? "",
      "Nota Fiscal": encomenda?.nota_fiscal ?? "",
      Destinatário: encomenda?.nome_pessoa ?? "",
      Endereço: encomenda?.endereco ?? "",
      Bairro: encomenda?.bairro ?? "",
      Prazo: formatarPrazo(encomenda),
      Volume: formatarVolume(encomenda),
      "Data da operação": operacao?.data ?? "—",
      "Status da operação": operacao?.status === "FINALIZADA" ? "Finalizada" : "Em andamento",
      Motivo: b.motivo ?? "",
      Duplicado: b.duplicado ? "Sim" : "Não",
      Override: b.override_aplicado ? "Sim" : "Não",
    };
  });

  const importadas = entregas.map((e) =>
    linhaExcelImportada(e, transportadoras.get(e.transportadora_id))
  );

  return {
    error: null,
    linhas,
    importadas,
    truncado: bipagens.length >= LIMITE_EXPORT || entregas.length >= LIMITE_EXPORT,
  };
}
