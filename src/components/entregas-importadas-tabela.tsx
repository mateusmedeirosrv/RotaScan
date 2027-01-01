import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatarDataBr, formatarPrazo, formatarVolume } from "@/lib/encomendas/consulta";
import type { EntregaImportada } from "@/lib/entregas-importadas/consulta";

export function EntregasImportadasTabela({
  entregas,
  vazio,
  linkOperacao = false,
}: {
  entregas: EntregaImportada[];
  vazio: string;
  linkOperacao?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <Table stack>
        <TableHeader>
          <TableRow>
            <TableHead>Remessa</TableHead>
            <TableHead>Destinatário</TableHead>
            <TableHead>Motorista</TableHead>
            <TableHead>Motorista (login)</TableHead>
            <TableHead>Data</TableHead>
            <TableHead>Romaneio</TableHead>
            <TableHead>Placa</TableHead>
            <TableHead>Endereço</TableHead>
            <TableHead>Bairro</TableHead>
            <TableHead>Remetente</TableHead>
            <TableHead>Nota Fiscal</TableHead>
            <TableHead>Pedido</TableHead>
            <TableHead>Prazo</TableHead>
            <TableHead>Vol.</TableHead>
            <TableHead>Arquivo</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entregas.length ? (
            entregas.map((e) => (
              <TableRow key={e.id}>
                <TableCell data-titulo className="font-mono">{e.nr_entrega}</TableCell>
                <TableCell data-label="Destinatário" className="max-w-64 truncate" title={e.nome_pessoa ?? undefined}>
                  {e.nome_pessoa ?? ""}
                </TableCell>
                <TableCell data-label="Motorista">{e.motorista ?? ""}</TableCell>
                <TableCell data-label="Motorista (login)" className="max-w-56 truncate" title={e.motorista_login ?? undefined}>
                  {e.motorista_login ?? ""}
                </TableCell>
                <TableCell data-label="Data" className="whitespace-nowrap">{formatarDataBr(e.data_romaneio)}</TableCell>
                <TableCell data-label="Romaneio">{e.romaneio ?? ""}</TableCell>
                <TableCell data-label="Placa">{e.placa ?? ""}</TableCell>
                <TableCell data-label="Endereço" className="max-w-64 truncate" title={e.endereco ?? undefined}>
                  {e.endereco ?? ""}
                </TableCell>
                <TableCell data-label="Bairro">{e.bairro ?? ""}</TableCell>
                <TableCell data-label="Remetente" className="max-w-48 truncate" title={e.remetente ?? undefined}>
                  {e.remetente ?? ""}
                </TableCell>
                <TableCell data-label="Nota Fiscal">{e.nota_fiscal ?? ""}</TableCell>
                <TableCell data-label="Pedido">{e.pedido ?? ""}</TableCell>
                <TableCell data-label="Prazo" className="whitespace-nowrap">{formatarPrazo(e)}</TableCell>
                <TableCell data-label="Vol.">{formatarVolume(e)}</TableCell>
                <TableCell data-label="Arquivo" className="whitespace-nowrap">
                  {linkOperacao ? (
                    <Link href={`/operacoes/${e.operacao_id}`} className="hover:underline">
                      {e.nome_arquivo}
                    </Link>
                  ) : (
                    e.nome_arquivo
                  )}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={15} className="text-center text-muted-foreground">
                {vazio}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
