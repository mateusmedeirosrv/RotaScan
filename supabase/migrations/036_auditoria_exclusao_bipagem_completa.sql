-- RotaScan — Auditoria: exclusão de bipagem passa a guardar a linha completa.
-- Idempotente.
--
-- Motivo: em 18/12/2026 foram excluídas 99 bipagens de Entrega e a auditoria
-- só tinha código + rota + bipagem_id (desfazer_bipagem, migration 006). Não
-- foi possível saber motorista, hora original nem operação das excluídas.
-- A exclusão de operação inteira (excluirOperacao) não registrava nada das
-- bipagens apagadas.
--
-- Agora um trigger AFTER DELETE ... FOR EACH STATEMENT em bipagens registra
-- toda exclusão, venha de onde vier (botão "Excluir bipagem", Conferência,
-- exclusão de operação, SQL manual):
--   • 1 bipagem   → tipo 'bipagem_desfeita' (mesmo tipo de antes; dados
--                   mantêm codigo/rota_id/bipagem_id e ganham os demais campos)
--   • N bipagens  → tipo 'bipagens_excluidas_lote', 1 linha com o array
--                   (evita milhares de linhas ao excluir uma operação grande)
-- dados.origem: 'desfazer_bipagem' quando veio da RPC; senão 'exclusao_direta'.
-- desfazer_bipagem deixa de inserir em auditoria (o trigger faz isso).

CREATE OR REPLACE FUNCTION auditar_exclusao_bipagens()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp AS $$
DECLARE
  v_qtd    INT;
  v_origem TEXT := coalesce(nullif(current_setting('rotascan.origem_exclusao', true), ''), 'exclusao_direta');
  v_linhas JSONB;
BEGIN
  SELECT count(*) INTO v_qtd FROM linhas_excluidas;
  IF v_qtd = 0 THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_agg(
           to_jsonb(x) - 'id' || jsonb_build_object(
             'bipagem_id',          x.id,
             'rota_nome',           r.nome,
             'motorista_nome',      m.nome,
             'colaborador_nome',    c.nome,
             'transportadora_nome', t.nome,
             'operacao_tipo',       o.tipo_evento,
             'operacao_data',       o.data,
             'operacao_status',     o.status
           )
           ORDER BY x.bipado_em
         )
    INTO v_linhas
    FROM linhas_excluidas x
    LEFT JOIN rotas           r ON r.id = x.rota_id
    LEFT JOIN motoristas      m ON m.id = x.motorista_id
    LEFT JOIN colaboradores   c ON c.id = x.colaborador_id
    LEFT JOIN transportadoras t ON t.id = x.transportadora_id
    LEFT JOIN operacoes       o ON o.id = x.operacao_id;

  IF v_qtd = 1 THEN
    INSERT INTO auditoria (tipo, descricao, usuario_id, dados)
    VALUES (
      'bipagem_desfeita',
      'Bipagem excluída.',
      auth.uid(),
      (v_linhas -> 0) || jsonb_build_object('origem', v_origem)
    );
  ELSE
    INSERT INTO auditoria (tipo, descricao, usuario_id, dados)
    VALUES (
      'bipagens_excluidas_lote',
      format('%s bipagens excluídas de uma vez.', v_qtd),
      auth.uid(),
      jsonb_build_object(
        'origem',       v_origem,
        'quantidade',   v_qtd,
        'operacao_ids', (SELECT jsonb_agg(DISTINCT operacao_id) FROM linhas_excluidas),
        'bipagens',     v_linhas
      )
    );
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION auditar_exclusao_bipagens() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_auditar_exclusao_bipagens ON bipagens;
CREATE TRIGGER trg_auditar_exclusao_bipagens
  AFTER DELETE ON bipagens
  REFERENCING OLD TABLE AS linhas_excluidas
  FOR EACH STATEMENT
  EXECUTE FUNCTION auditar_exclusao_bipagens();

-- desfazer_bipagem: mesma assinatura e comportamento; só marca a origem e
-- deixa o registro de auditoria para o trigger.
CREATE OR REPLACE FUNCTION desfazer_bipagem(p_bipagem_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY INVOKER
SET search_path = public, pg_temp AS $$
DECLARE
  v_removidas INT;
BEGIN
  PERFORM set_config('rotascan.origem_exclusao', 'desfazer_bipagem', true);

  DELETE FROM bipagens WHERE id = p_bipagem_id;
  GET DIAGNOSTICS v_removidas = ROW_COUNT;

  PERFORM set_config('rotascan.origem_exclusao', '', true);

  IF v_removidas = 0 THEN
    RAISE EXCEPTION 'Bipagem não encontrada ou sem permissão para desfazer.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION desfazer_bipagem(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION desfazer_bipagem(UUID) TO authenticated;
