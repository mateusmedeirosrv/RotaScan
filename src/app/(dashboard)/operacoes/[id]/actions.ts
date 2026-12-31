"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireAuth } from "@/lib/auth/guards";
import { registrarAuditoria } from "@/lib/auditoria";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import type { EncomendaInput } from "@/lib/encomendas/planilha";

import type { EntregaImportadaInput } from "@/lib/entregas-importadas/consulta";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type ManifestoItemInput = { codigo: string; descricao: string | null };

const LOTE_ENCOMENDAS = 500;

// Desfaz um manifesto parcialmente importado. A policy de DELETE de
// manifestos é só do admin, então usa o service role (cascata remove
// manifesto_itens e encomendas).
async function desfazerManifesto(manifestoId: string) {
  await createAdminClient().from("manifestos").delete().eq("id", manifestoId);
}

async function categorizarItens(
  supabase: Supabase,
  transportadoraId: string,
  regexValidacao: string | null,
  itens: ManifestoItemInput[]
) {
  const { data: bipagens } = await supabase
    .from("bipagens")
    .select("codigo")
    .eq("transportadora_id", transportadoraId)
    .eq("tipo_evento", "RECEBIMENTO");

  const codigosBipados = new Set((bipagens ?? []).map((b) => b.codigo));
  const regex = regexValidacao ? new RegExp(regexValidacao) : null;

  let encontradas = 0;
  const validos: string[] = [];
  const invalidos: string[] = [];

  for (const codigo of new Set(itens.map((i) => i.codigo))) {
    if (codigosBipados.has(codigo)) {
      encontradas++;
    } else if (!regex || regex.test(codigo)) {
      validos.push(codigo);
    } else {
      invalidos.push(codigo);
    }
  }

  return { encontradas, validos, invalidos };
}

async function carregarOperacaoParaManifesto(supabase: Supabase, operacaoId: string) {
  const { data: operacao } = await supabase
    .from("operacoes")
    .select("status, tipo_evento, transportadora_id, galpao_id")
    .eq("id", operacaoId)
    .maybeSingle();

  if (!operacao || operacao.tipo_evento !== "RECEBIMENTO") {
    return { erro: "Operação inválida para importação de manifesto." } as const;
  }
  if (operacao.status !== "EM_ANDAMENTO") {
    return {
      erro: "O manifesto precisa ser importado antes de finalizar a operação.",
    } as const;
  }

  const { data: transportadora } = await supabase
    .from("transportadoras")
    .select("regex_validacao")
    .eq("id", operacao.transportadora_id)
    .maybeSingle();

  return { erro: null, operacao, regexValidacao: transportadora?.regex_validacao ?? null } as const;
}

export async function prevalidarManifesto(operacaoId: string, itens: ManifestoItemInput[]) {
  const { supabase } = await requireAuth();

  const contexto = await carregarOperacaoParaManifesto(supabase, operacaoId);
  if (contexto.erro) return { error: contexto.erro, preview: null };

  const { encontradas, validos, invalidos } = await categorizarItens(
    supabase,
    contexto.operacao.transportadora_id,
    contexto.regexValidacao,
    itens
  );

  return {
    error: null,
    preview: { encontradas, extras: validos.length, faltantes: invalidos.length },
  };
}

