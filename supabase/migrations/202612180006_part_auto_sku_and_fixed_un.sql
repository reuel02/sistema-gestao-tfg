-- Módulo de Peças: geração automática de SKU único sequencial e unidade de medida fixa em UN.

CREATE SEQUENCE IF NOT EXISTS tfg.part_sku_seq START WITH 1 INCREMENT BY 1;

REVOKE ALL ON SEQUENCE tfg.part_sku_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE tfg.part_sku_seq TO service_role;

ALTER TABLE tfg.parts
  ALTER COLUMN unit_of_measure SET DEFAULT 'UN';

UPDATE tfg.parts
SET unit_of_measure = 'UN'
WHERE unit_of_measure <> 'UN';

UPDATE tfg.part_movements
SET unit_of_measure_snapshot = 'UN'
WHERE unit_of_measure_snapshot <> 'UN';

SELECT pg_catalog.setval(
  'tfg.part_sku_seq',
  GREATEST(
    1,
    COALESCE(
      (SELECT MAX(substring(sku FROM '^TFG-P-([0-9]+)$')::bigint) FROM tfg.parts),
      0
    )
  ),
  EXISTS (SELECT 1 FROM tfg.parts WHERE sku ~ '^TFG-P-[0-9]+$')
);

-- Remove assinaturas antigas para evitar ambiguidade no PostgREST.
DROP FUNCTION IF EXISTS tfg.create_part(text, text, text, text, text[], numeric, timestamptz, text);
DROP FUNCTION IF EXISTS tfg.update_part(uuid, text, text, text, text, text[]);

CREATE OR REPLACE FUNCTION tfg.create_part(
  p_name text,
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
  v_sku text;
  v_name text := btrim(COALESCE(p_name, ''));
  v_desc text := NULLIF(btrim(COALESCE(p_description, '')), '');
  v_part tfg.parts;
  v_models text[];
BEGIN
  IF char_length(v_name) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nome da peça é obrigatório.' USING ERRCODE = '22023';
  END IF;
  IF p_initial_quantity IS NOT NULL AND p_initial_quantity < 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Quantidade inicial não pode ser negativa.' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(array_agg(btrim(m)) FILTER (WHERE char_length(btrim(m)) > 0), '{}')
  INTO v_models
  FROM unnest(COALESCE(p_compatible_models, '{}')) AS m;

  LOOP
    v_sku := 'TFG-P-' || lpad(nextval('tfg.part_sku_seq')::text, 4, '0');
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM tfg.parts WHERE normalized_sku = upper(v_sku)
    );
  END LOOP;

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
    'UN',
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
      'UN',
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
  p_name text,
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
  v_name text := btrim(COALESCE(p_name, ''));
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

  IF char_length(v_name) = 0 THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Nome da peça é obrigatório.' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(array_agg(btrim(m)) FILTER (WHERE char_length(btrim(m)) > 0), '{}')
  INTO v_models
  FROM unnest(COALESCE(p_compatible_models, '{}')) AS m;

  UPDATE tfg.parts
  SET name = v_name,
      description = v_desc,
      compatible_models = v_models,
      updated_by = v_actor
  WHERE id = p_part_id
  RETURNING * INTO v_updated;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION tfg.create_part(text, text, text[], numeric, timestamptz, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION tfg.create_part(text, text, text[], numeric, timestamptz, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION tfg.update_part(uuid, text, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION tfg.update_part(uuid, text, text, text[]) TO authenticated, service_role;
