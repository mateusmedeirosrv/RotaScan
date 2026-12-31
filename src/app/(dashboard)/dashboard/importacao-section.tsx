"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardImportacao } from "@/lib/types/database.types";
import { RankingChart } from "./charts/ranking";
import { VolumeDiarioChart } from "./charts/volume-diario";

export function ImportacaoSection({
  dados,
  rotaFiltrada,
}: {
  dados: DashboardImportacao | null;
  rotaFiltrada: boolean;
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Entregas de Importação</h2>
        <p className="text-sm text-muted-foreground">
          Planilhas importadas, pela data do romaneio. Não somam nos indicadores de bipagem.
          {rotaFiltrada && " O filtro Rota não se aplica a este tipo."}
        </p>
      </div>
      {!dados ? (
        <p className="text-sm text-red-600">Não foi possível carregar as entregas de importação.</p>
      ) : dados.total === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma entrega de importação para o período e filtros selecionados.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Importações por dia</CardTitle>
            </CardHeader>
            <CardContent>
              <VolumeDiarioChart dados={dados.por_dia} unidade="entregas" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Importações por motorista</CardTitle>
            </CardHeader>
            <CardContent>
              <RankingChart dados={dados.por_motorista} unidade="entregas" />
            </CardContent>
          </Card>
        </div>
      )}
    </section>
  );
}