export async function importarManifesto(
  operacaoId: string,
  nomeArquivo: string,
  itens: ManifestoItemInput[],
  encomendas: EncomendaInput[] | null = null
) {
  const { supabase, colaborador } = await requireAuth();

  const contexto = await carregarOperacaoParaManifesto(supabase, operacaoId);
  if (contexto.erro) return { error: contexto.erro };
  const { operacao, regexValidacao } = contexto;

  const { data: rotaRecebimento } = await supabase
    .from("rotas")
    .select("id")
    .eq("galpao_id", operacao.galpao_id)
    .eq("eh_recebimento", true)
    .maybeSingle();

  if (!rotaRecebimento) {
    return { error: "Rota de recebimento padrão não encontrada para este galpão." };
  }

  const { encontradas, validos, invalidos } = await categorizarItens(
    supabase,
    operacao.transportadora_id,
    regexValidacao,
    itens
  );

  const { data: manifesto, error: manifestoError } = await supabase
    .from("manifestos")
    .insert({
      operacao_id: operacaoId,
      nome_arquivo: nomeArquivo,
      total_itens: encomendas?.length ?? itens.length,
      encontradas,
      faltantes: invalidos.length,
      extras: validos.length,
    })
    .select("id")
    .single();

  if (manifestoError || !manifesto) {
    const jaExiste = manifestoError?.code === "23505";
    return {
      error: jaExiste
        ? "Esta operação já tem um manifesto importado."
        : "Não foi possível importar o manifesto.",
    };
  }

  const { error: itensError } = await supabase.from("manifesto_itens").insert(
    itens.map((item) => ({
      manifesto_id: manifesto.id,
      codigo: item.codigo,
      descricao: item.descricao,
    }))
  );

  if (itensError) {
    await desfazerManifesto(manifesto.id);
    return {
      error:
        "Não foi possível importar os itens do manifesto (verifique se há códigos duplicados na planilha).",
    };
  }

  if (encomendas?.length) {
    for (let i = 0; i < encomendas.length; i += LOTE_ENCOMENDAS) {
      const { error: encomendasError } = await supabase.from("encomendas").insert(
        encomendas.slice(i, i + LOTE_ENCOMENDAS).map((encomenda) => ({
          ...encomenda,
          manifesto_id: manifesto.id,
          operacao_id: operacaoId,
          galpao_id: operacao.galpao_id,
          transportadora_id: operacao.transportadora_id,
        }))
      );

      if (encomendasError) {
        await desfazerManifesto(manifesto.id);
        return { error: "Não foi possível gravar as encomendas da planilha. Tente novamente." };
      }
    }
  }

  if (validos.length > 0) {
    const { error: bipagensError } = await supabase.from("bipagens").insert(
      validos.map((codigo) => ({
        operacao_id: operacaoId,
        rota_id: rotaRecebimento.id,
        motorista_id: null,
        transportadora_id: operacao.transportadora_id,
        codigo,
        tipo_evento: "RECEBIMENTO" as const,
        colaborador_id: colaborador.id,
        sincronizado_em: new Date().toISOString(),
      }))
    );

    if (bipagensError) {
      await desfazerManifesto(manifesto.id);
      return {
        error:
          "Não foi possível confirmar automaticamente os códigos do manifesto. Tente novamente.",
      };
    }
  }

  revalidatePath(`/operacoes/${operacaoId}`);
  return { error: null };
}

// Entregas de Importação: grava as linhas da planilha só para consulta na
// Pesquisa. Não valida nem gera Recebimento, Conferência ou Entrega. Linhas já
// importadas são ignoradas, então repetir o envio após uma falha é seguro.
export async function importarEntregas(
  operacaoId: string,
  nomeArquivo: string,
  entregas: EntregaImportadaInput[]
) {
  const { supabase } = await requireAuth();

  const { data: operacao } = await supabase
    .from("operacoes")
    .select("status, tipo_evento, transportadora_id, galpao_id")
    .eq("id", operacaoId)
    .maybeSingle();

  if (!operacao || operacao.tipo_evento !== "ENTREGA_IMPORTACAO") {
    return { error: "Operação inválida para importação de entregas.", importadas: 0 };
  }
  if (operacao.status !== "EM_ANDAMENTO") {
    return { error: "A operação já foi finalizada.", importadas: 0 };
  }
  if (!entregas.length) return { error: "A planilha não tem entregas.", importadas: 0 };

  let importadas = 0;
  for (let i = 0; i < entregas.length; i += LOTE_ENCOMENDAS) {
    const { data, error } = await supabase
      .from("entregas_importadas")
      .upsert(
        entregas.slice(i, i + LOTE_ENCOMENDAS).map((entrega) => ({
          ...entrega,
          nome_arquivo: nomeArquivo,
          operacao_id: operacaoId,
          galpao_id: operacao.galpao_id,
          transportadora_id: operacao.transportadora_id,
        })),
        { onConflict: "galpao_id,transportadora_id,chave", ignoreDuplicates: true }
      )
      .select("id");

    if (error) {
      if (importadas) revalidatePath(`/operacoes/${operacaoId}`);
      return {
        error: importadas
          ? `A importação parou após ${importadas} entrega(s). Importe o mesmo arquivo de novo para completar.`
          : "Não foi possível importar as entregas. Tente novamente.",
        importadas,
      };
    }
    importadas += data?.length ?? 0;
  }

  revalidatePath(`/operacoes/${operacaoId}`);
  revalidatePath("/operacoes");
  return { error: null, importadas };
}

