-- RotaScan — Entregas de Importação. Idempotente.
--
-- Planilha de entregas (mesmo layout do Recebimento + "Motorista Login")
-- importada só para CONSULTA na Pesquisa: remessa, destinatário e motorista.
-- Tabela separada de encomendas/bipagens de propósito: nada aqui passa por
-- Recebimento, Conferência ou Entrega, nem entra no Dashboard ou no painel de
-- pendentes.

-- Texto normalizado para busca: minúsculo e sem acento (o app normaliza o
-- termo digitado da mesma forma, em src/lib/entregas-importadas/consulta.ts).
CREATE OR REPLACE FUNCTION normalizar_busca(p_texto TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT lower(translate(
    coalesce(p_texto, ''),
    'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑáàâãäéèêëíìîïóòôõöúùûüçñ',
    'AAAAAEEEEIIIIOOOOOUUUUCNaaaaaeeeeiiiiooooouuuucn'
  ));
$$;

CREATE TABLE IF NOT EXISTS entregas_importadas (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operacao_id       UUID NOT NULL REFERENCES operacoes(id) ON DELETE CASCADE,
  galpao_id         UUID NOT NULL REFERENCES galpoes(id),
  transportadora_id UUID NOT NULL REFERENCES transportadoras(id),
  nome_arquivo      TEXT NOT NULL,
  importado_em      TIMESTAMPTZ NOT NULL DEFAULT now(),
  romaneio          TEXT,
  data_romaneio     DATE,
  motorista         TEXT,
  motorista_login   TEXT, -- só o nome; o CPF da planilha não é gravado
  placa             TEXT,
  remetente         TEXT,
  nr_entrega        TEXT NOT NULL,
  nome_pessoa       TEXT,
  telefone          TEXT,
  prazo_texto       TEXT,
  prazo_final       DATE,
  situacao          TEXT,
  dias_ate_prazo    INT,
  cep               TEXT,
  endereco          TEXT,
  ponto_referencia  TEXT,
  bairro            TEXT,
  cidade_uf         TEXT,
  regiao            TEXT,
  nome_regiao       TEXT,
  nota_fiscal       TEXT,
  volumes           INT,
  vol_nr            INT,
  pedido            TEXT,
  -- Identifica a linha da planilha: reimportar o mesmo arquivo não duplica,
  -- mas a mesma remessa em outro romaneio (nova tentativa) é mantida.
  chave             TEXT NOT NULL GENERATED ALWAYS AS (
    coalesce(romaneio, '') || '|' || nr_entrega || '|' ||
    coalesce(nota_fiscal, '') || '|' || coalesce(vol_nr::text, '')
  ) STORED,
  busca_remessa      TEXT NOT NULL GENERATED ALWAYS AS (
    normalizar_busca(nr_entrega || ' ' || coalesce(nota_fiscal, '') || ' ' ||
      coalesce(pedido, '') || ' ' || coalesce(romaneio, ''))
  ) STORED,
  busca_destinatario TEXT NOT NULL GENERATED ALWAYS AS (
    normalizar_busca(nome_pessoa)
  ) STORED,
  busca_motorista    TEXT NOT NULL GENERATED ALWAYS AS (
    normalizar_busca(coalesce(motorista, '') || ' ' || coalesce(motorista_login, ''))
  ) STORED,
  busca              TEXT NOT NULL GENERATED ALWAYS AS (
    normalizar_busca(
      nr_entrega || ' ' || coalesce(nota_fiscal, '') || ' ' ||
      coalesce(pedido, '') || ' ' || coalesce(romaneio, '') || ' ' ||
      coalesce(nome_pessoa, '') || ' ' || coalesce(motorista, '') || ' ' ||
      coalesce(motorista_login, '') || ' ' || coalesce(placa, '') || ' ' ||
      coalesce(remetente, '') || ' ' || coalesce(telefone, '') || ' ' ||
      coalesce(cep, '') || ' ' || coalesce(endereco, '') || ' ' ||
      coalesce(ponto_referencia, '') || ' ' || coalesce(bairro, '') || ' ' ||
      coalesce(cidade_uf, '') || ' ' || coalesce(nome_regiao, '')
    )
  ) STORED
);

CREATE UNIQUE INDEX IF NOT EXISTS entregas_importadas_chave_key
  ON entregas_importadas(galpao_id, transportadora_id, chave);
CREATE INDEX IF NOT EXISTS idx_entregas_importadas_operacao ON entregas_importadas(operacao_id);
CREATE INDEX IF NOT EXISTS idx_entregas_importadas_data
  ON entregas_importadas(data_romaneio DESC NULLS LAST, id);

-- Busca por substring acelerada por trigrama, se disponível (como em 028)
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE INDEX IF NOT EXISTS idx_entregas_importadas_busca_trgm
    ON entregas_importadas USING gin (busca gin_trgm_ops);
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_trgm indisponível — busca sem índice trigrama (%).', SQLERRM;
END;
$$;

ALTER TABLE entregas_importadas ENABLE ROW LEVEL SECURITY;

-- (SELECT auth_...()) avalia a função uma vez por consulta, não por linha.
DROP POLICY IF EXISTS "leitura_por_galpao" ON entregas_importadas;
CREATE POLICY "leitura_por_galpao" ON entregas_importadas
  FOR SELECT TO authenticated
  USING ((SELECT auth_papel()) = 'admin' OR galpao_id = (SELECT auth_galpao_id()));

DROP POLICY IF EXISTS "escrita_galpao" ON entregas_importadas;
CREATE POLICY "escrita_galpao" ON entregas_importadas
  FOR INSERT TO authenticated
  WITH CHECK (
    ((SELECT auth_papel()) = 'admin' OR galpao_id = (SELECT auth_galpao_id()))
    AND EXISTS (
      SELECT 1 FROM operacoes o
      WHERE o.id = entregas_importadas.operacao_id
        AND o.tipo_evento = 'ENTREGA_IMPORTACAO'
        AND o.status = 'EM_ANDAMENTO'
        AND o.galpao_id = entregas_importadas.galpao_id
        AND o.transportadora_id = entregas_importadas.transportadora_id
    )
  );

DROP POLICY IF EXISTS "remocao_admin" ON entregas_importadas;
CREATE POLICY "remocao_admin" ON entregas_importadas
  FOR DELETE TO authenticated USING ((SELECT auth_papel()) = 'admin');

GRANT SELECT, INSERT, DELETE ON entregas_importadas TO authenticated;

-- Quantidade por operação (listagens de Operações)
CREATE OR REPLACE FUNCTION contar_entregas_importadas(p_operacao_ids UUID[])
RETURNS TABLE (operacao_id UUID, total BIGINT)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, pg_temp AS $$
  SELECT e.operacao_id, count(*)
  FROM entregas_importadas e
  WHERE e.operacao_id = ANY(p_operacao_ids)
  GROUP BY e.operacao_id;
$$;

REVOKE ALL ON FUNCTION contar_entregas_importadas(UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION contar_entregas_importadas(UUID[]) TO authenticated;

-- Nomes de motorista das planilhas (sugestões do campo Motorista na Pesquisa)
CREATE OR REPLACE FUNCTION motoristas_entregas_importadas()
RETURNS TABLE (nome TEXT)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, pg_temp AS $$
  SELECT motorista FROM entregas_importadas WHERE motorista IS NOT NULL
  UNION
  SELECT motorista_login FROM entregas_importadas WHERE motorista_login IS NOT NULL
  ORDER BY 1;
$$;

REVOKE ALL ON FUNCTION motoristas_entregas_importadas() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION motoristas_entregas_importadas() TO authenticated;
