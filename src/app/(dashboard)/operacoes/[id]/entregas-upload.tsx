"use client";

import { useRef, useState } from "react";
import { read } from "xlsx";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { lerPlanilhaEncomendas, ROTULO_CAMPO } from "@/lib/encomendas/planilha";
import type { EntregaImportadaInput } from "@/lib/entregas-importadas/consulta";
import { importarEntregas } from "./actions";

type Arquivo = {
  nome: string;
  entregas: EntregaImportadaInput[];
  camposAusentes: string[];
  porMotorista: [string, number][];
};

function lerArquivo(nome: string, buffer: ArrayBuffer): Arquivo | null {
  const workbook = read(buffer, { type: "array" });
  const planilha = lerPlanilhaEncomendas(workbook.Sheets[workbook.SheetNames[0]]);
  if (!planilha?.encomendas.length) return null;

  const contagem = new Map<string, number>();
  const entregas = planilha.encomendas.map((e, i) => {
    const motorista = e.motorista ?? "Sem motorista";
    contagem.set(motorista, (contagem.get(motorista) ?? 0) + 1);
    return {
      ...e,
      nr_entrega: e.nr_entrega ?? "",
      motorista_login: planilha.motoristasLogin[i],
    };
  });

  return {
    nome,
    entregas,
    camposAusentes: planilha.camposAusentes.map((c) => ROTULO_CAMPO[c]),
    porMotorista: [...contagem].sort(([a], [b]) => a.localeCompare(b)),
  };
}

export function EntregasUpload({ operacaoId }: { operacaoId: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState<Arquivo | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function handleArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Permite escolher o mesmo arquivo de novo depois de cancelar
    e.target.value = "";
    if (!file) return;

    try {
      const lido = lerArquivo(file.name, await file.arrayBuffer());
      if (!lido) {
        toast.error('Planilha sem entregas: a coluna "Nro. Entrega" não foi encontrada ou está vazia.');
        return;
      }
      setArquivo(lido);
    } catch {
      toast.error("Não foi possível ler o arquivo.");
    }
  }

  async function handleConfirmar() {
    if (!arquivo) return;
    setEnviando(true);
    try {
      const result = await importarEntregas(operacaoId, arquivo.nome, arquivo.entregas);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      const repetidas = arquivo.entregas.length - result.importadas;
      const aviso = repetidas ? ` ${repetidas} já importada(s) antes, ignorada(s).` : "";
      if (result.importadas) toast.success(`${result.importadas} entrega(s) importada(s).${aviso}`);
      else toast.warning("Nenhuma entrega nova: todas as linhas já tinham sido importadas.");
      setArquivo(null);
    } catch {
      toast.error("Não foi possível importar as entregas. Verifique a conexão e tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border bg-card p-4">
      <p className="text-sm font-medium">Importar entregas (.xlsx)</p>

      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        aria-label="Planilha de entregas"
        className="hidden"
        onChange={handleArquivo}
      />

      {!arquivo ? (
        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
          Selecionar arquivo
        </Button>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {arquivo.nome} — {arquivo.entregas.length} entrega(s)/volume(s)
          </p>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {arquivo.porMotorista.map(([motorista, total]) => (
              <span key={motorista}>
                {motorista}: <span className="font-medium">{total}</span>
              </span>
            ))}
          </div>
          {arquivo.camposAusentes.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Colunas não encontradas na planilha (ficarão em branco): {arquivo.camposAusentes.join(", ")}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="button" disabled={enviando} onClick={handleConfirmar}>
              {enviando ? "Importando..." : "Confirmar importação"}
            </Button>
            <Button type="button" variant="ghost" disabled={enviando} onClick={() => setArquivo(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
