import { StatusBadge } from "@/components/status-badge";
import { requireAdminOrGerente } from "@/lib/auth/guards";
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
import { MotoristaFormDialog } from "./motorista-form";
import { AdvertenciaFormDialog } from "./advertencia-form";

export default async function MotoristasPage() {
  const { supabase } = await requireAdminOrGerente();

  const [{ data: motoristas }, { data: galpoes }] = await Promise.all([
    supabase.from("motoristas").select("*").order("nome"),
    supabase.from("galpoes").select("*").order("nome"),
  ]);

  const galpoesPorId = new Map((galpoes ?? []).map((g) => [g.id, g]));

  return (
    <main className="space-y-4 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Motoristas"
        action={
          <MotoristaFormDialog
            galpoes={galpoes ?? []}
            trigger={<Button disabled={!galpoes?.length}>Novo motorista</Button>}
          />
        }
      />

      {!galpoes?.length && (
        <p className="text-sm text-muted-foreground">
          Nenhum galpão disponível para cadastrar motoristas.
        </p>
      )}

      <Table stack>
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>Galpão</TableHead>
            <TableHead>CPF</TableHead>
            <TableHead>CNH</TableHead>
            <TableHead>Placa</TableHead>
            <TableHead>Telefone</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="w-40" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {motoristas?.length ? (
            motoristas.map((motorista) => (
              <TableRow key={motorista.id}>
                <TableCell data-titulo>{motorista.nome}</TableCell>
                <TableCell data-label="Galpão">
                  {galpoesPorId.get(motorista.galpao_id)?.nome ?? "—"}
                </TableCell>
                <TableCell data-label="CPF">{motorista.cpf ?? "—"}</TableCell>
                <TableCell data-label="CNH">{motorista.cnh ?? "—"}</TableCell>
                <TableCell data-label="Placa">{motorista.placa ?? "—"}</TableCell>
                <TableCell data-label="Telefone">{motorista.telefone ?? "—"}</TableCell>
                <TableCell data-label="Status"><StatusBadge tom={motorista.ativo ? "ativo" : "neutro"}>{motorista.ativo ? "Ativo" : "Inativo"}</StatusBadge></TableCell>
                <TableCell data-acoes className="space-x-1 whitespace-nowrap">
                  <MotoristaFormDialog
                    motorista={motorista}
                    galpoes={galpoes ?? []}
                    trigger={
                      <Button variant="ghost" size="sm">
                        Editar
                      </Button>
                    }
                  />
                  <AdvertenciaFormDialog
                    motorista={motorista}
                    trigger={
                      <Button variant="outline" size="sm">
                        Advertência
                      </Button>
                    }
                  />
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell
                colSpan={8}
                className="text-center text-muted-foreground"
              >
                Nenhum motorista cadastrado.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </main>
  );
}
