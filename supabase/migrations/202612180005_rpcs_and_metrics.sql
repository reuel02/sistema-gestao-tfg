-- Funções de negócio transacionais, agregações no fuso America/Sao_Paulo e leitura segura do portal.
-- Todas as funções privilegiadas fixam search_path = '' e validam vínculo ativo de equipe.

-- ============================================================================
-- 1. MOTOS: CATÁLOGO, ESTOQUE, VENDA, ESTORNO E MÉTRICAS
-- ============================================================================

CREATE OR REPLACE FUNCTION tfg.create_bike_model(
  p_name text,
  p_description text DEFAULT NULL
)
RETURNS tfg.bike_models
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_name text := btrim(COALESCE(p_name, ''));
  v_row tfg.bike_models;
BEGIN
  IF char_length(v_name) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nome do modelo é obrigatório.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO tfg.bike_models (name, description, created_by)
  VALUES (v_name, NULLIF(btrim(COALESCE(p_description, '')), ''), v_actor)
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.update_bike_model(
  p_model_id uuid,
  p_name text,
  p_description text DEFAULT NULL
)
RETURNS tfg.bike_models
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text := btrim(COALESCE(p_name, ''));
  v_row tfg.bike_models;
BEGIN
  PERFORM tfg.require_staff();

  IF char_length(v_name) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nome do modelo é obrigatório.' USING ERRCODE = '22023';
  END IF;

  UPDATE tfg.bike_models
  SET name = v_name,
      description = NULLIF(btrim(COALESCE(p_description, '')), '')
  WHERE id = p_model_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Modelo não encontrado.' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.archive_bike_model(
  p_model_id uuid,
  p_archived boolean DEFAULT true
)
RETURNS tfg.bike_models
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row tfg.bike_models;
BEGIN
  PERFORM tfg.require_staff();

  UPDATE tfg.bike_models
  SET is_archived = COALESCE(p_archived, true)
  WHERE id = p_model_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Modelo não encontrado.' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.delete_bike_model(p_model_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM tfg.require_staff();

  IF EXISTS (SELECT 1 FROM tfg.bike_units WHERE model_id = p_model_id)
     OR EXISTS (SELECT 1 FROM tfg.bike_sales WHERE model_id_snapshot = p_model_id) THEN
    RAISE EXCEPTION 'MODEL_HAS_HISTORY: Modelo vinculado a motos ou vendas não pode ser excluído; arquive-o.'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM tfg.bike_models WHERE id = p_model_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Modelo não encontrado.' USING ERRCODE = 'P0002';
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.create_bike_color(p_name text)
RETURNS tfg.bike_colors
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_name text := btrim(COALESCE(p_name, ''));
  v_row tfg.bike_colors;
BEGIN
  IF char_length(v_name) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nome da cor é obrigatório.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO tfg.bike_colors (name, created_by)
  VALUES (v_name, v_actor)
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.update_bike_color(
  p_color_id uuid,
  p_name text
)
RETURNS tfg.bike_colors
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text := btrim(COALESCE(p_name, ''));
  v_row tfg.bike_colors;
