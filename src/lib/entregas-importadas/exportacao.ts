import { formatarDataBr, formatarPrazo, formatarVolume } from "@/lib/encomendas/consulta";
import type { EntregaImportada } from "./consulta";

export const ABA_EXCEL_IMPORTACAO = "Entregas de Importação";

// Linha do Excel (export da Pesquisa e do Dashboard)
export function linhaExcelImportada(e: EntregaImportada, transportadora: string | undefined) {
  return {
    Remessa: e.nr_entrega,
    Destinatário: e.nome_pessoa ?? "",
    Motorista: e.motorista ?? "",
    "Motorista (login)": e.motorista_login ?? "",
    "Data Romaneio": formatarDataBr(e.data_romaneio),
    Romaneio: e.romaneio ?? "",
    Placa: e.placa ?? "",
    Transportadora: transportadora ?? "—",
    Endereço: e.endereco ?? "",
    Bairro: e.bairro ?? "",
    Remetente: e.remetente ?? "",
    "Nota Fiscal": e.nota_fiscal ?? "",
    Pedido: e.pedido ?? "",
    Prazo: formatarPrazo(e),
    Volume: formatarVolume(e),
    Arquivo: e.nome_arquivo,
  };
}
