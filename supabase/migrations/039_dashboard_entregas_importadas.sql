-- RotaScan — Dashboard: Entregas de Importação. Idempotente.
--
-- Indicadores próprios, separados de dashboard_kpis: a mesma remessa pode ter
-- sido bipada em ENTREGA, e somar as duas fontes contaria em dobro.
-- O período usa a data do romaneio (ou a da operação, se a planilha não tiver).
-- Operações inativas ficam de fora. SECURITY INVOKER: o RLS de
-- entregas_importadas avalia auth_papel() uma vez por consulta (038).

-- Linhas dentro dos filtros do Dashboard (usada pelos KPIs e pelo Excel).
-- Motorista cadastrado x nome da planilha: todas as palavras do nome aparecem,
-- ou o apelido da planilha é uma delas. Mesma regra de condicaoMotorista() em
-- src/lib/entregas-importadas/consulta.ts.
CREATE OR REPLACE FUNCTION entregas_importadas_filtradas(
  p_data_inicio        DATE,
  p_data_fim           DATE,
  p_galpao_ids         UUID[] DEFAULT NULL,
  p_transportadora_ids UUID[] DEFAULT NULL,
  p_operacao_ids       UUID[] DEFAULT NULL,
  p_colaborador_ids    UUID[] DEFAULT NULL,
  p_motorista_ids      UUID[] DEFAULT NULL
)
RETURNS SETOF entregas_importadas
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, pg_temp AS $$
  SELECT e.*
  FROM entregas_importadas e
  JOIN operacoes o ON o.id = e.operacao_id
  WHERE o.ativa
    AND coalesce(e.data_romaneio, o.data) BETWEEN p_data_inicio AND p_data_fim
    AND (p_galpao_ids         IS NULL OR e.galpao_id         = ANY(p_galpao_ids))
    AND (p_transportadora_ids IS NULL OR e.transportadora_id = ANY(p_transportadora_ids))
    AND (p_operacao_ids       IS NULL OR e.operacao_id       = ANY(p_operacao_ids))
    AND (p_colaborador_ids    IS NULL OR o.colaborador_id    = ANY(p_colaborador_ids))
    AND (p_motorista_ids      IS NULL OR EXISTS (
      SELECT 1
      FROM motoristas m
      CROSS JOIN LATERAL regexp_split_to_table(normalizar_busca(m.nome), '[^a-z0-9]+') AS p(palavra)
      WHERE m.id = ANY(p_motorista_ids) AND length(p.palavra) > 2
      GROUP BY m.id
      HAVING bool_and(e.busca_motorista LIKE '%' || p.palavra || '%')
          OR bool_or(e.busca_motorista LIKE p.palavra || ' %')
    ));
$$;

REVOKE ALL ON FUNCTION entregas_importadas_filtradas(DATE,DATE,UUID[],UUID[],UUID[],UUID[],UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION entregas_importadas_filtradas(DATE,DATE,UUID[],UUID[],UUID[],UUID[],UUID[]) TO authenticated;

CREATE OR REPLACE FUNCTION dashboard_entregas_importadas(
  p_data_inicio        DATE,
  p_data_fim           DATE,
  p_galpao_ids         UUID[] DEFAULT NULL,
  p_transportadora_ids UUID[] DEFAULT NULL,
  p_operacao_ids       UUID[] DEFAULT NULL,
  p_colaborador_ids    UUID[] DEFAULT NULL,
  p_motorista_ids      UUID[] DEFAULT NULL
)
RETURNS JSON LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, pg_temp AS $$
  WITH base AS MATERIALIZED (
    SELECT coalesce(f.data_romaneio, o.data) AS dia,
           coalesce(f.motorista, 'Sem motorista') AS motorista
    FROM entregas_importadas_filtradas(
      p_data_inicio, p_data_fim, p_galpao_ids, p_transportadora_ids,
      p_operacao_ids, p_colaborador_ids, p_motorista_ids
    ) f
    JOIN operacoes o ON o.id = f.operacao_id
  )
  SELECT json_build_object(
    'total', (SELECT count(*) FROM base),
    'por_dia', (
      SELECT coalesce(json_agg(json_build_object('dia', dia, 'total', total) ORDER BY dia), '[]')
      FROM (SELECT dia, count(*) AS total FROM base GROUP BY 1) x
    ),
    'por_motorista', (
      SELECT coalesce(json_agg(json_build_object(
        'nome', x.motorista,
        'total', x.total,
        'dias_trabalhados', x.dias,
        'media_dia', round(x.total::numeric / x.dias, 1)
      ) ORDER BY x.total DESC, x.motorista), '[]')
      FROM (
        SELECT motorista, count(*) AS total, count(DISTINCT dia) AS dias
        FROM base GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 15
      ) x
    )
  );
$$;

REVOKE ALL ON FUNCTION dashboard_entregas_importadas(DATE,DATE,UUID[],UUID[],UUID[],UUID[],UUID[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION dashboard_entregas_importadas(DATE,DATE,UUID[],UUID[],UUID[],UUID[],UUID[]) TO authenticated;
