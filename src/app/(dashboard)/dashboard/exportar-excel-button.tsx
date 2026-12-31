"use client";

import { useState } from "react";
import { utils, writeFile } from "xlsx";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import type { TipoEvento } from "@/lib/types/database.types";
import { formatarDataBr } from "@/lib/encomendas/consulta";
import type { EntregaImportada } from "@/lib/entregas-importadas/consulta";
import { ABA_EXCEL_IMPORTACAO, linhaExcelImportada } from "@/lib/entregas-importadas/exportacao";

const LIMITE_EXPORT = 20000;
const LOTE = 1000;

export function ExportarExcelButton({
  dataInicio,
  dataFim,
  galpaoIds,
  transportadoraIds,
  tiposEvento,
  operacaoIds,
  rotaIds,
  colaboradorIds,
  motoristaIds,
}: {
  dataInicio: string;
  dataFim: string;
  galpaoIds: string[];
  transportadoraIds: string[];
  tiposEvento: TipoEvento[];
  operacaoIds: string[];
  rotaIds: string[];
  colaboradorIds: string[];
  motoristaIds: string[];
}) {
  const [exportando, setExportando] = useState(false);

  async function exportar() {
    setExportando(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("dashboard_bipagens_export", {
        p_data_inicio:        dataInicio,
        p_data_fim:           dataFim,
        p_galpao_ids:         galpaoIds.length > 0 ? galpaoIds : null,
        p_transportadora_ids: transportadoraIds.length > 0 ? transportadoraIds : null,
        p_tipos_evento:       tiposEvento.length > 0 ? tiposEvento : null,
        p_operacao_ids:       operacaoIds.length > 0 ? operacaoIds : null,
        p_rota_ids:           rotaIds.length > 0 ? rotaIds : null,
        p_colaborador_ids:    colaboradorIds.length > 0 ? colaboradorIds : null,
        p_motorista_ids:      motoristaIds.length > 0 ? motoristaIds : null,
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      const importadas: EntregaImportada[] = [];
      const comImportacao = tiposEvento.length === 0 || tiposEvento.includes("ENTREGA_IMPORTACAO");
      for (let inicio = 0; comImportacao && inicio < LIMITE_EXPORT; inicio += LOTE) {
        const { data: lote, error: erroLote } = await supabase
          .rpc("entregas_importadas_filtradas", {
            p_data_inicio:        dataInicio,
            p_data_fim:           dataFim,
            p_galpao_ids:         galpaoIds.length > 0 ? galpaoIds : null,
            p_transportadora_ids: transportadoraIds.length > 0 ? transportadoraIds : null,
            p_operacao_ids:       operacaoIds.length > 0 ? operacaoIds : null,
            p_colaborador_ids:    colaboradorIds.length > 0 ? colaboradorIds : null,
            p_motorista_ids:      motoristaIds.length > 0 ? motoristaIds : null,
          })
          .select("*")
          .order("data_romaneio", { ascending: false, nullsFirst: false })
          .order("id")
          .range(inicio, inicio + LOTE - 1);
        if (erroLote) {
          toast.error("Não foi possível exportar as entregas de importação.");
          return;
        }
        importadas.push(...lote);
        if (lote.length < LOTE) break;
      }

      if (!data.linhas.length && !importadas.length) {
        toast.error("Nenhum resultado encontrado para os filtros atuais.");
        return;
      }

      if (data.truncado || importadas.length >= LIMITE_EXPORT) {
        toast.warning("Export limitado a 20.000 linhas — estreite o período ou os filtros para ver tudo.");
      }

      const linhas = data.linhas.map((l) => ({
        Romaneio: l.romaneio ?? "",
        "Data Romaneio": formatarDataBr(l.data_romaneio),
        "Tipo Encomenda": l.tipo_encomenda,
        "Tipo Evento": l.tipo_evento,
        Operação: l.operacao,
        Rota: l.rota,
        Colaborador: l.colaborador,
        "Data/Hora da bipagem": new Date(l.data_hora).toLocaleString("pt-BR"),
        Motorista: l.motorista ?? "—",
        Código: l.codigo,
        "Nr. Entrega": l.nr_entrega ?? "",
        Placa: l.placa ?? "",
        Status: l.status,
        Motivo: l.motivo ?? "—",
        Duplicado: l.duplicado ? "Sim" : "Não",
      }));

      const livro = utils.book_new();
      if (linhas.length) utils.book_append_sheet(livro, utils.json_to_sheet(linhas), "Bipagens");
      if (importadas.length) {
        const { data: transportadoras } = await supabase.from("transportadoras").select("id, nome");
        const nomes = new Map((transportadoras ?? []).map((t) => [t.id, t.nome]));
        utils.book_append_sheet(
          livro,
          utils.json_to_sheet(
            importadas.map((e) => linhaExcelImportada(e, nomes.get(e.transportadora_id)))
          ),
          ABA_EXCEL_IMPORTACAO
        );
      }
      writeFile(livro, `rotascan-bipagens-${dataInicio}-a-${dataFim}.xlsx`);
    } finally {
      setExportando(false);
    }
  }

  return (
    <Button type="button" variant="outline" disabled={exportando} onClick={exportar}>
      {exportando ? "Exportando..." : "Exportar Excel"}
    </Button>
  );
}
