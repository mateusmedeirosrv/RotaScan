"use client";

import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLiveQuery } from "dexie-react-hooks";
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { buscarBipagensParaExclusao, desfazerBipagem } from "@/lib/bipagem/registrar";
import { dbOffline } from "@/lib/bipagem/db-offline";
import { buscarEncomendasPorCodigos, formatarDataBr } from "@/lib/encomendas/consulta";
import type { Database, EncomendaResumo } from "@/lib/types/database.types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const POR_PAGINA = 10;

type ItemBusca = {
  chave: string;
  id: string;
  codigo: string;
  rotaId: string;
  bipadoEm: string;
  motivo: string | null;
  pendente: boolean;
};

function formatarDataHora(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("pt-BR")} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

// Lista apenas as bipagens da combinação ativa na tela de bipagem:
// operação (transportadora + data) + rota ativa + motorista ativo da rota.
// Antes listava todas as rotas da operação, o que levou à exclusão de bipagens
// de outra rota em 18/12/2026.
export function ExcluirBipagemDialog({
  open,
  onOpenChange,
  supabase,
  operacaoId,
  transportadoraId,
  transportadoraNome,
  dataOperacao,
  rota,
  motorista,
  motoristaObrigatorio,
  onExcluida,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  supabase: SupabaseClient<Database>;
  operacaoId: string;
  transportadoraId: string;
  transportadoraNome: string;
  dataOperacao: string;
  rota: { id: string; nome: string } | null;
  motorista: { id: string; nome: string } | null;
  motoristaObrigatorio: boolean;
  onExcluida: (item: { rotaId: string; pendente: boolean }) => void;
}) {
  const [termo, setTermo] = useState("");
  const [termoBusca, setTermoBusca] = useState("");
  const [pagina, setPagina] = useState(0);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  const rotaId = rota?.id ?? "";
  const motoristaId = motorista?.id ?? null;
  // Em Entrega/Devolução/Retorno a bipagem sempre tem motorista: sem um selecionado não há o que listar.
  const filtroCompleto = !!rotaId && (!motoristaObrigatorio || !!motoristaId);

  // Debounce da busca no servidor
  useEffect(() => {
    const id = setTimeout(() => {
      setTermoBusca(termo.trim());
      setPagina(0);
    }, 250);
    return () => clearTimeout(id);
  }, [termo]);

  function alterarAberto(aberto: boolean) {
    if (!aberto) {
      setTermo("");
      setTermoBusca("");
      setPagina(0);
      setConfirmando(null);
    }
    onOpenChange(aberto);
  }

  const { data: doServidor, isFetching } = useQuery({
    queryKey: ["bipagem-busca", operacaoId, rotaId, motoristaId, termoBusca, pagina],
    queryFn: () =>
      buscarBipagensParaExclusao(supabase, {
        operacaoId,
        rotaId,
        motoristaId,
        termo: termoBusca,
        pagina,
        porPagina: POR_PAGINA,
      }),
    enabled: open && filtroCompleto,
    placeholderData: keepPreviousData,
    staleTime: 0,
  });

  // Pendentes de sincronização (Dexie) da mesma rota + motorista: aparecem no topo da 1ª página
  const pendentes = useLiveQuery(
    () =>
      dbOffline.fila
        .filter(
          (item) =>
            item.payload.operacao_id === operacaoId &&
            item.payload.rota_id === rotaId &&
            (item.payload.motorista_id ?? null) === motoristaId &&
            item.status === "pendente" &&
            item.payload.codigo.includes(termoBusca.toUpperCase())
        )
        .toArray(),
    [operacaoId, rotaId, motoristaId, termoBusca],
    []
  );

  const total = doServidor?.total ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  const itens: ItemBusca[] = filtroCompleto
    ? [
        ...(pagina === 0 ? (pendentes ?? []) : [])
          .map((p) => ({
            chave: `p-${p.id}`,
            id: String(p.id),
            codigo: p.payload.codigo,
            rotaId: p.payload.rota_id,
            bipadoEm: p.payload.bipado_em,
            motivo: p.payload.motivo ?? null,
            pendente: true,
          }))
          .sort((a, b) => (a.bipadoEm < b.bipadoEm ? 1 : -1)),
        ...(doServidor?.itens ?? []).map((b) => ({
          chave: `s-${b.id}`,
          id: b.id,
          codigo: b.codigo,
          rotaId: b.rota_id,
          bipadoEm: b.bipado_em,
          motivo: b.motivo,
          pendente: false,
        })),
      ]
    : [];

  const codigosPagina = itens.map((i) => i.codigo);
  const { data: encomendas } = useQuery({
    queryKey: ["bipagem-busca-encomendas", transportadoraId, codigosPagina],
    queryFn: () => buscarEncomendasPorCodigos(supabase, transportadoraId, codigosPagina),
    enabled: open && codigosPagina.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  async function excluir(item: ItemBusca) {
    setExcluindo(true);
    try {
      if (item.pendente) {
        await dbOffline.fila.delete(Number(item.id));
      } else {
        await desfazerBipagem(supabase, item.id);
      }
      toast.success(`Bipagem ${item.codigo} excluída.`);
      setConfirmando(null);
      // Era o último item da página: volta uma página
      if (itens.length === 1 && pagina > 0) setPagina(pagina - 1);
      onExcluida({ rotaId: item.rotaId, pendente: item.pendente });
    } catch {
      toast.error("Não foi possível excluir. Colaborador só exclui as próprias bipagens; gerente, as do próprio galpão.");
    } finally {
      setExcluindo(false);
    }
  }

  function mudarPagina(nova: number) {
    setPagina(nova);
    setConfirmando(null);
  }

  return (
    <Dialog open={open} onOpenChange={alterarAberto}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Excluir bipagem</DialogTitle>
          <DialogDescription>
            Somente as bipagens desta transportadora, data, rota e motorista. Para excluir de outra
            rota ou motorista, feche e selecione-os na tela de bipagem.
          </DialogDescription>
        </DialogHeader>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg border bg-muted/40 p-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">Transportadora</dt>
            <dd className="font-medium">{transportadoraNome || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Data</dt>
            <dd className="font-medium">{formatarDataBr(dataOperacao) || "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Rota</dt>
            <dd className="font-semibold">{rota?.nome ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Motorista</dt>
            <dd className="font-semibold">
              {motorista?.nome ?? (motoristaObrigatorio ? "não selecionado" : "—")}
            </dd>
          </div>
        </dl>

        {!filtroCompleto ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            {rotaId
              ? "Selecione o motorista da rota na tela de bipagem para listar as bipagens."
              : "Selecione uma rota na tela de bipagem."}
          </p>
        ) : (
          <>
            <input
              value={termo}
              onChange={(e) => {
                setTermo(e.target.value.toUpperCase());
                setConfirmando(null);
              }}
              onKeyDown={(e) => {
                // Enter com um único resultado já pede a confirmação (fluxo com scanner)
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (itens.length === 1) setConfirmando(itens[0].chave);
                }
              }}
              placeholder="Filtrar por código"
              autoFocus
              autoComplete="off"
              className="h-11 w-full rounded-lg border border-input bg-transparent px-3 font-mono outline-none placeholder:font-sans placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />

            {itens.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                {isFetching ? "Buscando..." : "Nenhuma bipagem desta rota e motorista."}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Data</th>
                      <th className="py-2 pr-3 font-medium">Código</th>
                      <th className="py-2 pr-3 font-medium">Cliente</th>
                      <th className="py-2 pr-3 font-medium">Endereço</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {itens.map((item) => {
                      const enc: EncomendaResumo | undefined = encomendas?.[item.codigo];
                      const endereco = [enc?.endereco, enc?.bairro].filter(Boolean).join(" – ");
                      return (
                        <tr
                          key={item.chave}
                          className={cn("align-top", confirmando === item.chave && "bg-red-500/10")}
                        >
                          <td className="whitespace-nowrap py-2 pr-3 tabular-nums">
                            {formatarDataHora(item.bipadoEm)}
                          </td>
                          <td className="py-2 pr-3">
                            <span className="font-mono">{item.codigo}</span>
                            {(item.pendente || item.motivo) && (
                              <span className="block text-xs text-muted-foreground">
                                {item.pendente && "pendente de sincronização"}
                                {item.pendente && item.motivo && " · "}
                                {item.motivo}
                              </span>
                            )}
                          </td>
                          <td className="py-2 pr-3">{enc?.nome_pessoa || "—"}</td>
                          <td className="py-2 pr-3 text-muted-foreground">{endereco || "—"}</td>
                          <td className="py-2 text-right">
                            {confirmando === item.chave ? (
                              <div className="flex justify-end gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={excluindo}
                                  onClick={() => setConfirmando(null)}
                                >
                                  Cancelar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  disabled={excluindo}
                                  autoFocus
                                  onClick={() => excluir(item)}
                                >
                                  {excluindo ? "Excluindo..." : "Confirmar"}
                                </Button>
                              </div>
                            ) : (
                              <Button size="sm" variant="outline" onClick={() => setConfirmando(item.chave)}>
                                Excluir
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-muted-foreground">
                {total} bipage{total === 1 ? "m" : "ns"} · página {pagina + 1} de {totalPaginas}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pagina === 0 || isFetching}
                  onClick={() => mudarPagina(pagina - 1)}
                >
                  Anterior
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pagina + 1 >= totalPaginas || isFetching}
                  onClick={() => mudarPagina(pagina + 1)}
                >
                  Próxima
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
