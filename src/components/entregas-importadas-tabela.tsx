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
      <Table>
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
                <TableCell className="font-mono">{e.nr_entrega}</TableCell>
                <TableCell className="max-w-64 truncate" title={e.nome_pessoa ?? undefined}>
                  {e.nome_pessoa ?? ""}
                </TableCell>
                <TableCell>{e.motorista ?? ""}</TableCell>
                <TableCell className="max-w-56 truncate" title={e.motorista_login ?? undefined}>
                  {e.motorista_login ?? ""}
                </TableCell>
                <TableCell className="whitespace-nowrap">{formatarDataBr(e.data_romaneio)}</TableCell>
                <TableCell>{e.romaneio ?? ""}</TableCell>
                <TableCell>{e.placa ?? ""}</TableCell>
                <TableCell className="max-w-64 truncate" title={e.endereco ?? undefined}>
                  {e.endereco ?? ""}
                </TableCell>
                <TableCell>{e.bairro ?? ""}</TableCell>
                <TableCell className="max-w-48 truncate" title={e.remetente ?? undefined}>
                  {e.remetente ?? ""}
                </TableCell>
                <TableCell>{e.nota_fiscal ?? ""}</TableCell>
                <TableCell>{e.pedido ?? ""}</TableCell>
                <TableCell className="whitespace-nowrap">{formatarPrazo(e)}</TableCell>
                <TableCell>{formatarVolume(e)}</TableCell>
                <TableCell className="whitespace-nowrap">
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
