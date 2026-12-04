-- =====================================================================
-- 0009 - Gerar contas do mês copia o mês anterior
-- =====================================================================
--   * "Gerar contas do mês" passa a trazer só as contas recorrentes que
--     estavam lançadas no mês anterior. O que foi excluído de um mês não
--     volta no seguinte.
--   * Continuam entrando: contas novas (nunca lançadas, ex.: cadastradas
--     em Recorrentes) e, se o mês anterior estiver vazio, todas as
--     recorrentes ativas (regra antiga).
--   * Valores, parcelas e lembrete de conferir: iguais à 0008.
--   (Só troca a função: não cria tabela, não precisa de GRANT.)
-- =====================================================================

CREATE OR REPLACE FUNCTION public.gerar_lancamentos(p_competencia DATE)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
    v_comp           DATE := date_trunc('month', p_competencia)::DATE;
    v_total          INTEGER;
    v_anterior       DATE := (date_trunc('month', p_competencia) - INTERVAL '1 month')::DATE;
    v_tem_anterior   BOOLEAN;
BEGIN
    IF NOT public.is_membro() THEN
        RAISE EXCEPTION 'Acesso negado';
    END IF;

    SELECT EXISTS (
               SELECT 1
                 FROM public.lancamentos L
                WHERE 1 = 1
                  AND L.competencia = v_anterior
           )
      INTO v_tem_anterior;

    INSERT INTO public.lancamentos (conta_id, competencia, valor_previsto, parcela, valor_conferido)
    SELECT C.id
         , v_comp
         , COALESCE(
               CASE
                   WHEN C.origem_valor = 'juros_obra' THEN (
                        SELECT J.valor
                          FROM public.juros_obra J
                         WHERE 1 = 1
                           AND J.competencia <= v_comp
                         ORDER BY J.competencia DESC
                         LIMIT 1
                   )
                   WHEN C.tipo_valor = 'variavel' THEN (
                        SELECT L.valor_pago
                          FROM public.lancamentos L
                         WHERE 1 = 1
                           AND L.conta_id = C.id
                           AND L.competencia < v_comp
                           AND L.valor_pago IS NOT NULL
                         ORDER BY L.competencia DESC
                         LIMIT 1
                   )
               END
             , (
                   SELECT V.valor
                     FROM public.conta_valores V
                    WHERE 1 = 1
                      AND V.conta_id = C.id
                      AND V.vigente_desde <= v_comp
                    ORDER BY V.vigente_desde DESC
                    LIMIT 1
               )
             , 0
           )
         , CASE
               WHEN C.parcelas_totais IS NOT NULL THEN COALESCE(ULT.parcela, 0) + 1
           END
         , CASE
               -- Apartamento: conferido só se o juros do próprio mês já existe
               WHEN C.origem_valor = 'juros_obra' THEN EXISTS (
                        SELECT 1
                          FROM public.juros_obra J
                         WHERE 1 = 1
                           AND J.competencia = v_comp
                    )
               ELSE C.tipo_valor <> 'variavel'
           END
      FROM public.contas C
      LEFT JOIN LATERAL (
               SELECT L.parcela
                 FROM public.lancamentos L
                WHERE 1 = 1
                  AND L.conta_id = C.id
                  AND L.competencia < v_comp
                ORDER BY L.competencia DESC
                LIMIT 1
           ) ULT ON true
     WHERE 1 = 1
       AND C.ativo
       AND C.recorrente
       AND C.gera_lancamento
       AND (   C.parcelas_totais IS NULL
            OR COALESCE(ULT.parcela, 0) < C.parcelas_totais)
       AND NOT EXISTS (
               SELECT 1
                 FROM public.lancamentos L
                WHERE 1 = 1
                  AND L.conta_id = C.id
                  AND L.competencia = v_comp
           )
       -- Só o que estava no mês anterior (o que foi excluído lá não volta).
       -- Exceções: conta nova, que nunca foi lançada, e mês anterior vazio
       -- (aí vale a regra antiga: todas as recorrentes ativas).
       AND (   NOT v_tem_anterior
            OR EXISTS (
                   SELECT 1
                     FROM public.lancamentos L
                    WHERE 1 = 1
                      AND L.conta_id = C.id
                      AND L.competencia = v_anterior
               )
            OR NOT EXISTS (
                   SELECT 1
                     FROM public.lancamentos L
                    WHERE 1 = 1
                      AND L.conta_id = C.id
               )
           );

    GET DIAGNOSTICS v_total = ROW_COUNT;
    RETURN v_total;
END;
$$;