BEGIN
  PERFORM tfg.require_staff();

  IF char_length(v_name) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nome da cor é obrigatório.' USING ERRCODE = '22023';
  END IF;

  UPDATE tfg.bike_colors
  SET name = v_name
  WHERE id = p_color_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Cor não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.archive_bike_color(
  p_color_id uuid,
  p_archived boolean DEFAULT true
)
RETURNS tfg.bike_colors
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row tfg.bike_colors;
BEGIN
  PERFORM tfg.require_staff();

  UPDATE tfg.bike_colors
  SET is_archived = COALESCE(p_archived, true)
  WHERE id = p_color_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Cor não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.delete_bike_color(p_color_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM tfg.require_staff();

  IF EXISTS (SELECT 1 FROM tfg.bike_units WHERE color_id = p_color_id)
     OR EXISTS (SELECT 1 FROM tfg.bike_sales WHERE color_id_snapshot = p_color_id) THEN
    RAISE EXCEPTION 'COLOR_HAS_HISTORY: Cor vinculada a motos ou vendas não pode ser excluída; arquive-a.'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM tfg.bike_colors WHERE id = p_color_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Cor não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.create_bike_unit(
  p_model_id uuid,
  p_color_id uuid,
  p_entry_date date,
  p_internal_code text DEFAULT NULL,
  p_chassis_number text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS tfg.bike_units
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_code text := NULLIF(upper(btrim(COALESCE(p_internal_code, ''))), '');
  v_chassis text := NULLIF(upper(regexp_replace(btrim(COALESCE(p_chassis_number, '')), '\s+', '', 'g')), '');
  v_notes text := NULLIF(btrim(COALESCE(p_notes, '')), '');
  v_model tfg.bike_models;
  v_color tfg.bike_colors;
  v_unit tfg.bike_units;
BEGIN
  IF p_entry_date IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Data de entrada é obrigatória.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_model FROM tfg.bike_models WHERE id = p_model_id;
  IF NOT FOUND OR v_model.is_archived THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Selecione um modelo ativo.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_color FROM tfg.bike_colors WHERE id = p_color_id;
  IF NOT FOUND OR v_color.is_archived THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Selecione uma cor ativa.' USING ERRCODE = '22023';
  END IF;

  IF v_code IS NULL THEN
    v_code := 'TFG-M-' || lpad(nextval('tfg.bike_internal_code_seq')::text, 4, '0');
  END IF;

  INSERT INTO tfg.bike_units (
    internal_code,
    model_id,
    color_id,
    chassis_number,
    entry_date,
    status,
    notes,
    created_by,
    updated_by
  )
  VALUES (
    v_code,
    p_model_id,
    p_color_id,
    v_chassis,
    p_entry_date,
    'available',
    v_notes,
    v_actor,
    v_actor
  )
  RETURNING * INTO v_unit;

  INSERT INTO tfg.bike_events (
    bike_unit_id,
    event_type,
    occurred_at,
    actor_id,
    summary,
    metadata
  )
  VALUES (
    v_unit.id,
    'registered',
    pg_catalog.now(),
    v_actor,
    format('Unidade %s cadastrada (%s · %s).', v_unit.internal_code, v_model.name, v_color.name),
    jsonb_build_object(
      'internal_code', v_unit.internal_code,
      'model_name', v_model.name,
      'color_name', v_color.name,
      'entry_date', p_entry_date
    )
  );

  RETURN v_unit;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.update_bike_unit(
  p_bike_unit_id uuid,
  p_internal_code text,
  p_model_id uuid,
  p_color_id uuid,
  p_entry_date date,
  p_chassis_number text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS tfg.bike_units
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_existing tfg.bike_units;
  v_updated tfg.bike_units;
  v_code text := upper(btrim(COALESCE(p_internal_code, '')));
  v_chassis text := NULLIF(upper(regexp_replace(btrim(COALESCE(p_chassis_number, '')), '\s+', '', 'g')), '');
  v_notes text := NULLIF(btrim(COALESCE(p_notes, '')), '');
  v_model tfg.bike_models;
  v_color tfg.bike_colors;
BEGIN
  SELECT * INTO v_existing
  FROM tfg.bike_units
  WHERE id = p_bike_unit_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Moto não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_existing.status = 'archived' THEN
    RAISE EXCEPTION 'ARCHIVED_RECORD: Não é possível editar uma unidade arquivada.' USING ERRCODE = 'P0001';
  END IF;

  IF char_length(v_code) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Identificador interno é obrigatório.' USING ERRCODE = '22023';
  END IF;

  IF p_entry_date IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Data de entrada é obrigatória.' USING ERRCODE = '22023';
  END IF;

  IF v_existing.status = 'sold' AND (v_existing.model_id <> p_model_id OR v_existing.color_id <> p_color_id) THEN
    RAISE EXCEPTION 'CANNOT_RECLASSIFY_SOLD_BIKE: Use o estorno de venda antes de alterar modelo ou cor de unidade vendida.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_model FROM tfg.bike_models WHERE id = p_model_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Modelo inválido.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_color FROM tfg.bike_colors WHERE id = p_color_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Cor inválida.' USING ERRCODE = '22023';
  END IF;

  UPDATE tfg.bike_units
  SET internal_code = v_code,
      model_id = p_model_id,
      color_id = p_color_id,
      chassis_number = v_chassis,
      entry_date = p_entry_date,
      notes = v_notes,
      updated_by = v_actor
  WHERE id = p_bike_unit_id
  RETURNING * INTO v_updated;

  INSERT INTO tfg.bike_events (
    bike_unit_id,
    event_type,
    occurred_at,
    actor_id,
    summary,
    metadata
  )
  VALUES (
    v_updated.id,
    'updated',
    pg_catalog.now(),
    v_actor,
    format('Cadastro da unidade %s atualizado.', v_updated.internal_code),
    jsonb_build_object(
      'internal_code', v_updated.internal_code,
      'model_name', v_model.name,
      'color_name', v_color.name
    )
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.register_bike_sale(
  p_bike_unit_id uuid,
  p_channel text,
  p_sold_at timestamptz,
  p_external_reference text DEFAULT NULL,
  p_customer_name text DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS tfg.bike_sales
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_unit tfg.bike_units;
  v_model tfg.bike_models;
  v_color tfg.bike_colors;
  v_sale tfg.bike_sales;
  v_idem text := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_ext_ref text := NULLIF(btrim(COALESCE(p_external_reference, '')), '');
  v_cust text := NULLIF(btrim(COALESCE(p_customer_name, '')), '');
  v_notes text := NULLIF(btrim(COALESCE(p_notes, '')), '');
  v_channel_label text;
BEGIN
  IF p_channel NOT IN ('mercado_livre', 'direct') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Canal de venda inválido.' USING ERRCODE = '22023';
  END IF;

  IF p_sold_at IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Data da venda é obrigatória.' USING ERRCODE = '22023';
  END IF;

  IF v_idem IS NOT NULL THEN
    SELECT * INTO v_sale FROM tfg.bike_sales WHERE idempotency_key = v_idem;
    IF FOUND THEN
      RETURN v_sale;
    END IF;
  END IF;

  -- Lock explícito na unidade impede corrida concorrente entre duas abas ou operadores.
  SELECT * INTO v_unit
  FROM tfg.bike_units
  WHERE id = p_bike_unit_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Moto não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_unit.status <> 'available' THEN
    RAISE EXCEPTION 'BIKE_NOT_AVAILABLE: Esta unidade não está disponível para venda (situação atual: %).', v_unit.status
      USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_model FROM tfg.bike_models WHERE id = v_unit.model_id;
  SELECT * INTO v_color FROM tfg.bike_colors WHERE id = v_unit.color_id;

  INSERT INTO tfg.bike_sales (
    bike_unit_id,
    channel,
    sold_at,
    external_reference,
    customer_name,
    notes,
    model_id_snapshot,
    model_name_snapshot,
    color_id_snapshot,
    color_name_snapshot,
    status,
    idempotency_key,
    created_by
  )
  VALUES (
    v_unit.id,
    p_channel,
    p_sold_at,
    v_ext_ref,
    v_cust,
    v_notes,
    v_model.id,
    v_model.name,
    v_color.id,
    v_color.name,
    'active',
    v_idem,
    v_actor
  )
  RETURNING * INTO v_sale;

  UPDATE tfg.bike_units
  SET status = 'sold',
      updated_by = v_actor
  WHERE id = v_unit.id;

  v_channel_label := CASE WHEN p_channel = 'mercado_livre' THEN 'Mercado Livre' ELSE 'Venda direta' END;

  INSERT INTO tfg.bike_events (
    bike_unit_id,
    event_type,
    occurred_at,
    actor_id,
    sale_id,
    channel,
    summary,
    metadata
  )
  VALUES (
    v_unit.id,
    'sold',
    p_sold_at,
    v_actor,
    v_sale.id,
    p_channel,
    format('Venda registrada pelo canal %s.', v_channel_label),
    jsonb_build_object(
      'external_reference', v_ext_ref,
      'customer_name', v_cust,
      'model_name_snapshot', v_model.name,
      'color_name_snapshot', v_color.name
    )
  );

  RETURN v_sale;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.reverse_bike_sale(
  p_sale_id uuid,
  p_reason text
)
RETURNS tfg.bike_sales
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_reason text := btrim(COALESCE(p_reason, ''));
  v_sale tfg.bike_sales;
  v_unit tfg.bike_units;
BEGIN
  IF char_length(v_reason) < 3 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Informe o motivo do estorno (mínimo de 3 caracteres).' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_sale
  FROM tfg.bike_sales
  WHERE id = p_sale_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Registro de venda não encontrado.' USING ERRCODE = 'P0002';
  END IF;

  IF v_sale.status <> 'active' THEN
    RAISE EXCEPTION 'SALE_ALREADY_REVERSED: Esta venda já foi estornada.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_unit
  FROM tfg.bike_units
  WHERE id = v_sale.bike_unit_id
  FOR UPDATE;

  IF v_unit.status = 'archived' THEN
    RAISE EXCEPTION 'CANNOT_RESTORE_ARCHIVED_BIKE: Unidade arquivada não pode retornar diretamente para estoque disponível.'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE tfg.bike_sales
  SET status = 'reversed',
      reversed_at = pg_catalog.now(),
      reversed_by = v_actor,
      reversal_reason = v_reason
  WHERE id = v_sale.id
  RETURNING * INTO v_sale;

  UPDATE tfg.bike_units
  SET status = 'available',
      updated_by = v_actor
  WHERE id = v_unit.id;

  INSERT INTO tfg.bike_events (
    bike_unit_id,
    event_type,
    occurred_at,
    actor_id,
    sale_id,
    channel,
    summary,
    metadata
  )
  VALUES (
    v_unit.id,
    'sale_reversed',
    pg_catalog.now(),
    v_actor,
    v_sale.id,
    v_sale.channel,
    format('Venda estornada (%s). Unidade retornou ao estoque disponível.', v_reason),
    jsonb_build_object('reversal_reason', v_reason)
  );

  RETURN v_sale;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.archive_bike_unit(
  p_bike_unit_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS tfg.bike_units
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_unit tfg.bike_units;
  v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
BEGIN
  SELECT * INTO v_unit
  FROM tfg.bike_units
  WHERE id = p_bike_unit_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Moto não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_unit.status = 'available' THEN
    RAISE EXCEPTION 'CANNOT_ARCHIVE_AVAILABLE_BIKE: Não é permitido arquivar uma moto disponível para contornar o fluxo de venda.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_unit.status = 'archived' THEN
    RAISE EXCEPTION 'ALREADY_ARCHIVED: Esta moto já está arquivada.' USING ERRCODE = 'P0001';
  END IF;

  UPDATE tfg.bike_units
  SET status = 'archived',
      archived_at = pg_catalog.now(),
      archived_by = v_actor,
      archive_reason = COALESCE(v_reason, 'Arquivamento operacional após movimentação.'),
      updated_by = v_actor
  WHERE id = v_unit.id
  RETURNING * INTO v_unit;

  INSERT INTO tfg.bike_events (
    bike_unit_id,
    event_type,
    occurred_at,
    actor_id,
    summary,
    metadata
  )
  VALUES (
    v_unit.id,
    'archived',
    pg_catalog.now(),
    v_actor,
    format('Unidade %s arquivada sem apagar movimentações.', v_unit.internal_code),
    jsonb_build_object('reason', v_unit.archive_reason)
  );

  RETURN v_unit;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.delete_bike_unit(p_bike_unit_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_unit tfg.bike_units;
BEGIN
  PERFORM tfg.require_staff();

  SELECT * INTO v_unit
  FROM tfg.bike_units
  WHERE id = p_bike_unit_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Moto não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_unit.status <> 'available' OR EXISTS (SELECT 1 FROM tfg.bike_sales WHERE bike_unit_id = v_unit.id) THEN
    RAISE EXCEPTION 'BIKE_HAS_HISTORY_CANNOT_DELETE: Motos com vendas ou histórico operacional não podem ser excluídas definitivamente; utilize o arquivamento.'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM tfg.bike_units WHERE id = v_unit.id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.get_bike_metrics(
  p_start_date date,
  p_end_date date,
  p_selected_model text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_start_ts timestamptz;
  v_end_ts timestamptz;
  v_available_stock integer;
  v_total_sold integer;
  v_ml_count integer;
  v_direct_count integer;
  v_channels jsonb;
  v_channel_leader jsonb;
  v_models jsonb;
  v_model_leader jsonb;
  v_effective_model text;
  v_colors jsonb;
  v_color_leader jsonb;
  v_top_channel_count integer;
  v_top_model_count integer;
  v_top_color_count integer;
  v_winners text[];
BEGIN
  PERFORM tfg.require_staff();

  IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Período inválido para métricas de motos.' USING ERRCODE = '22023';
  END IF;

  v_start_ts := (p_start_date::timestamp AT TIME ZONE 'America/Sao_Paulo');
  v_end_ts := ((p_end_date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo');

  SELECT count(*)::integer INTO v_available_stock
  FROM tfg.bike_units
  WHERE status = 'available';

  SELECT
    count(*)::integer,
    count(*) FILTER (WHERE channel = 'mercado_livre')::integer,
    count(*) FILTER (WHERE channel = 'direct')::integer
  INTO v_total_sold, v_ml_count, v_direct_count
  FROM tfg.bike_sales
  WHERE status = 'active'
    AND sold_at >= v_start_ts
    AND sold_at < v_end_ts;

  v_channels := jsonb_build_array(
    jsonb_build_object(
      'channel', 'mercado_livre',
      'label', 'Mercado Livre',
      'count', v_ml_count,
      'share_percent', CASE WHEN v_total_sold > 0 THEN round((v_ml_count::numeric / v_total_sold) * 100, 1) ELSE 0 END
    ),
    jsonb_build_object(
      'channel', 'direct',
      'label', 'Venda direta',
      'count', v_direct_count,
      'share_percent', CASE WHEN v_total_sold > 0 THEN round((v_direct_count::numeric / v_total_sold) * 100, 1) ELSE 0 END
    )
  );

  IF v_total_sold = 0 THEN
    v_channel_leader := jsonb_build_object('is_tie', false, 'winners', '[]'::jsonb, 'count', 0);
  ELSE
    v_top_channel_count := GREATEST(v_ml_count, v_direct_count);
    v_winners := ARRAY[]::text[];
    IF v_ml_count = v_top_channel_count THEN
      v_winners := array_append(v_winners, 'Mercado Livre');
    END IF;
    IF v_direct_count = v_top_channel_count THEN
      v_winners := array_append(v_winners, 'Venda direta');
    END IF;
    v_channel_leader := jsonb_build_object(
      'is_tie', array_length(v_winners, 1) > 1,
      'winners', to_jsonb(v_winners),
      'count', v_top_channel_count
    );
  END IF;

  WITH model_counts AS (
    SELECT
      model_name_snapshot AS model_name,
      count(*)::integer AS sold_count
    FROM tfg.bike_sales
    WHERE status = 'active'
      AND sold_at >= v_start_ts
      AND sold_at < v_end_ts
    GROUP BY model_name_snapshot
    ORDER BY sold_count DESC, model_name_snapshot ASC
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'model_name', model_name,
      'count', sold_count,
      'share_percent', CASE WHEN v_total_sold > 0 THEN round((sold_count::numeric / v_total_sold) * 100, 1) ELSE 0 END
    )
  ), '[]'::jsonb)
  INTO v_models
  FROM model_counts;

  SELECT max((item->>'count')::integer) INTO v_top_model_count
  FROM jsonb_array_elements(v_models) AS item;

  IF v_top_model_count IS NULL OR v_top_model_count = 0 THEN
    v_model_leader := jsonb_build_object('is_tie', false, 'winners', '[]'::jsonb, 'count', 0);
  ELSE
    SELECT array_agg(item->>'model_name' ORDER BY item->>'model_name')
    INTO v_winners
    FROM jsonb_array_elements(v_models) AS item
    WHERE (item->>'count')::integer = v_top_model_count;

    v_model_leader := jsonb_build_object(
      'is_tie', COALESCE(array_length(v_winners, 1), 0) > 1,
      'winners', COALESCE(to_jsonb(v_winners), '[]'::jsonb),
      'count', v_top_model_count
    );
  END IF;

  v_effective_model := NULLIF(btrim(COALESCE(p_selected_model, '')), '');
  IF v_effective_model IS NULL AND jsonb_array_length(v_models) > 0 THEN
    v_effective_model := v_models->0->>'model_name';
  END IF;

  IF v_effective_model IS NULL THEN
    v_colors := '[]'::jsonb;
    v_color_leader := jsonb_build_object('is_tie', false, 'winners', '[]'::jsonb, 'count', 0);
  ELSE
    WITH model_total AS (
      SELECT count(*)::integer AS total_for_model
      FROM tfg.bike_sales
      WHERE status = 'active'
        AND sold_at >= v_start_ts
        AND sold_at < v_end_ts
        AND model_name_snapshot = v_effective_model
    ),
    color_counts AS (
      SELECT
        color_name_snapshot AS color_name,
        count(*)::integer AS sold_count
      FROM tfg.bike_sales
      WHERE status = 'active'
        AND sold_at >= v_start_ts
        AND sold_at < v_end_ts
        AND model_name_snapshot = v_effective_model
      GROUP BY color_name_snapshot
      ORDER BY sold_count DESC, color_name_snapshot ASC
    )
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'color_name', c.color_name,
        'count', c.sold_count,
        'share_percent', CASE WHEN mt.total_for_model > 0 THEN round((c.sold_count::numeric / mt.total_for_model) * 100, 1) ELSE 0 END
      )
    ), '[]'::jsonb)
    INTO v_colors
    FROM color_counts c
    CROSS JOIN model_total mt;

    SELECT max((item->>'count')::integer) INTO v_top_color_count
    FROM jsonb_array_elements(v_colors) AS item;

    IF v_top_color_count IS NULL OR v_top_color_count = 0 THEN
      v_color_leader := jsonb_build_object('is_tie', false, 'winners', '[]'::jsonb, 'count', 0);
    ELSE
      SELECT array_agg(item->>'color_name' ORDER BY item->>'color_name')
      INTO v_winners
      FROM jsonb_array_elements(v_colors) AS item
      WHERE (item->>'count')::integer = v_top_color_count;

      v_color_leader := jsonb_build_object(
        'is_tie', COALESCE(array_length(v_winners, 1), 0) > 1,
        'winners', COALESCE(to_jsonb(v_winners), '[]'::jsonb),
        'count', v_top_color_count
      );
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'available_stock', v_available_stock,
    'total_sold', v_total_sold,
    'channels', v_channels,
    'channel_leader', v_channel_leader,
    'models', v_models,
    'model_leader', v_model_leader,
    'selected_model', v_effective_model,
    'selected_model_colors', v_colors,
    'selected_model_color_leader', v_color_leader
  );
END;
$$;

-- ============================================================================
-- 2. PEÇAS: CADASTRO, ENTRADAS, SAÍDAS, REVERSÃO, VÍNCULO OS E MÉTRICAS
-- ============================================================================

CREATE OR REPLACE FUNCTION tfg.recompute_part_balance(p_part_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT COALESCE(
    SUM(
      CASE
        WHEN status = 'active' AND direction = 'entry' THEN quantity
        WHEN status = 'active' AND direction = 'exit' THEN -quantity
        ELSE 0
      END
    ),
    0
  )::numeric(12, 3)
  FROM tfg.part_movements
  WHERE part_id = p_part_id;
$$;

CREATE OR REPLACE FUNCTION tfg.create_part(
  p_sku text,
  p_name text,
  p_unit_of_measure text,
  p_description text DEFAULT NULL,
  p_compatible_models text[] DEFAULT '{}',
  p_initial_quantity numeric DEFAULT NULL,
  p_initial_date timestamptz DEFAULT NULL,
  p_initial_notes text DEFAULT NULL
)
RETURNS tfg.parts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_sku text := upper(btrim(COALESCE(p_sku, '')));
  v_name text := btrim(COALESCE(p_name, ''));
  v_unit text := btrim(COALESCE(p_unit_of_measure, ''));
  v_desc text := NULLIF(btrim(COALESCE(p_description, '')), '');
  v_part tfg.parts;
  v_models text[];
BEGIN
  IF char_length(v_sku) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: SKU é obrigatório.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_name) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nome da peça é obrigatório.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_unit) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Unidade de medida é obrigatória.' USING ERRCODE = '22023';
  END IF;
  IF p_initial_quantity IS NOT NULL AND p_initial_quantity < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Quantidade inicial não pode ser negativa.' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(array_agg(btrim(m)) FILTER (WHERE char_length(btrim(m)) > 0), '{}')
  INTO v_models
  FROM unnest(COALESCE(p_compatible_models, '{}')) AS m;

  INSERT INTO tfg.parts (
    sku,
    name,
    unit_of_measure,
    description,
    compatible_models,
    current_balance,
    created_by,
    updated_by
  )
  VALUES (
    v_sku,
    v_name,
    v_unit,
    v_desc,
    v_models,
    0,
    v_actor,
    v_actor
  )
  RETURNING * INTO v_part;

  IF p_initial_quantity IS NOT NULL AND p_initial_quantity > 0 THEN
    INSERT INTO tfg.part_movements (
      part_id,
      direction,
      reason,
      quantity,
      unit_of_measure_snapshot,
      occurred_at,
      notes,
      status,
      created_by
    )
    VALUES (
      v_part.id,
      'entry',
      'initial_balance',
      p_initial_quantity,
      v_part.unit_of_measure,
      COALESCE(p_initial_date, pg_catalog.now()),
      COALESCE(NULLIF(btrim(COALESCE(p_initial_notes, '')), ''), 'Saldo inicial registrado no cadastro da peça.'),
      'active',
      v_actor
    );

    UPDATE tfg.parts
    SET current_balance = tfg.recompute_part_balance(v_part.id),
        updated_by = v_actor
    WHERE id = v_part.id
    RETURNING * INTO v_part;
  END IF;

  RETURN v_part;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.update_part(
  p_part_id uuid,
  p_sku text,
  p_name text,
  p_unit_of_measure text,
  p_description text DEFAULT NULL,
  p_compatible_models text[] DEFAULT '{}'
)
RETURNS tfg.parts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_existing tfg.parts;
  v_updated tfg.parts;
  v_sku text := upper(btrim(COALESCE(p_sku, '')));
  v_name text := btrim(COALESCE(p_name, ''));
  v_unit text := btrim(COALESCE(p_unit_of_measure, ''));
  v_desc text := NULLIF(btrim(COALESCE(p_description, '')), '');
  v_models text[];
BEGIN
  SELECT * INTO v_existing
  FROM tfg.parts
  WHERE id = p_part_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Peça não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF char_length(v_sku) = 0 OR char_length(v_name) = 0 OR char_length(v_unit) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: SKU, nome e unidade de medida são obrigatórios.' USING ERRCODE = '22023';
  END IF;

  IF v_existing.unit_of_measure <> v_unit
     AND EXISTS (SELECT 1 FROM tfg.part_movements WHERE part_id = p_part_id) THEN
    RAISE EXCEPTION 'CANNOT_CHANGE_UNIT_WITH_MOVEMENTS: Não é possível alterar a unidade de medida após existir histórico de movimentação.'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(array_agg(btrim(m)) FILTER (WHERE char_length(btrim(m)) > 0), '{}')
  INTO v_models
  FROM unnest(COALESCE(p_compatible_models, '{}')) AS m;

  UPDATE tfg.parts
  SET sku = v_sku,
      name = v_name,
      unit_of_measure = v_unit,
      description = v_desc,
      compatible_models = v_models,
      updated_by = v_actor
  WHERE id = p_part_id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.archive_part(
  p_part_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS tfg.parts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_part tfg.parts;
  v_balance numeric(12, 3);
  v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
BEGIN
  SELECT * INTO v_part
  FROM tfg.parts
  WHERE id = p_part_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Peça não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_part.is_archived THEN
    RAISE EXCEPTION 'ALREADY_ARCHIVED: Esta peça já está arquivada.' USING ERRCODE = 'P0001';
  END IF;

  v_balance := tfg.recompute_part_balance(v_part.id);
  IF v_balance > 0 THEN
    RAISE EXCEPTION 'PART_HAS_POSITIVE_BALANCE: Não é possível arquivar peça com saldo positivo (% %). Zere ou baixe o saldo antes de arquivar.',
      v_balance, v_part.unit_of_measure
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE tfg.parts
  SET is_archived = true,
      archived_at = pg_catalog.now(),
      archived_by = v_actor,
      archive_reason = COALESCE(v_reason, 'Arquivamento de peça sem saldo.'),
      updated_by = v_actor
  WHERE id = v_part.id
  RETURNING * INTO v_part;

  RETURN v_part;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.delete_part(p_part_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_part tfg.parts;
BEGIN
  PERFORM tfg.require_staff();

  SELECT * INTO v_part
  FROM tfg.parts
  WHERE id = p_part_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Peça não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (SELECT 1 FROM tfg.part_movements WHERE part_id = v_part.id) THEN
    RAISE EXCEPTION 'PART_HAS_HISTORY_CANNOT_DELETE: Peça com movimentações não pode ser excluída definitivamente; utilize o arquivamento após zerar o saldo.'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM tfg.parts WHERE id = v_part.id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.register_part_entry(
  p_part_id uuid,
  p_quantity numeric,
  p_occurred_at timestamptz,
  p_notes text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS tfg.part_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_part tfg.parts;
  v_movement tfg.part_movements;
  v_idem text := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_notes text := NULLIF(btrim(COALESCE(p_notes, '')), '');
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Quantidade de entrada deve ser positiva.' USING ERRCODE = '22023';
  END IF;
  IF p_occurred_at IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Data da movimentação é obrigatória.' USING ERRCODE = '22023';
  END IF;

  IF v_idem IS NOT NULL THEN
    SELECT * INTO v_movement FROM tfg.part_movements WHERE idempotency_key = v_idem;
    IF FOUND THEN
      RETURN v_movement;
    END IF;
  END IF;

  SELECT * INTO v_part
  FROM tfg.parts
  WHERE id = p_part_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Peça não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_part.is_archived THEN
    RAISE EXCEPTION 'ARCHIVED_RECORD: Não é possível registrar entrada em peça arquivada.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO tfg.part_movements (
    part_id,
    direction,
    reason,
    quantity,
    unit_of_measure_snapshot,
    occurred_at,
    notes,
    status,
    idempotency_key,
    created_by
  )
  VALUES (
    v_part.id,
    'entry',
    'purchase',
    p_quantity,
    v_part.unit_of_measure,
    p_occurred_at,
    v_notes,
    'active',
    v_idem,
    v_actor
  )
  RETURNING * INTO v_movement;

  UPDATE tfg.parts
  SET current_balance = tfg.recompute_part_balance(v_part.id),
      updated_by = v_actor
  WHERE id = v_part.id;

  RETURN v_movement;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.register_part_exit(
  p_part_id uuid,
  p_quantity numeric,
  p_reason text,
  p_occurred_at timestamptz,
  p_service_order_id uuid DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS tfg.part_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_part tfg.parts;
  v_movement tfg.part_movements;
  v_balance numeric(12, 3);
  v_idem text := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_notes text := NULLIF(btrim(COALESCE(p_notes, '')), '');
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Quantidade de saída deve ser positiva.' USING ERRCODE = '22023';
  END IF;
  IF p_reason NOT IN ('maintenance', 'sale') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Motivo de saída deve ser Manutenção ou Venda.' USING ERRCODE = '22023';
  END IF;
  IF p_occurred_at IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Data da movimentação é obrigatória.' USING ERRCODE = '22023';
  END IF;
  IF p_service_order_id IS NOT NULL AND p_reason <> 'maintenance' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Vínculo com OS é permitido apenas para saídas por manutenção.' USING ERRCODE = '22023';
  END IF;

  IF v_idem IS NOT NULL THEN
    SELECT * INTO v_movement FROM tfg.part_movements WHERE idempotency_key = v_idem;
    IF FOUND THEN
      RETURN v_movement;
    END IF;
  END IF;

  -- Lock na peça serializa saídas concorrentes para impedir saldo negativo.
  SELECT * INTO v_part
  FROM tfg.parts
  WHERE id = p_part_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Peça não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_part.is_archived THEN
    RAISE EXCEPTION 'ARCHIVED_RECORD: Não é possível registrar saída em peça arquivada.' USING ERRCODE = 'P0001';
  END IF;

  IF p_service_order_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tfg.service_orders WHERE id = p_service_order_id
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND: Ordem de serviço informada não foi encontrada.' USING ERRCODE = 'P0002';
  END IF;

  v_balance := tfg.recompute_part_balance(v_part.id);
  IF v_balance < p_quantity THEN
    RAISE EXCEPTION 'INSUFFICIENT_PART_STOCK: Saldo insuficiente (disponível: % %, solicitado: % %).',
      v_balance, v_part.unit_of_measure, p_quantity, v_part.unit_of_measure
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO tfg.part_movements (
    part_id,
    direction,
    reason,
    quantity,
    unit_of_measure_snapshot,
    occurred_at,
    service_order_id,
    notes,
    status,
    idempotency_key,
    created_by
  )
  VALUES (
    v_part.id,
    'exit',
    p_reason,
    p_quantity,
    v_part.unit_of_measure,
    p_occurred_at,
    p_service_order_id,
    v_notes,
    'active',
    v_idem,
    v_actor
  )
  RETURNING * INTO v_movement;

  UPDATE tfg.parts
  SET current_balance = tfg.recompute_part_balance(v_part.id),
      updated_by = v_actor
  WHERE id = v_part.id;

  RETURN v_movement;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.reverse_part_movement(
  p_movement_id uuid,
  p_reason text
)
RETURNS tfg.part_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_reason text := btrim(COALESCE(p_reason, ''));
  v_movement tfg.part_movements;
  v_part tfg.parts;
  v_projected_balance numeric(12, 3);
BEGIN
  IF char_length(v_reason) < 3 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Informe o motivo da reversão (mínimo de 3 caracteres).' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_movement
  FROM tfg.part_movements
  WHERE id = p_movement_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Movimentação não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_movement.status <> 'active' THEN
    RAISE EXCEPTION 'MOVEMENT_ALREADY_REVERSED: Esta movimentação já foi revertida.' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO v_part
  FROM tfg.parts
  WHERE id = v_movement.part_id
  FOR UPDATE;

  v_projected_balance := tfg.recompute_part_balance(v_part.id)
    + CASE WHEN v_movement.direction = 'entry' THEN -v_movement.quantity ELSE v_movement.quantity END;

  IF v_projected_balance < 0 THEN
    RAISE EXCEPTION 'REVERSAL_WOULD_CREATE_NEGATIVE_STOCK: Reverter esta entrada deixaria o saldo negativo (% %). Reverta ou ajuste as saídas primeiro.',
      v_projected_balance, v_part.unit_of_measure
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE tfg.part_movements
  SET status = 'reversed',
      reversed_at = pg_catalog.now(),
      reversed_by = v_actor,
      reversal_reason = v_reason
  WHERE id = v_movement.id
  RETURNING * INTO v_movement;

  UPDATE tfg.parts
  SET current_balance = tfg.recompute_part_balance(v_part.id),
      updated_by = v_actor
  WHERE id = v_part.id;

  RETURN v_movement;
END;
$$;

-- Apenas vincula ou desvincula uma saída de manutenção existente a uma OS, sem gerar nova baixa.
CREATE OR REPLACE FUNCTION tfg.link_part_movement_to_os(
  p_movement_id uuid,
  p_service_order_id uuid DEFAULT NULL
)
RETURNS tfg.part_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_movement tfg.part_movements;
BEGIN
  PERFORM tfg.require_staff();

  SELECT * INTO v_movement
  FROM tfg.part_movements
  WHERE id = p_movement_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Movimentação não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_movement.status <> 'active' OR v_movement.direction <> 'exit' OR v_movement.reason <> 'maintenance' THEN
    RAISE EXCEPTION 'INVALID_LINK_TARGET: Apenas saídas ativas por manutenção podem ser vinculadas a uma OS.'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_service_order_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM tfg.service_orders WHERE id = p_service_order_id
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND: Ordem de serviço não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE tfg.part_movements
  SET service_order_id = p_service_order_id
  WHERE id = v_movement.id
  RETURNING * INTO v_movement;

  RETURN v_movement;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.get_part_metrics(
  p_start_date date,
  p_end_date date
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_start_ts timestamptz;
  v_end_ts timestamptz;
  v_movement_counts jsonb;
  v_totals_by_unit jsonb;
  v_top_parts jsonb;
BEGIN
  PERFORM tfg.require_staff();

  IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Período inválido para métricas de peças.' USING ERRCODE = '22023';
  END IF;

  v_start_ts := (p_start_date::timestamp AT TIME ZONE 'America/Sao_Paulo');
  v_end_ts := ((p_end_date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo');

  SELECT jsonb_build_object(
    'total_exits', count(*)::integer,
    'maintenance_exits', count(*) FILTER (WHERE reason = 'maintenance')::integer,
    'sale_exits', count(*) FILTER (WHERE reason = 'sale')::integer
  )
  INTO v_movement_counts
  FROM tfg.part_movements
  WHERE status = 'active'
    AND direction = 'exit'
    AND occurred_at >= v_start_ts
    AND occurred_at < v_end_ts;

  -- Agrupa por unidade de medida para jamais somar grandezas incompatíveis.
  WITH unit_agg AS (
    SELECT
      unit_of_measure_snapshot AS unit_of_measure,
      COALESCE(SUM(quantity) FILTER (WHERE reason = 'maintenance'), 0)::numeric(12, 3) AS maintenance_quantity,
      COALESCE(SUM(quantity) FILTER (WHERE reason = 'sale'), 0)::numeric(12, 3) AS sale_quantity,
      COALESCE(SUM(quantity), 0)::numeric(12, 3) AS total_quantity,
      count(*) FILTER (WHERE reason = 'maintenance')::integer AS maintenance_count,
      count(*) FILTER (WHERE reason = 'sale')::integer AS sale_count,
      count(*)::integer AS movement_count
    FROM tfg.part_movements
    WHERE status = 'active'
      AND direction = 'exit'
      AND occurred_at >= v_start_ts
      AND occurred_at < v_end_ts
    GROUP BY unit_of_measure_snapshot
    ORDER BY movement_count DESC, unit_of_measure_snapshot ASC
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(unit_agg)), '[]'::jsonb)
  INTO v_totals_by_unit
  FROM unit_agg;

  WITH part_agg AS (
    SELECT
      p.id AS part_id,
      p.sku,
      p.name,
      p.unit_of_measure,
      COALESCE(SUM(m.quantity) FILTER (WHERE m.reason = 'maintenance'), 0)::numeric(12, 3) AS maintenance_quantity,
      COALESCE(SUM(m.quantity) FILTER (WHERE m.reason = 'sale'), 0)::numeric(12, 3) AS sale_quantity,
      COALESCE(SUM(m.quantity), 0)::numeric(12, 3) AS total_quantity,
      count(*) FILTER (WHERE m.reason = 'maintenance')::integer AS maintenance_count,
      count(*) FILTER (WHERE m.reason = 'sale')::integer AS sale_count,
      count(*)::integer AS total_count
    FROM tfg.part_movements m
    JOIN tfg.parts p ON p.id = m.part_id
    WHERE m.status = 'active'
      AND m.direction = 'exit'
      AND m.occurred_at >= v_start_ts
      AND m.occurred_at < v_end_ts
    GROUP BY p.id, p.sku, p.name, p.unit_of_measure
    ORDER BY total_quantity DESC, total_count DESC, p.name ASC
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(part_agg)), '[]'::jsonb)
  INTO v_top_parts
  FROM part_agg;

  RETURN jsonb_build_object(
    'movement_counts', v_movement_counts,
    'totals_by_unit', v_totals_by_unit,
    'top_parts', v_top_parts
  );
END;
$$;

-- ============================================================================
-- 3. OFICINA: ORDENS DE SERVIÇO, FOTOS PRIVADAS, STATUS E PORTAL
-- ============================================================================

CREATE OR REPLACE FUNCTION tfg.generate_raw_portal_token()
RETURNS text
LANGUAGE sql
SET search_path = ''
AS $$
  SELECT replace(replace(replace(encode(extensions.gen_random_bytes(32), 'base64'), '+', '-'), '/', '_'), '=', '');
$$;

CREATE OR REPLACE FUNCTION tfg.hash_portal_token(p_raw_token text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT encode(extensions.digest(pg_catalog.convert_to(p_raw_token, 'UTF8'), 'sha256'), 'hex');
$$;

CREATE OR REPLACE FUNCTION tfg.create_service_order(
  p_customer_name text,
  p_customer_phone_raw text,
  p_customer_phone_e164 text,
  p_bike_condition text,
  p_bike_model text,
  p_bike_color text,
  p_odometer_km integer,
  p_service_description text,
  p_budget_amount numeric DEFAULT NULL,
  p_deadline_days integer DEFAULT NULL,
  p_priority text DEFAULT NULL,
  p_internal_notes text DEFAULT NULL,
  p_photos jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_customer_name text := btrim(regexp_replace(COALESCE(p_customer_name, ''), '\s+', ' ', 'g'));
  v_phone_raw text := btrim(COALESCE(p_customer_phone_raw, ''));
  v_phone_e164 text := btrim(COALESCE(p_customer_phone_e164, ''));
  v_condition text := btrim(COALESCE(p_bike_condition, ''));
  v_model text := btrim(COALESCE(p_bike_model, ''));
  v_color text := btrim(COALESCE(p_bike_color, ''));
  v_description text := btrim(COALESCE(p_service_description, ''));
  v_priority text := NULLIF(btrim(COALESCE(p_priority, '')), '');
  v_internal_notes text := NULLIF(btrim(COALESCE(p_internal_notes, '')), '');
  v_photo jsonb;
  v_photo_count integer;
  v_idx integer := 0;
  v_storage_path text;
  v_file_name text;
  v_mime text;
  v_size integer;
  v_order_number text;
  v_os tfg.service_orders;
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz;
  v_year text;
BEGIN
  IF char_length(v_customer_name) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nome do cliente é obrigatório.' USING ERRCODE = '22023';
  END IF;
  IF v_phone_e164 !~ '^\+[1-9][0-9]{7,14}$' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Telefone inválido. Use DDD e número válidos.' USING ERRCODE = '22023';
  END IF;
  IF char_length(v_condition) = 0 OR char_length(v_model) = 0 OR char_length(v_color) = 0 OR char_length(v_description) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Estado da moto, modelo, cor e descrição do serviço são obrigatórios.' USING ERRCODE = '22023';
  END IF;
  IF p_odometer_km IS NULL OR p_odometer_km < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Odômetro deve ser zero ou positivo.' USING ERRCODE = '22023';
  END IF;
  IF p_budget_amount IS NOT NULL AND p_budget_amount < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Orçamento não pode ser negativo.' USING ERRCODE = '22023';
  END IF;
  IF p_deadline_days IS NOT NULL AND p_deadline_days < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Prazo em dias deve ser zero ou positivo.' USING ERRCODE = '22023';
  END IF;
  IF v_priority IS NOT NULL AND v_priority NOT IN ('low', 'medium', 'high', 'urgent') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Prioridade inválida.' USING ERRCODE = '22023';
  END IF;

  IF p_photos IS NULL OR jsonb_typeof(p_photos) <> 'array' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Fotos de entrada devem ser enviadas como lista.' USING ERRCODE = '22023';
  END IF;

  v_photo_count := jsonb_array_length(p_photos);
  IF v_photo_count < 1 OR v_photo_count > 8 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Exija entre 1 e 8 fotos de entrada.' USING ERRCODE = '22023';
  END IF;

  v_year := to_char(pg_catalog.now() AT TIME ZONE 'America/Sao_Paulo', 'YYYY');
  v_order_number := 'OS-' || v_year || '-' || lpad(nextval('tfg.service_order_number_seq')::text, 4, '0');

  INSERT INTO tfg.service_orders (
    order_number,
    customer_name,
    customer_phone_raw,
    customer_phone_e164,
    bike_condition,
    bike_model,
    bike_color,
    odometer_km,
    service_description,
    budget_amount,
    deadline_days,
    priority,
    internal_notes,
    status,
    opened_by,
    updated_by
  )
  VALUES (
    v_order_number,
    v_customer_name,
    v_phone_raw,
    v_phone_e164,
    v_condition,
    v_model,
    v_color,
    p_odometer_km,
    v_description,
    p_budget_amount,
    p_deadline_days,
    v_priority,
    v_internal_notes,
    'new',
    v_actor,
    v_actor
  )
  RETURNING * INTO v_os;

  FOR v_photo IN SELECT * FROM jsonb_array_elements(p_photos)
  LOOP
    v_idx := v_idx + 1;
    v_storage_path := btrim(COALESCE(v_photo->>'storage_path', ''));
    v_file_name := btrim(COALESCE(v_photo->>'file_name', ''));
    v_mime := btrim(COALESCE(v_photo->>'mime_type', ''));
    v_size := COALESCE((v_photo->>'size_bytes')::integer, 0);

    IF v_mime NOT IN ('image/jpeg', 'image/png', 'image/webp') OR v_size <= 0 OR v_size > 8388608 THEN
      RAISE EXCEPTION 'VALIDATION_ERROR: Foto "%" inválida (aceito JPEG, PNG ou WebP até 8 MB).', v_file_name
        USING ERRCODE = '22023';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM storage.objects o
      WHERE o.bucket_id = 'os-entry-photos'
        AND o.name = v_storage_path
    ) THEN
      RAISE EXCEPTION 'PHOTO_UPLOAD_MISSING: Arquivo "%" não encontrado no armazenamento privado. Reenvie a foto.', v_file_name
        USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO tfg.service_order_photos (
      service_order_id,
      storage_path,
      file_name,
      mime_type,
      size_bytes,
      display_order,
      uploaded_by
    )
    VALUES (
      v_os.id,
      v_storage_path,
      v_file_name,
      v_mime,
      v_size,
      v_idx,
      v_actor
    );
  END LOOP;

  INSERT INTO tfg.service_order_status_events (
    service_order_id,
    from_status,
    to_status,
    public_note,
    internal_note,
    occurred_at,
    actor_id
  )
  VALUES (
    v_os.id,
    NULL,
    'new',
    'Ordem de serviço aberta na oficina TFG Imports.',
    NULL,
    v_os.opened_at,
    v_actor
  );

  v_raw_token := tfg.generate_raw_portal_token();
  v_token_hash := tfg.hash_portal_token(v_raw_token);
  v_expires_at := pg_catalog.now() + interval '30 days';

  INSERT INTO tfg.service_order_portal_tokens (
    service_order_id,
    token_hash,
    expires_at,
    created_by
  )
  VALUES (
    v_os.id,
    v_token_hash,
    v_expires_at,
    v_actor
  );

  RETURN jsonb_build_object(
    'service_order_id', v_os.id,
    'order_number', v_os.order_number,
    'initial_portal_token', v_raw_token,
    'portal_expires_at', v_expires_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION tfg.update_service_order(
  p_service_order_id uuid,
  p_customer_name text,
  p_customer_phone_raw text,
  p_customer_phone_e164 text,
  p_bike_condition text,
  p_bike_model text,
  p_bike_color text,
  p_odometer_km integer,
  p_service_description text,
  p_budget_amount numeric DEFAULT NULL,
  p_deadline_days integer DEFAULT NULL,
  p_priority text DEFAULT NULL,
  p_internal_notes text DEFAULT NULL
)
RETURNS tfg.service_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_existing tfg.service_orders;
  v_updated tfg.service_orders;
  v_customer_name text := btrim(regexp_replace(COALESCE(p_customer_name, ''), '\s+', ' ', 'g'));
  v_phone_raw text := btrim(COALESCE(p_customer_phone_raw, ''));
  v_phone_e164 text := btrim(COALESCE(p_customer_phone_e164, ''));
  v_condition text := btrim(COALESCE(p_bike_condition, ''));
  v_model text := btrim(COALESCE(p_bike_model, ''));
  v_color text := btrim(COALESCE(p_bike_color, ''));
  v_description text := btrim(COALESCE(p_service_description, ''));
  v_priority text := NULLIF(btrim(COALESCE(p_priority, '')), '');
  v_internal_notes text := NULLIF(btrim(COALESCE(p_internal_notes, '')), '');
BEGIN
  SELECT * INTO v_existing
  FROM tfg.service_orders
  WHERE id = p_service_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ordem de serviço não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF char_length(v_customer_name) = 0 OR char_length(v_condition) = 0 OR char_length(v_model) = 0 OR char_length(v_color) = 0 OR char_length(v_description) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Campos obrigatórios da OS não podem ficar vazios.' USING ERRCODE = '22023';
  END IF;
  IF v_phone_e164 !~ '^\+[1-9][0-9]{7,14}$' THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Telefone inválido.' USING ERRCODE = '22023';
  END IF;
  IF p_odometer_km IS NULL OR p_odometer_km < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Odômetro deve ser zero ou positivo.' USING ERRCODE = '22023';
  END IF;
  IF p_budget_amount IS NOT NULL AND p_budget_amount < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Orçamento não pode ser negativo.' USING ERRCODE = '22023';
  END IF;
  IF p_deadline_days IS NOT NULL AND p_deadline_days < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Prazo em dias deve ser zero ou positivo.' USING ERRCODE = '22023';
  END IF;
  IF v_priority IS NOT NULL AND v_priority NOT IN ('low', 'medium', 'high', 'urgent') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Prioridade inválida.' USING ERRCODE = '22023';
  END IF;

  UPDATE tfg.service_orders
  SET customer_name = v_customer_name,
      customer_phone_raw = v_phone_raw,
      customer_phone_e164 = v_phone_e164,
      bike_condition = v_condition,
      bike_model = v_model,
      bike_color = v_color,
      odometer_km = p_odometer_km,
      service_description = v_description,
      budget_amount = p_budget_amount,
      deadline_days = p_deadline_days,
      priority = v_priority,
      internal_notes = v_internal_notes,
      updated_by = v_actor
  WHERE id = v_existing.id
  RETURNING * INTO v_updated;

  IF COALESCE(v_existing.priority, '') <> COALESCE(v_updated.priority, '') THEN
    INSERT INTO tfg.service_order_audit_logs (
      service_order_id,
      action,
      summary,
      changes,
      actor_id
    )
    VALUES (
      v_updated.id,
      'priority_changed',
      format('Prioridade alterada de "%s" para "%s".', COALESCE(v_existing.priority, 'Sem prioridade'), COALESCE(v_updated.priority, 'Sem prioridade')),
      jsonb_build_object('from', v_existing.priority, 'to', v_updated.priority),
      v_actor
    );
  END IF;

  INSERT INTO tfg.service_order_audit_logs (
    service_order_id,
    action,
    summary,
    changes,
    actor_id
  )
  VALUES (
    v_updated.id,
    'edited',
    'Informações da ordem de serviço atualizadas.',
    jsonb_build_object(
      'customer_phone_changed', v_existing.customer_phone_e164 <> v_updated.customer_phone_e164,
      'odometer_km', v_updated.odometer_km,
      'budget_amount', v_updated.budget_amount,
      'deadline_days', v_updated.deadline_days
    ),
    v_actor
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.add_service_order_photo(
  p_service_order_id uuid,
  p_storage_path text,
  p_file_name text,
  p_mime_type text,
  p_size_bytes integer
)
RETURNS tfg.service_order_photos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_os tfg.service_orders;
  v_current_count integer;
  v_next_order integer;
  v_photo tfg.service_order_photos;
  v_storage_path text := btrim(COALESCE(p_storage_path, ''));
  v_file_name text := btrim(COALESCE(p_file_name, ''));
BEGIN
  SELECT * INTO v_os
  FROM tfg.service_orders
  WHERE id = p_service_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ordem de serviço não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*)::integer, COALESCE(max(display_order), 0) + 1
  INTO v_current_count, v_next_order
  FROM tfg.service_order_photos
  WHERE service_order_id = p_service_order_id;

  IF v_current_count >= 8 THEN
    RAISE EXCEPTION 'PHOTO_LIMIT_REACHED: Limite máximo de 8 fotos por OS atingido.' USING ERRCODE = 'P0001';
  END IF;

  IF p_mime_type NOT IN ('image/jpeg', 'image/png', 'image/webp') OR p_size_bytes <= 0 OR p_size_bytes > 8388608 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Foto inválida (use JPEG, PNG ou WebP até 8 MB).' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects o
    WHERE o.bucket_id = 'os-entry-photos'
      AND o.name = v_storage_path
  ) THEN
    RAISE EXCEPTION 'PHOTO_UPLOAD_MISSING: Arquivo não encontrado no armazenamento privado.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO tfg.service_order_photos (
    service_order_id,
    storage_path,
    file_name,
    mime_type,
    size_bytes,
    display_order,
    uploaded_by
  )
  VALUES (
    p_service_order_id,
    v_storage_path,
    v_file_name,
    p_mime_type,
    p_size_bytes,
    v_next_order,
    v_actor
  )
  RETURNING * INTO v_photo;

  INSERT INTO tfg.service_order_audit_logs (
    service_order_id,
    action,
    summary,
    changes,
    actor_id
  )
  VALUES (
    p_service_order_id,
    'photo_added',
    format('Foto "%s" adicionada à OS.', v_file_name),
    jsonb_build_object('photo_id', v_photo.id, 'file_name', v_file_name),
    v_actor
  );

  RETURN v_photo;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.remove_service_order_photo(p_photo_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_photo tfg.service_order_photos;
  v_total integer;
BEGIN
  SELECT * INTO v_photo
  FROM tfg.service_order_photos
  WHERE id = p_photo_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Foto não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  PERFORM 1 FROM tfg.service_orders WHERE id = v_photo.service_order_id FOR UPDATE;

  SELECT count(*)::integer INTO v_total
  FROM tfg.service_order_photos
  WHERE service_order_id = v_photo.service_order_id;

  IF v_total <= 1 THEN
    RAISE EXCEPTION 'MIN_ONE_PHOTO_REQUIRED: A ordem de serviço deve manter pelo menos uma foto de entrada.'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM tfg.service_order_photos WHERE id = v_photo.id;

  INSERT INTO tfg.service_order_audit_logs (
    service_order_id,
    action,
    summary,
    changes,
    actor_id
  )
  VALUES (
    v_photo.service_order_id,
    'photo_removed',
    format('Foto "%s" removida da OS.', v_photo.file_name),
    jsonb_build_object('photo_id', v_photo.id, 'file_name', v_photo.file_name),
    v_actor
  );

  RETURN v_photo.storage_path;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.transition_service_order_status(
  p_service_order_id uuid,
  p_target_status text,
  p_public_note text DEFAULT NULL,
  p_internal_note text DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL
)
RETURNS tfg.service_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_os tfg.service_orders;
  v_idem text := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_pub text := NULLIF(btrim(COALESCE(p_public_note, '')), '');
  v_int text := NULLIF(btrim(COALESCE(p_internal_note, '')), '');
  v_existing_event tfg.service_order_status_events;
BEGIN
  IF p_target_status NOT IN ('in_progress', 'completed') THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Status de destino inválido.' USING ERRCODE = '22023';
  END IF;

  IF v_idem IS NOT NULL THEN
    SELECT * INTO v_existing_event FROM tfg.service_order_status_events WHERE idempotency_key = v_idem;
    IF FOUND THEN
      SELECT * INTO v_os FROM tfg.service_orders WHERE id = v_existing_event.service_order_id;
      RETURN v_os;
    END IF;
  END IF;

  SELECT * INTO v_os
  FROM tfg.service_orders
  WHERE id = p_service_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ordem de serviço não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  IF v_os.status = 'completed' THEN
    RAISE EXCEPTION 'SERVICE_ORDER_ALREADY_COMPLETED: Esta OS já foi finalizada e não pode ser reaberta ou finalizada novamente.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_os.status = 'new' AND p_target_status <> 'in_progress' THEN
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: A OS deve passar para "Em atendimento" antes de ser finalizada.'
      USING ERRCODE = 'P0001';
  END IF;

  IF v_os.status = 'in_progress' AND p_target_status <> 'completed' THEN
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: A OS já está em atendimento.'
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE tfg.service_orders
  SET status = p_target_status,
      completed_at = CASE WHEN p_target_status = 'completed' THEN pg_catalog.now() ELSE NULL END,
      completed_by = CASE WHEN p_target_status = 'completed' THEN v_actor ELSE NULL END,
      updated_by = v_actor
  WHERE id = v_os.id
  RETURNING * INTO v_os;

  INSERT INTO tfg.service_order_status_events (
    service_order_id,
    from_status,
    to_status,
    public_note,
    internal_note,
    occurred_at,
    actor_id,
    idempotency_key
  )
  VALUES (
    v_os.id,
    CASE WHEN p_target_status = 'in_progress' THEN 'new' ELSE 'in_progress' END,
    p_target_status,
    v_pub,
    v_int,
    pg_catalog.now(),
    v_actor,
    v_idem
  );

  RETURN v_os;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.issue_portal_token(
  p_service_order_id uuid,
  p_ttl_days integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_os tfg.service_orders;
  v_ttl integer := GREATEST(1, LEAST(90, COALESCE(p_ttl_days, 30)));
  v_raw_token text;
  v_token_hash text;
  v_expires_at timestamptz;
  v_token_row tfg.service_order_portal_tokens;
BEGIN
  SELECT * INTO v_os
  FROM tfg.service_orders
  WHERE id = p_service_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ordem de serviço não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE tfg.service_order_portal_tokens
  SET revoked_at = pg_catalog.now(),
      revoked_by = v_actor
  WHERE service_order_id = v_os.id
    AND revoked_at IS NULL;

  v_raw_token := tfg.generate_raw_portal_token();
  v_token_hash := tfg.hash_portal_token(v_raw_token);
  v_expires_at := pg_catalog.now() + make_interval(days => v_ttl);

  INSERT INTO tfg.service_order_portal_tokens (
    service_order_id,
    token_hash,
    expires_at,
    created_by
  )
  VALUES (
    v_os.id,
    v_token_hash,
    v_expires_at,
    v_actor
  )
  RETURNING * INTO v_token_row;

  INSERT INTO tfg.service_order_audit_logs (
    service_order_id,
    action,
    summary,
    changes,
    actor_id
  )
  VALUES (
    v_os.id,
    'portal_token_issued',
    format('Novo link privado do portal gerado (validade de %s dias).', v_ttl),
    jsonb_build_object('token_id', v_token_row.id, 'expires_at', v_expires_at),
    v_actor
  );

  RETURN jsonb_build_object(
    'token_id', v_token_row.id,
    'raw_token', v_raw_token,
    'expires_at', v_expires_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION tfg.revoke_portal_token(p_service_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := tfg.require_staff();
  v_revoked_count integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM tfg.service_orders WHERE id = p_service_order_id) THEN
    RAISE EXCEPTION 'NOT_FOUND: Ordem de serviço não encontrada.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE tfg.service_order_portal_tokens
  SET revoked_at = pg_catalog.now(),
      revoked_by = v_actor
  WHERE service_order_id = p_service_order_id
    AND revoked_at IS NULL;

  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

  IF v_revoked_count > 0 THEN
    INSERT INTO tfg.service_order_audit_logs (
      service_order_id,
      action,
      summary,
      actor_id
    )
    VALUES (
      p_service_order_id,
      'portal_token_revoked',
      'Link privado do portal revogado pela equipe.',
      v_actor
    );
  END IF;

  RETURN v_revoked_count > 0;
END;
$$;

CREATE OR REPLACE FUNCTION tfg.list_orphan_staging_photos(p_older_than_hours integer DEFAULT 24)
RETURNS TABLE (storage_path text, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM tfg.require_staff();

  RETURN QUERY
  SELECT o.name, o.created_at
  FROM storage.objects o
  WHERE o.bucket_id = 'os-entry-photos'
    AND o.name LIKE 'staging/%'
    AND o.created_at < pg_catalog.now() - make_interval(hours => GREATEST(1, COALESCE(p_older_than_hours, 24)))
    AND NOT EXISTS (
      SELECT 1 FROM tfg.service_order_photos p WHERE p.storage_path = o.name
    )
  ORDER BY o.created_at ASC
  LIMIT 200;
END;
$$;

-- ============================================================================
-- 4. VISÃO GERAL (SALDOS ATUAIS) E ENDPOINT PÚBLICO DO PORTAL (SERVICE_ROLE ONLY)
-- ============================================================================

CREATE OR REPLACE FUNCTION tfg.get_dashboard_snapshot()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM tfg.require_staff();

  RETURN jsonb_build_object(
    'available_bikes', (SELECT count(*)::integer FROM tfg.bike_units WHERE status = 'available'),
    'sold_bikes_total', (SELECT count(*)::integer FROM tfg.bike_units WHERE status = 'sold'),
    'active_parts', (SELECT count(*)::integer FROM tfg.parts WHERE is_archived = false),
    'zero_balance_parts', (SELECT count(*)::integer FROM tfg.parts WHERE is_archived = false AND current_balance = 0),
    'open_service_orders', (SELECT count(*)::integer FROM tfg.service_orders WHERE status IN ('new', 'in_progress')),
    'new_service_orders', (SELECT count(*)::integer FROM tfg.service_orders WHERE status = 'new'),
    'in_progress_service_orders', (SELECT count(*)::integer FROM tfg.service_orders WHERE status = 'in_progress'),
    'urgent_open_service_orders', (SELECT count(*)::integer FROM tfg.service_orders WHERE status IN ('new', 'in_progress') AND priority = 'urgent')
  );
END;
$$;

-- Rate limiting por janela de 60 segundos para o portal público.
CREATE OR REPLACE FUNCTION tfg.check_portal_rate_limit(
  p_key_hash text,
  p_limit integer DEFAULT 60,
  p_window_seconds integer DEFAULT 60
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_window timestamptz;
  v_count integer;
  v_limit integer := GREATEST(1, COALESCE(p_limit, 60));
  v_window_sec integer := GREATEST(10, COALESCE(p_window_seconds, 60));
BEGIN
  v_window := to_timestamp(floor(extract(epoch FROM pg_catalog.now()) / v_window_sec) * v_window_sec);

  DELETE FROM tfg.portal_rate_limits
  WHERE window_start < v_window - interval '10 minutes';

  INSERT INTO tfg.portal_rate_limits (key_hash, window_start, request_count)
  VALUES (p_key_hash, v_window, 1)
  ON CONFLICT (key_hash, window_start)
  DO UPDATE SET request_count = tfg.portal_rate_limits.request_count + 1
  RETURNING request_count INTO v_count;

  RETURN jsonb_build_object(
    'allowed', v_count <= v_limit,
    'remaining', GREATEST(0, v_limit - v_count),
    'retry_after_seconds', v_window_sec
  );
END;
$$;

-- Projeção pública estrita da OS por hash do token. Nunca expõe nome completo, telefone, fotos, valores, prioridade, peças ou notas internas.
CREATE OR REPLACE FUNCTION tfg.get_public_service_order_by_token_hash(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_token tfg.service_order_portal_tokens;
  v_os tfg.service_orders;
  v_timeline jsonb;
  v_last_updated timestamptz;
BEGIN
  IF p_token_hash IS NULL OR p_token_hash !~ '^[a-f0-9]{64}$' THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT * INTO v_token
  FROM tfg.service_order_portal_tokens
  WHERE token_hash = p_token_hash
    AND revoked_at IS NULL
    AND expires_at > pg_catalog.now()
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  UPDATE tfg.service_order_portal_tokens
  SET last_accessed_at = pg_catalog.now()
  WHERE id = v_token.id;

  SELECT * INTO v_os
  FROM tfg.service_orders
  WHERE id = v_token.service_order_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;

  SELECT
    COALESCE(jsonb_agg(
      jsonb_build_object(
        'id', e.id,
        'to_status', e.to_status,
        'public_note', e.public_note,
        'occurred_at', e.occurred_at
      )
      ORDER BY e.occurred_at ASC
    ), '[]'::jsonb),
    GREATEST(v_os.updated_at, COALESCE(max(e.occurred_at), v_os.updated_at))
  INTO v_timeline, v_last_updated
  FROM tfg.service_order_status_events e
  WHERE e.service_order_id = v_os.id;

  RETURN jsonb_build_object(
    'found', true,
    'brand', 'TFG Imports',
    'order_number', v_os.order_number,
    'bike_model', v_os.bike_model,
    'bike_color', v_os.bike_color,
    'status', v_os.status,
    'opened_at', v_os.opened_at,
    'completed_at', v_os.completed_at,
    'last_updated_at', v_last_updated,
    'timeline', v_timeline
  );
END;
$$;

-- Permissões explícitas em funções: funções internas para authenticated + service_role;
-- funções públicas do portal EXCLUSIVAMENTE para service_role.
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA tfg FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  tfg.create_bike_model(text, text),
  tfg.update_bike_model(uuid, text, text),
  tfg.archive_bike_model(uuid, boolean),
  tfg.delete_bike_model(uuid),
  tfg.create_bike_color(text),
  tfg.update_bike_color(uuid, text),
  tfg.archive_bike_color(uuid, boolean),
  tfg.delete_bike_color(uuid),
  tfg.create_bike_unit(uuid, uuid, date, text, text, text),
  tfg.update_bike_unit(uuid, text, uuid, uuid, date, text, text),
  tfg.register_bike_sale(uuid, text, timestamptz, text, text, text, text),
  tfg.reverse_bike_sale(uuid, text),
  tfg.archive_bike_unit(uuid, text),
  tfg.delete_bike_unit(uuid),
  tfg.get_bike_metrics(date, date, text),
  tfg.create_part(text, text, text, text, text[], numeric, timestamptz, text),
  tfg.update_part(uuid, text, text, text, text, text[]),
  tfg.archive_part(uuid, text),
  tfg.delete_part(uuid),
  tfg.register_part_entry(uuid, numeric, timestamptz, text, text),
  tfg.register_part_exit(uuid, numeric, text, timestamptz, uuid, text, text),
  tfg.reverse_part_movement(uuid, text),
  tfg.link_part_movement_to_os(uuid, uuid),
  tfg.get_part_metrics(date, date),
  tfg.create_service_order(text, text, text, text, text, text, integer, text, numeric, integer, text, text, jsonb),
  tfg.update_service_order(uuid, text, text, text, text, text, text, integer, text, numeric, integer, text, text),
  tfg.add_service_order_photo(uuid, text, text, text, integer),
  tfg.remove_service_order_photo(uuid),
  tfg.transition_service_order_status(uuid, text, text, text, text),
  tfg.issue_portal_token(uuid, integer),
  tfg.revoke_portal_token(uuid),
  tfg.list_orphan_staging_photos(integer),
  tfg.get_dashboard_snapshot()
TO authenticated, service_role;

REVOKE ALL ON FUNCTION
  tfg.check_portal_rate_limit(text, integer, integer),
  tfg.get_public_service_order_by_token_hash(text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  tfg.check_portal_rate_limit(text, integer, integer),
  tfg.get_public_service_order_by_token_hash(text)
TO service_role;
