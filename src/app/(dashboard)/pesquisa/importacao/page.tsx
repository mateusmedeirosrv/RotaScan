import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { requireAuth } from "@/lib/auth/guards";
import { Button } from "@/components/ui/button";
import { EntregasImportadasTabela } from "@/components/entregas-importadas-tabela";
import {
  consultarEntregasImportadas,
  filtrosImportacaoParaParams,
  lerFiltrosImportacao,
} from "@/lib/entregas-importadas/consulta";
import { PesquisaAbas } from "../pesquisa-abas";
import { ImportacaoFiltros } from "./importacao-filtros";

const POR_PAGINA = 100;

export default async function PesquisaImportacaoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { supabase } = await requireAuth();
  const params = await searchParams;
  const filtros = lerFiltrosImportacao(params);
  const pagina = Math.max(1, Math.trunc(Number(params.pagina)) || 1);
  const inicio = (pagina - 1) * POR_PAGINA;

  const [{ data: entregas, count, error }, { data: motoristas }] = await Promise.all([
    consultarEntregasImportadas(supabase, filtros).range(inicio, inicio + POR_PAGINA - 1),
    supabase.rpc("motoristas_entregas_importadas"),
  ]);

  const total = count ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  function botaoPagina(rotulo: string, destino: number) {
    if (destino < 1 || destino > totalPaginas) {
      return (
        <Button variant="outline" size="sm" disabled>
          {rotulo}
        </Button>
      );
    }
    const p = filtrosImportacaoParaParams(filtros);
    if (destino > 1) p.set("pagina", String(destino));
    return (
      <Button
        variant="outline"
        size="sm"
        nativeButton={false}
        render={<Link href={`/pesquisa/importacao?${p}`} />}
      >
        {rotulo}
      </Button>
    );
  }

  return (
    <main className="space-y-4 p-4 sm:p-6 lg:p-8">
      <PageHeader title="Pesquisa" />
      <PesquisaAbas ativa="importacao" />

      <ImportacaoFiltros
        key={JSON.stringify(filtros)}
        filtrosAtuais={filtros}
        motoristas={(motoristas ?? []).map((m) => m.nome)}
      />

      {error ? (
        <p className="text-sm text-red-600">Não foi possível carregar a pesquisa.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {total.toLocaleString("pt-BR")} entrega(s) encontrada(s)
          </p>
          <EntregasImportadasTabela
            entregas={entregas ?? []}
            vazio="Nenhuma entrega de importação encontrada."
            linkOperacao
          />
        </>
      )}

      {totalPaginas > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          {botaoPagina("Anterior", pagina - 1)}
          <span className="text-muted-foreground">
            Página {pagina} de {totalPaginas}
          </span>
          {botaoPagina("Próxima", pagina + 1)}
        </div>
      )}
    </main>
  );
}
