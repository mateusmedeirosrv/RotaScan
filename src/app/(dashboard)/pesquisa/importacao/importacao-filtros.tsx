"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  FILTROS_IMPORTACAO_VAZIOS,
  filtrosImportacaoParaParams,
  type FiltrosImportacao,
} from "@/lib/entregas-importadas/consulta";

export function ImportacaoFiltros({
  filtrosAtuais,
  motoristas,
}: {
  filtrosAtuais: FiltrosImportacao;
  motoristas: string[];
}) {
  const router = useRouter();
  const [filtros, setFiltros] = useState(filtrosAtuais);

  function campo(chave: keyof FiltrosImportacao) {
    return {
      id: `importacao-${chave}`,
      value: filtros[chave],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setFiltros((f) => ({ ...f, [chave]: e.target.value })),
      autoComplete: "off",
    };
  }

  function aplicar(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/pesquisa/importacao?${filtrosImportacaoParaParams(filtros)}`);
  }

  function limpar() {
    setFiltros(FILTROS_IMPORTACAO_VAZIOS);
    router.push("/pesquisa/importacao");
  }

  const temFiltroAtivo = filtrosImportacaoParaParams(filtros).toString() !== "";

  return (
    <form onSubmit={aplicar} className="space-y-4 rounded-xl border bg-card p-4">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="importacao-remessa">Remessa</Label>
          <Input {...campo("remessa")} placeholder="Nro. Entrega, NF, pedido ou romaneio" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="importacao-destinatario">Destinatário</Label>
          <Input {...campo("destinatario")} placeholder="Nome ou parte do nome" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="importacao-motorista">Motorista</Label>
          <Input {...campo("motorista")} list="importacao-motoristas" placeholder="Nome ou parte do nome" />
          <datalist id="importacao-motoristas">
            {motoristas.map((nome) => (
              <option key={nome} value={nome} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-full flex-1 sm:min-w-64 space-y-1">
          <Label htmlFor="importacao-texto">Qualquer dado</Label>
          <Input {...campo("texto")} placeholder="Endereço, bairro, CEP, remetente, placa..." />
        </div>
        <div className="space-y-1">
          <Label htmlFor="importacao-dataInicio">Romaneio de</Label>
          <Input {...campo("dataInicio")} type="date" className="w-40" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="importacao-dataFim">Até</Label>
          <Input {...campo("dataFim")} type="date" className="w-40" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit">Pesquisar</Button>
        <Button type="button" variant="outline" onClick={limpar} disabled={!temFiltroAtivo}>
          Limpar filtros
        </Button>
        {filtros.operacao && (
          <span className="text-sm text-muted-foreground">Mostrando apenas uma operação.</span>
        )}
      </div>
    </form>
  );
}