export async function finalizarOperacao(operacaoId: string, confirmarSemManifesto = false) {
  const { supabase } = await requireAuth();

  const { data: operacao } = await supabase
    .from("operacoes")
    .select("tipo_evento")
    .eq("id", operacaoId)
    .maybeSingle();

  if (!operacao) return { error: "Operação não encontrada." };

  if (operacao.tipo_evento === "RECEBIMENTO" && !confirmarSemManifesto) {
    const { data: manifesto } = await supabase
      .from("manifestos")
      .select("id")
      .eq("operacao_id", operacaoId)
      .maybeSingle();

    if (!manifesto) {
      return {
        error: "Nenhum manifesto importado. Confirme para finalizar sem conferência.",
      };
    }
  }

  // select() para detectar quando o RLS bloqueia o update sem retornar erro
  const { data: atualizadas, error } = await supabase
    .from("operacoes")
    .update({ status: "FINALIZADA", finalizada_em: new Date().toISOString() })
    .eq("id", operacaoId)
    .select("id");

  if (error) return { error: "Não foi possível finalizar a operação." };
  if (!atualizadas?.length) {
    return { error: "Você não tem permissão para finalizar esta operação." };
  }

  revalidatePath(`/operacoes/${operacaoId}`);
  revalidatePath("/operacoes");
  revalidatePath("/operacoes/ativas");
  return { error: null };
}

export async function inativarOperacao(operacaoId: string) {
  const supabase = await requireAdmin();

  const { error } = await supabase
    .from("operacoes")
    .update({ ativa: false })
    .eq("id", operacaoId);

  if (error) return { error: "Não foi possível inativar a operação." };

  await registrarAuditoria(supabase, {
    tipo: "operacao_inativada",
    descricao: "Operação inativada (ex.: treinamento) e removida dos indicadores do Dashboard.",
    dados: { operacao_id: operacaoId },
  });

  revalidatePath(`/operacoes/${operacaoId}`);
  revalidatePath("/operacoes");
  revalidatePath("/operacoes/ativas");
  return { error: null };
}

export async function reativarOperacao(operacaoId: string) {
  const supabase = await requireAdmin();

  const { error } = await supabase
    .from("operacoes")
    .update({ ativa: true })
    .eq("id", operacaoId);

  if (error) return { error: "Não foi possível reativar a operação." };

  await registrarAuditoria(supabase, {
    tipo: "operacao_reativada",
    descricao: "Operação reativada e volta a contar nos indicadores do Dashboard.",
    dados: { operacao_id: operacaoId },
  });

  revalidatePath(`/operacoes/${operacaoId}`);
  revalidatePath("/operacoes");
  revalidatePath("/operacoes/ativas");
  return { error: null };
}

export async function excluirOperacao(operacaoId: string) {
  const supabase = await requireAdmin();

  const { data: operacao } = await supabase
    .from("operacoes")
    .select("ativa, tipo_evento, data, status, galpao_id, transportadora_id, colaborador_id, iniciada_em, finalizada_em")
    .eq("id", operacaoId)
    .maybeSingle();

  if (!operacao) return { error: "Operação não encontrada." };
  if (operacao.ativa) return { error: "Apenas operações inativas podem ser excluídas." };

  const { count: qtdBipagens } = await supabase
    .from("bipagens")
    .select("id", { count: "exact", head: true })
    .eq("operacao_id", operacaoId);

  // entregas_importadas sai em cascata com a operação
  const { count: qtdImportadas } = await supabase
    .from("entregas_importadas")
    .select("id", { count: "exact", head: true })
    .eq("operacao_id", operacaoId);

  // Deleta dependentes sem CASCADE: manifesto_itens → manifestos → bipagens → operacao
  const { data: manifesto } = await supabase
    .from("manifestos")
    .select("id")
    .eq("operacao_id", operacaoId)
    .maybeSingle();

  if (manifesto) {
    await supabase.from("manifesto_itens").delete().eq("manifesto_id", manifesto.id);
    await supabase.from("manifestos").delete().eq("id", manifesto.id);
  }

  await supabase.from("bipagens").delete().eq("operacao_id", operacaoId);

  const { error } = await supabase.from("operacoes").delete().eq("id", operacaoId);

  if (error) return { error: "Não foi possível excluir a operação." };

  await registrarAuditoria(supabase, {
    tipo: "operacao_excluida",
    descricao: "Operação inativa excluída permanentemente pelo admin.",
    // As bipagens apagadas ficam no registro 'bipagens_excluidas_lote' (trigger da migration 036).
    dados: {
      operacao_id: operacaoId,
      tipo_evento: operacao.tipo_evento,
      data: operacao.data,
      status: operacao.status,
      galpao_id: operacao.galpao_id,
      transportadora_id: operacao.transportadora_id,
      colaborador_id: operacao.colaborador_id,
      iniciada_em: operacao.iniciada_em,
      finalizada_em: operacao.finalizada_em,
      quantidade_bipagens: qtdBipagens ?? null,
      quantidade_entregas_importadas: qtdImportadas ?? null,
    },
  });

  revalidatePath("/operacoes");
  revalidatePath("/operacoes/ativas");
  return { error: null };
}
