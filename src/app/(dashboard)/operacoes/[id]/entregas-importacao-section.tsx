import Link from "next/link";
import { requireAuth } from "@/lib/auth/guards";
import { EntregasImportadasTabela } from "@/components/entregas-importadas-tabela";
import {
  FILTROS_IMPORTACAO_VAZIOS,
  consultarEntregasImportadas,
} from "@/lib/entregas-importadas/consulta";
import { EntregasUpload } from "./entregas-upload";

const LIMITE_LISTA = 100;

export async function EntregasImportacaoSection({
  operacaoId,
  finalizada,
}: {
  operacaoId: string;
  finalizada: boolean;
}) {
  const { supabase } = await requireAuth();
  const { data: entregas, count, error } = await consultarEntregasImportadas(supabase, {
    ...FILTROS_IMPORTACAO_VAZIOS,
    operacao: operacaoId,
  }).range(0, LIMITE_LISTA - 1);
  const total = count ?? 0;

  return (
    <div className="space-y-4">
      {!finalizada && <EntregasUpload operacaoId={operacaoId} />}

      {error ? (
        <p className="text-sm text-red-600">Não foi possível carregar as entregas importadas.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span>
              {total.toLocaleString("pt-BR")} entrega(s)/volume(s) importado(s)
              {total > LIMITE_LISTA && ` · mostrando ${LIMITE_LISTA}`}
            </span>
            {total > 0 && (
              <Link
                href={`/pesquisa/importacao?operacao=${operacaoId}`}
                className="text-foreground underline"
              >
                Pesquisar nesta operação
              </Link>
            )}
          </div>
          <EntregasImportadasTabela
            entregas={entregas ?? []}
            vazio="Nenhuma planilha importada ainda."
          />
        </>
      )}
    </div>
  );
}
