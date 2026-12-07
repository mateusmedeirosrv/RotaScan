"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { FileDown } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { gerarPdfEntregas, type LinhaPdfEntrega } from "@/lib/pdf/entregas";
import {
  buscarEncomendasPorCodigos,
  formatarVolume,
} from "@/lib/encomendas/consulta";

const PAGINA = 1000; // limite de linhas por request do PostgREST

type BipagemPdf = { codigo: string };

function formatarDataHora(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// PDF paisagem com as bipagens de Entrega da operação + dados da encomenda
// (Nr. Entrega, NF, Pedido, Placa, Destinatário, Remetente, Volume, Endereço,
// Bairro, CEP, Ponto de Referência), ordenadas por Bairro › Endereço.
export function ExportarEntregasPdfButton({
  operacaoId,
  transportadoraId,
  transportadoraNome,
  dataOperacao,
  rotaAtiva,
}: {
  operacaoId: string;
  transportadoraId: string;
  transportadoraNome: string;
  dataOperacao: string;
  rotaAtiva?: { id: string; nome: string } | null;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [gerando, setGerando] = useState<"rota" | "todas" | null>(null);

  async function exportar(escopo: "rota" | "todas") {
    setGerando(escopo);
    try {
      const bipagens: BipagemPdf[] = [];
      for (let inicio = 0; ; inicio += PAGINA) {
        let query = supabase
          .from("bipagens")
          .select("codigo")
          .eq("operacao_id", operacaoId)
          .order("bipado_em", { ascending: true })
          .range(inicio, inicio + PAGINA - 1);
        if (escopo === "rota" && rotaAtiva) query = query.eq("rota_id", rotaAtiva.id);
        const { data, error } = await query;
        if (error) throw error;
        bipagens.push(...(data ?? []));
        if (!data || data.length < PAGINA) break;
      }

      const encomendas = await buscarEncomendasPorCodigos(
        supabase,
        transportadoraId,
        bipagens.map((b) => b.codigo)
      );

      const comparar = (x: string, y: string) =>
        x.localeCompare(y, "pt-BR", { sensitivity: "base", numeric: true });

      const linhas: LinhaPdfEntrega[] = bipagens
        .map((b) => {
          const e = encomendas[b.codigo];
          return {
            linha: {
              nrEntrega: e?.nr_entrega ?? "",
              notaFiscal: e?.nota_fiscal ?? "",
              pedido: e?.pedido ?? "",
              codigo: b.codigo,
              placa: e?.placa ?? "",
              nomePessoa: e?.nome_pessoa ?? "",
              remetente: e?.remetente ?? "",
              volume: formatarVolume(e),
              endereco: e?.endereco ?? "",
              bairro: e?.bairro ?? "",
              cep: e?.cep ?? "",
              pontoReferencia: e?.ponto_referencia ?? "",
            },
            volNr: e?.vol_nr ?? 0,
          };
        })
        // Ordem de entrega: Bairro › Endereço › Destinatário › Volume
        .sort(
          (a, b) =>
            comparar(a.linha.bairro, b.linha.bairro) ||
            comparar(a.linha.endereco, b.linha.endereco) ||
            comparar(a.linha.nomePessoa, b.linha.nomePessoa) ||
            a.volNr - b.volNr
        )
        .map((x) => x.linha);

      const semDados = linhas.filter((l) => !l.nrEntrega).length;
      const escopoTexto = escopo === "rota" && rotaAtiva ? `Rota ${rotaAtiva.nome}` : "Todas as rotas";
      const pdf = await gerarPdfEntregas({
        titulo: `Entregas · ${transportadoraNome} · ${dataOperacao.split("-").reverse().join("/")}`,
        subtitulo: `${escopoTexto} · ${linhas.length} bipagem(ns)${
          semDados ? ` · ${semDados} sem encomenda localizada` : ""
        } · gerado em ${formatarDataHora(new Date().toISOString())}`,
        linhas,
      });

      const blob = new Blob([pdf as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `entregas-${dataOperacao}${
        escopo === "rota" && rotaAtiva ? `-${rotaAtiva.nome.replace(/[^\w-]+/g, "_")}` : ""
      }.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Não foi possível gerar o PDF das entregas.");
    } finally {
      setGerando(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {rotaAtiva && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={gerando !== null}
          onClick={() => exportar("rota")}
        >
          <FileDown className="size-4" />
          {gerando === "rota" ? "Gerando..." : `PDF rota ${rotaAtiva.nome}`}
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={gerando !== null}
        onClick={() => exportar("todas")}
      >
        <FileDown className="size-4" />
        {gerando === "todas" ? "Gerando..." : "PDF todas as rotas"}
      </Button>
    </div>
  );
}
