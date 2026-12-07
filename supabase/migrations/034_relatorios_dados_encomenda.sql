-- RotaScan — Relatórios: mais dados da encomenda nos exports. Idempotente.
--
-- 1. encomendas_por_codigos(): passa a devolver também romaneio,
--    data_romaneio, placa, remetente, pedido, cep e ponto_referencia
--    (usados no Excel da Pesquisa e no PDF de Entregas). Mudar o
--    RETURNS TABLE exige DROP + CREATE.
-- 2. dashboard_bipagens_export(): inclui Romaneio, Data Romaneio,
--    Nr. Entrega e Placa, com a mesma regra de localização da encomenda
--    (vínculo da Conferência > Nr. Entrega/Pedido).

DROP FUNCTION IF EXISTS encomendas_por_codigos(UUID, TEXT[]);

CREATE FUNCTION encomendas_por_codigos(p_transportadora_id UUID, p_codigos TEXT[])
RETURNS TABLE (
  codigo            TEXT,
  encomenda_id      UUID,
  nr_entrega        TEXT,
  nota_fiscal       TEXT,
  nome_pessoa       TEXT,
  endereco          TEXT,
  bairro            TEXT,
  prazo_final       DATE,
  prazo_texto       TEXT,
  volumes           INT,
  vol_nr            INT,
  romaneio          TEXT,
  data_romaneio     DATE,
  placa             TEXT,
  remetente         TEXT,
  pedido            TEXT,
  cep               TEXT,
  ponto_referencia  TEXT
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, pg_temp AS $$
  SELECT DISTINCT ON (c.cod)
    c.cod, e.id, e.nr_entrega, e.nota_fiscal, e.nome_pessoa, e.endereco,
    e.bairro, e.prazo_final, e.prazo_texto, e.volumes, e.vol_nr,
    e.romaneio, e.data_romaneio, e.placa, e.remetente, e.pedido, e.cep,
    e.ponto_referencia
  FROM unnest(p_codigos) AS c(cod)
  JOIN LATERAL (
    SELECT b.encomenda_id AS id, 1 AS prioridade
    FROM bipagens b
    WHERE b.tipo_evento = 'CONFERENCIA'
      AND b.transportadora_id = p_transportadora_id
      AND b.codigo = c.cod
      AND b.encomenda_id IS NOT NULL
    UNION ALL
    SELECT e2.id, 2 AS prioridade
    FROM encomendas e2
    WHERE e2.transportadora_id = p_transportadora_id
      AND (e2.nr_entrega = c.cod OR e2.pedido = c.cod)
  ) x ON true
  JOIN encomendas e ON e.id = x.id
  ORDER BY c.cod, x.prioridade, e.importado_em DESC, e.vol_nr NULLS LAST;
$$;

REVOKE ALL ON FUNCTION encomendas_por_codigos(UUID, TEXT[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION encomendas_por_codigos(UUID, TEXT[]) TO authenticated;

-- ============================================================
-- dashboard_bipagens_export — mesma assinatura de 028.
-- ============================================================

CREATE OR REPLACE FUNCTION dashboard_bipagens_export(
  p_data_inicio        DATE,
  p_data_fim           DATE,
  p_galpao_ids         UUID[]        DEFAULT NULL,
  p_transportadora_ids UUID[]        DEFAULT NULL,
  p_tipos_evento       tipo_evento[] DEFAULT NULL,
  p_operacao_ids       UUID[]        DEFAULT NULL,
  p_rota_ids           UUID[]        DEFAULT NULL,
  p_colaborador_ids    UUID[]        DEFAULT NULL,
  p_motorista_ids      UUID[]        DEFAULT NULL
)
RETURNS JSON LANGUAGE sql STABLE AS $$
  WITH base AS MATERIALIZED (
    SELECT b.*
    FROM bipagens b
    JOIN operacoes o ON o.id = b.operacao_id
    WHERE b.bipado_em::date BETWEEN p_data_inicio AND p_data_fim
      AND (p_galpao_ids         IS NULL OR o.galpao_id         = ANY(p_galpao_ids))
      AND (p_transportadora_ids IS NULL OR b.transportadora_id = ANY(p_transportadora_ids))
      AND (p_tipos_evento       IS NULL OR b.tipo_evento        = ANY(p_tipos_evento))
      AND (p_operacao_ids       IS NULL OR b.operacao_id        = ANY(p_operacao_ids))
      AND (p_rota_ids           IS NULL OR b.rota_id            = ANY(p_rota_ids))
      AND (p_colaborador_ids    IS NULL OR b.colaborador_id     = ANY(p_colaborador_ids))
      AND (p_motorista_ids      IS NULL OR b.motorista_id       = ANY(p_motorista_ids))
  ),
  limitado AS MATERIALIZED (
    SELECT * FROM base ORDER BY bipado_em DESC LIMIT 20000
  ),
  enc AS MATERIALIZED (
    SELECT g.transportadora_id, e.*
    FROM (
      SELECT transportadora_id, array_agg(DISTINCT codigo) AS codigos
      FROM limitado
      GROUP BY transportadora_id
    ) g
    CROSS JOIN LATERAL encomendas_por_codigos(g.transportadora_id, g.codigos) e
  )
  SELECT json_build_object(
    'total', (SELECT count(*) FROM base),
    'truncado', (SELECT count(*) FROM base) > 20000,
    'linhas', (
      SELECT coalesce(json_agg(json_build_object(
        'romaneio', en.romaneio,
        'data_romaneio', en.data_romaneio,
        'tipo_encomenda', t.nome,
        'tipo_evento', CASE l.tipo_evento
          WHEN 'RECEBIMENTO' THEN 'Recebimento'
          WHEN 'ENTREGA' THEN 'Entrega'
          WHEN 'DEVOLUCAO_ORIGEM' THEN 'Devolução à Origem'
          WHEN 'RETORNO' THEN 'Retorno'
          WHEN 'CONFERENCIA' THEN 'Conferência'
        END,
        'operacao', t.nome || ' · ' || (CASE l.tipo_evento
          WHEN 'RECEBIMENTO' THEN 'Recebimento'
          WHEN 'ENTREGA' THEN 'Entrega'
          WHEN 'DEVOLUCAO_ORIGEM' THEN 'Devolução à Origem'
          WHEN 'RETORNO' THEN 'Retorno'
          WHEN 'CONFERENCIA' THEN 'Conferência'
        END) || ' · ' || o.data,
        'rota', r.nome,
        'colaborador', c.nome,
        'data_hora', l.bipado_em,
        'motorista', m.nome,
        'codigo', l.codigo,
        'nr_entrega', en.nr_entrega,
        'placa', en.placa,
        'status', CASE WHEN l.override_aplicado THEN 'Override aplicado' ELSE 'OK' END,
        'motivo', l.motivo,
        'duplicado', l.duplicado
      ) ORDER BY l.bipado_em DESC), '[]')
      FROM limitado l
      JOIN operacoes o ON o.id = l.operacao_id
      JOIN transportadoras t ON t.id = l.transportadora_id
      JOIN rotas r ON r.id = l.rota_id
      JOIN colaboradores c ON c.id = l.colaborador_id
      LEFT JOIN motoristas m ON m.id = l.motorista_id
      LEFT JOIN enc en ON en.transportadora_id = l.transportadora_id AND en.codigo = l.codigo
    )
  );
$$;

REVOKE ALL ON FUNCTION dashboard_bipagens_export(DATE,DATE,UUID[],UUID[],tipo_evento[],UUID[],UUID[],UUID[],UUID[]) FROM PUBLIC;
GRANT  EXECUTE ON FUNCTION dashboard_bipagens_export(DATE,DATE,UUID[],UUID[],tipo_evento[],UUID[],UUID[],UUID[],UUID[]) TO authenticated;
