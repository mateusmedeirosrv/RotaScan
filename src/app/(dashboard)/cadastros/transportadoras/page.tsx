import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth/guards";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/page-header";
import { TransportadoraFormDialog } from "./transportadora-form";

export default async function TransportadorasPage() {
  const supabase = await requireAdmin();

  const { data: transportadoras } = await supabase
    .from("transportadoras")
    .select("*")
    .order("nome");

  return (
    <main className="space-y-4 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Transportadoras"
        action={
          <TransportadoraFormDialog
            trigger={<Button>Nova transportadora</Button>}
          />
        }
      />

      <Table stack>
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>Regex de validação</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-20" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {transportadoras?.length ? (
            transportadoras.map((transportadora) => (
              <TableRow key={transportadora.id}>
                <TableCell data-titulo>{transportadora.nome}</TableCell>
                <TableCell data-label="Regex de validação" className="font-mono text-xs">
                  {transportadora.regex_validacao ?? "—"}
                </TableCell>
                <TableCell data-label="Status">
                  <StatusBadge tom={transportadora.ativo ? "ativo" : "neutro"}>{transportadora.ativo ? "Ativa" : "Inativa"}</StatusBadge>
                </TableCell>
                <TableCell data-acoes>
                  <TransportadoraFormDialog
                    transportadora={transportadora}
                    trigger={
                      <Button variant="ghost" size="sm">
                        Editar
                      </Button>
                    }
                  />
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell
                colSpan={4}
                className="text-center text-muted-foreground"
              >
                Nenhuma transportadora cadastrada.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </main>
  );
}
