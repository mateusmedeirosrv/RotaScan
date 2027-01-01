import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { requireAuth } from "@/lib/auth/guards";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TIPO_EVENTO_LABEL,
  carregarCadastros,
  carregarEncomendas,
  carregarOperacoes,
  consultarBipagens,
  consultarImportacao,
  filtrosParaParams,
  lerFiltros,
  resumoEntregaRetorno,
  tiposSelecionados,
} from "./consulta";
import { PesquisaFiltros } from "./pesquisa-filtros";
import { EntregasImportadasTabela } from "@/components/entregas-importadas-tabela";
import { PesquisaAbas } from "./pesquisa-abas";
import { ExportarPesquisaButton } from "./exportar-button";
import {
  consultarEntregasImportadas,
  filtrosImportacaoDoTexto,
  filtrosImportacaoParaParams,
} from "@/lib/entregas-importadas/consulta";
import { formatarPrazo, formatarVolume } from "@/lib/encomendas/consulta";

const POR_PAGINA = 100;

export default async function PesquisaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { supabase } = await requireAuth();
  const params = await searchParams;
  const filtros = lerFiltros(params);
  const pagina = Math.max(1, Number(params.pagina) || 1);
  const inicio = (pagina - 1) * POR_PAGINA;

  // O mesmo texto também é procurado nas Entregas de Importação (outra aba)
  // quando o tipo Entregas de Importação não está marcado no filtro.
  const tipos = tiposSelecionados(filtros);
  const filtrosImportacao =
    filtros.codigo.trim() && !tipos.importacao ? filtrosImportacaoDoTexto(filtros.codigo) : null;

  const [cadastros, { data: bipagens, count, error }, resumo, importacao] = await Promise.all([
    carregarCadastros(supabase),
    consultarBipagens(supabase, filtros, { contar: true }).range(inicio, inicio + POR_PAGINA - 1),
    resumoEntregaRetorno(supabase, filtros),
    filtrosImportacao
      ? consultarEntregasImportadas(supabase, filtrosImportacao, { apenasContagem: true })
      : Promise.resolve({ count: 0 }),
  ]);

  // Com outros tipos junto, mostra só a primeira página aqui e um link para o
  // restante; sozinho, usa a paginação da tela.
  const inicioImportadas = tipos.bipagens ? 0 : inicio;
  const importadas = tipos.importacao
    ? await consultarImportacao(supabase, filtros, cadastros.motoristas).range(
        inicioImportadas,
        inicioImportadas + POR_PAGINA - 1
      )
    : null;
  const totalImportadas = importadas?.count ?? 0;

  const [operacoes, encomendas] = await Promise.all([
    carregarOperacoes(
      supabase,
      (bipagens ?? []).map((b) => b.operacao_id)
    ),
    carregarEncomendas(supabase, bipagens ?? []),
  ]);

  const nomes = (lista: { id: string; nome: string }[]) => new Map(lista.map((i) => [i.id, i.nome]));
  const transportadoras = nomes(cadastros.transportadoras);
  const motoristas = nomes(cadastros.motoristas);
  const rotas = nomes(cadastros.rotas);
  const colaboradores = nomes(cadastros.colaboradores);

  const total = count ?? 0;
  const totalPaginas = Math.max(
    1,
    Math.ceil((tipos.bipagens ? total : totalImportadas) / POR_PAGINA)
  );

  function linkPagina(destino: number) {
    const p = filtrosParaParams(filtros);
    if (destino > 1) p.set("pagina", String(destino));
    return `/pesquisa?${p.toString()}`;
  }

  return (
    <main className="space-y-4 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Pesquisa"
        action={
        <ExportarPesquisaButton filtros={filtros} disabled={total + totalImportadas === 0} />
        }
      />

      <PesquisaAbas ativa="bipagens" />

      <PesquisaFiltros
        key={JSON.stringify(filtros)}
        filtrosAtuais={filtros}
        transportadoras={cadastros.transportadoras}
        motoristas={cadastros.motoristas}
        rotas={cadastros.rotas}
        colaboradores={cadastros.colaboradores}
      />

      {filtrosImportacao && (importacao.count ?? 0) > 0 && (
        <Link
          href={`/pesquisa/importacao?${filtrosImportacaoParaParams(filtrosImportacao)}`}
          className="block rounded-lg border px-4 py-3 text-sm hover:bg-muted"
        >
          <strong>{importacao.count?.toLocaleString("pt-BR")}</strong> resultado(s) para esta busca em
          Entregas de Importação →
        </Link>
      )}

      {importadas && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium">Entregas de Importação</h2>
          {importadas.error ? (
            <p className="text-sm text-red-600">
              Não foi possível carregar as entregas de importação.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>{totalImportadas.toLocaleString("pt-BR")} entrega(s) encontrada(s)</span>
                {(filtros.rotas.length > 0 || filtros.colaboradores.length > 0) && (
                  <span>Os filtros Rota e Colaborador não se aplicam a este tipo.</span>
                )}
                {tipos.bipagens && totalImportadas > POR_PAGINA && (
                  <Link
                    href={`/pesquisa?${filtrosParaParams({ ...filtros, tipos: ["ENTREGA_IMPORTACAO"] })}`}
                    className="text-foreground underline"
                  >
                    Mostrando {POR_PAGINA} · ver todas
                  </Link>
                )}
              </div>
              <EntregasImportadasTabela
                entregas={importadas.data ?? []}
                vazio="Nenhuma entrega de importação encontrada."
                linkOperacao
              />
            </>
          )}
        </section>
      )}

      {tipos.bipagens && (error ? (
        <p className="text-sm text-red-600">Não foi possível carregar a pesquisa.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-muted-foreground">
          <span>{total.toLocaleString("pt-BR")} bipagem(ns) encontrada(s)</span>
          {(resumo.entregas > 0 || resumo.retornos > 0) && (
            <>
              <span>
                Entregas: <strong className="text-foreground">{resumo.entregas.toLocaleString("pt-BR")}</strong>
              </span>
              <span>
                Retornos:{" "}
                <strong className="text-red-600">
                  {resumo.retornos > 0 ? "−" : ""}
                  {resumo.retornos.toLocaleString("pt-BR")}
                </strong>
              </span>
              <span>
                Entregas líquidas:{" "}
                <strong className="text-foreground">{resumo.liquido.toLocaleString("pt-BR")}</strong>
              </span>
            </>
          )}
        </div>
      ))}

      {tipos.bipagens && <div className="overflow-x-auto">
        <Table stack>
          <TableHeader>
            <TableRow>
              <TableHead>Data/Hora</TableHead>
              <TableHead>Código</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Transportadora</TableHead>
              <TableHead>Rota</TableHead>
              <TableHead>Motorista</TableHead>
              <TableHead>Colaborador</TableHead>
              <TableHead>Nr. Entrega</TableHead>
              <TableHead>Nota Fiscal</TableHead>
              <TableHead>Destinatário</TableHead>
              <TableHead>Endereço</TableHead>
              <TableHead>Bairro</TableHead>
              <TableHead>Prazo</TableHead>
              <TableHead>Vol.</TableHead>
              <TableHead>Motivo</TableHead>
              <TableHead>Operação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bipagens?.length ? (
              bipagens.map((b) => {
                const operacao = operacoes.get(b.operacao_id);
                const encomenda = encomendas.get(`${b.transportadora_id}|${b.codigo}`);
                return (
                  <TableRow key={b.id}>
                    <TableCell data-titulo className="whitespace-nowrap">
                      {new Date(b.bipado_em).toLocaleString("pt-BR", {
                        timeZone: "America/Sao_Paulo",
                      })}
                    </TableCell>
                    <TableCell data-label="Código" className="font-mono">
                      {b.codigo}
                      {b.duplicado && (
                        <span className="ml-2 text-xs text-yellow-800">duplicado</span>
                      )}
                      {b.override_aplicado && (
                        <span className="ml-2 text-xs text-brand-deep">override</span>
                      )}
                    </TableCell>
                    <TableCell data-label="Tipo">{TIPO_EVENTO_LABEL[b.tipo_evento] ?? b.tipo_evento}</TableCell>
                    <TableCell data-label="Transportadora">{transportadoras.get(b.transportadora_id) ?? "—"}</TableCell>
                    <TableCell data-label="Rota">{rotas.get(b.rota_id) ?? "—"}</TableCell>
                    <TableCell data-label="Motorista">
                      {b.motorista_id ? motoristas.get(b.motorista_id) ?? "—" : "—"}
                    </TableCell>
                    <TableCell data-label="Colaborador">{colaboradores.get(b.colaborador_id) ?? "—"}</TableCell>
                    <TableCell data-label="Nr. Entrega" className="font-mono">{encomenda?.nr_entrega ?? ""}</TableCell>
                    <TableCell data-label="Nota Fiscal">{encomenda?.nota_fiscal ?? ""}</TableCell>
                    <TableCell data-label="Destinatário" className="max-w-48 truncate" title={encomenda?.nome_pessoa ?? undefined}>
                      {encomenda?.nome_pessoa ?? ""}
                    </TableCell>
                    <TableCell data-label="Endereço" className="max-w-56 truncate" title={encomenda?.endereco ?? undefined}>
                      {encomenda?.endereco ?? ""}
                    </TableCell>
                    <TableCell data-label="Bairro">{encomenda?.bairro ?? ""}</TableCell>
                    <TableCell data-label="Prazo" className="whitespace-nowrap">{formatarPrazo(encomenda)}</TableCell>
                    <TableCell data-label="Vol.">{formatarVolume(encomenda)}</TableCell>
                    <TableCell data-label="Motivo" className="max-w-48 truncate text-muted-foreground">
                      {b.motivo ?? ""}
                    </TableCell>
                    <TableCell data-label="Operação">
                      <Link
                        href={`/operacoes/${b.operacao_id}`}
                        className="whitespace-nowrap hover:underline"
                      >
                        {operacao?.data ?? "—"}
                        <span
                          className={cn(
                            "ml-2 text-xs",
                            operacao?.status === "FINALIZADA"
                              ? "text-muted-foreground"
                              : "text-green-700"
                          )}
                        >
                          {operacao?.status === "FINALIZADA" ? "finalizada" : "em andamento"}
                        </span>
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow>
                <TableCell colSpan={16} className="text-center text-muted-foreground">
                  Nenhuma bipagem encontrada.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>}

      {totalPaginas > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          {pagina > 1 ? (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={linkPagina(pagina - 1)} />}
            >
              Anterior
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              Anterior
            </Button>
          )}
          <span className="text-muted-foreground">
            Página {pagina} de {totalPaginas}
          </span>
          {pagina < totalPaginas ? (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={<Link href={linkPagina(pagina + 1)} />}
            >
              Próxima
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled>
              Próxima
            </Button>
          )}
        </div>
      )}
    </main>
  );
}
