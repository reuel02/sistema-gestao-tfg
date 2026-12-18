-- Módulo de Motos: catálogo de modelos/cores, unidades físicas, vendas com snapshot e histórico cronológico.

CREATE TABLE tfg.bike_models (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) > 0),
  normalized_name text GENERATED ALWAYS AS (lower(btrim(name))) STORED UNIQUE,
  description text,
  is_archived boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_bike_models_updated_at
BEFORE UPDATE ON tfg.bike_models
FOR EACH ROW
EXECUTE FUNCTION tfg.set_updated_at();

CREATE TABLE tfg.bike_colors (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) > 0),
  normalized_name text GENERATED ALWAYS AS (lower(btrim(name))) STORED UNIQUE,
  is_archived boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_bike_colors_updated_at
BEFORE UPDATE ON tfg.bike_colors
FOR EACH ROW
EXECUTE FUNCTION tfg.set_updated_at();

CREATE SEQUENCE tfg.bike_internal_code_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE tfg.bike_units (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  internal_code text NOT NULL CHECK (char_length(btrim(internal_code)) > 0),
  normalized_internal_code text GENERATED ALWAYS AS (upper(btrim(internal_code))) STORED UNIQUE,
  model_id uuid NOT NULL REFERENCES tfg.bike_models(id) ON DELETE RESTRICT,
  color_id uuid NOT NULL REFERENCES tfg.bike_colors(id) ON DELETE RESTRICT,
  chassis_number text,
  normalized_chassis text GENERATED ALWAYS AS (
    NULLIF(upper(regexp_replace(btrim(chassis_number), '\s+', '', 'g')), '')
  ) STORED,
  entry_date date NOT NULL,
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'sold', 'archived')),
  notes text,
  archived_at timestamptz,
  archived_by uuid REFERENCES auth.users(id),
  archive_reason text,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  updated_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_bike_units_archive_consistency CHECK (
    (status = 'archived' AND archived_at IS NOT NULL AND archived_by IS NOT NULL)
    OR (status <> 'archived' AND archived_at IS NULL AND archived_by IS NULL)
  )
);

CREATE UNIQUE INDEX idx_bike_units_chassis_unique
  ON tfg.bike_units (normalized_chassis)
  WHERE normalized_chassis IS NOT NULL;

CREATE INDEX idx_bike_units_status_model_color
  ON tfg.bike_units (status, model_id, color_id);

CREATE INDEX idx_bike_units_entry_date
  ON tfg.bike_units (entry_date DESC);

CREATE TRIGGER trg_bike_units_updated_at
BEFORE UPDATE ON tfg.bike_units
FOR EACH ROW
EXECUTE FUNCTION tfg.set_updated_at();

CREATE TABLE tfg.bike_sales (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  bike_unit_id uuid NOT NULL REFERENCES tfg.bike_units(id) ON DELETE RESTRICT,
  channel text NOT NULL CHECK (channel IN ('mercado_livre', 'direct')),
  sold_at timestamptz NOT NULL,
  external_reference text,
  customer_name text,
  notes text,
  -- Snapshots preservam o modelo e a cor da venda mesmo após edições no catálogo.
  model_id_snapshot uuid NOT NULL REFERENCES tfg.bike_models(id) ON DELETE RESTRICT,
  model_name_snapshot text NOT NULL CHECK (char_length(btrim(model_name_snapshot)) > 0),
  color_id_snapshot uuid NOT NULL REFERENCES tfg.bike_colors(id) ON DELETE RESTRICT,
  color_name_snapshot text NOT NULL CHECK (char_length(btrim(color_name_snapshot)) > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reversed')),
  idempotency_key text,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  reversed_at timestamptz,
  reversed_by uuid REFERENCES auth.users(id),
  reversal_reason text,
  CONSTRAINT chk_bike_sales_reversal_consistency CHECK (
    (status = 'active' AND reversed_at IS NULL AND reversed_by IS NULL AND reversal_reason IS NULL)
    OR (
      status = 'reversed'
      AND reversed_at IS NOT NULL
      AND reversed_by IS NOT NULL
      AND char_length(btrim(COALESCE(reversal_reason, ''))) >= 3
    )
  )
);

-- Garantia estrutural no banco contra duas vendas ativas para a mesma unidade física.
CREATE UNIQUE INDEX idx_bike_sales_one_active_per_unit
  ON tfg.bike_sales (bike_unit_id)
  WHERE status = 'active';

CREATE UNIQUE INDEX idx_bike_sales_idempotency
  ON tfg.bike_sales (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX idx_bike_sales_active_sold_at
  ON tfg.bike_sales (sold_at)
  WHERE status = 'active';

CREATE INDEX idx_bike_sales_active_breakdown
  ON tfg.bike_sales (channel, model_name_snapshot, color_name_snapshot)
  WHERE status = 'active';

CREATE TABLE tfg.bike_events (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  bike_unit_id uuid NOT NULL REFERENCES tfg.bike_units(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('registered', 'updated', 'sold', 'sale_reversed', 'archived')),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  sale_id uuid REFERENCES tfg.bike_sales(id) ON DELETE RESTRICT,
  channel text CHECK (channel IS NULL OR channel IN ('mercado_livre', 'direct')),
  summary text NOT NULL CHECK (char_length(btrim(summary)) > 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX idx_bike_events_unit_timeline
  ON tfg.bike_events (bike_unit_id, occurred_at DESC);
