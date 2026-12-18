-- Módulos de Oficina e Peças.
-- As ordens de serviço são criadas antes de part_movements para suportar FK estrita de manutenção vinculada.

CREATE SEQUENCE tfg.service_order_number_seq START WITH 1001 INCREMENT BY 1;

CREATE TABLE tfg.service_orders (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  order_number text NOT NULL UNIQUE CHECK (char_length(btrim(order_number)) > 0),
  customer_name text NOT NULL CHECK (char_length(btrim(customer_name)) > 0),
  customer_phone_raw text NOT NULL CHECK (char_length(btrim(customer_phone_raw)) > 0),
  customer_phone_e164 text NOT NULL CHECK (customer_phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  bike_condition text NOT NULL CHECK (char_length(btrim(bike_condition)) > 0),
  bike_model text NOT NULL CHECK (char_length(btrim(bike_model)) > 0),
  bike_color text NOT NULL CHECK (char_length(btrim(bike_color)) > 0),
  odometer_km integer NOT NULL CHECK (odometer_km >= 0),
  service_description text NOT NULL CHECK (char_length(btrim(service_description)) > 0),
  -- Orçamento é opcional e não representa pagamento nem receita realizada nesta fase.
  budget_amount numeric(12, 2) CHECK (budget_amount IS NULL OR budget_amount >= 0),
  -- Prazo em dias corridos a partir da abertura.
  deadline_days integer CHECK (deadline_days IS NULL OR deadline_days >= 0),
  priority text CHECK (priority IS NULL OR priority IN ('low', 'medium', 'high', 'urgent')),
  internal_notes text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'completed')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  opened_by uuid NOT NULL REFERENCES auth.users(id),
  completed_at timestamptz,
  completed_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NOT NULL REFERENCES auth.users(id),
  CONSTRAINT chk_service_orders_completion_consistency CHECK (
    (status = 'completed' AND completed_at IS NOT NULL AND completed_by IS NOT NULL)
    OR (status <> 'completed' AND completed_at IS NULL AND completed_by IS NULL)
  )
);

CREATE INDEX idx_service_orders_status_priority
  ON tfg.service_orders (status, priority, opened_at DESC);

CREATE INDEX idx_service_orders_opened_at
  ON tfg.service_orders (opened_at DESC);

CREATE TRIGGER trg_service_orders_updated_at
BEFORE UPDATE ON tfg.service_orders
FOR EACH ROW
EXECUTE FUNCTION tfg.set_updated_at();

CREATE TABLE tfg.service_order_photos (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  service_order_id uuid NOT NULL REFERENCES tfg.service_orders(id) ON DELETE RESTRICT,
  storage_path text NOT NULL UNIQUE CHECK (char_length(btrim(storage_path)) > 0),
  file_name text NOT NULL CHECK (char_length(btrim(file_name)) > 0),
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 8388608),
  display_order integer NOT NULL DEFAULT 1,
  uploaded_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_service_order_photos_order
  ON tfg.service_order_photos (service_order_id, display_order, created_at);

CREATE TABLE tfg.service_order_status_events (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  service_order_id uuid NOT NULL REFERENCES tfg.service_orders(id) ON DELETE RESTRICT,
  from_status text CHECK (from_status IS NULL OR from_status IN ('new', 'in_progress', 'completed')),
  to_status text NOT NULL CHECK (to_status IN ('new', 'in_progress', 'completed')),
  public_note text,
  internal_note text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  idempotency_key text
);

CREATE UNIQUE INDEX idx_os_status_events_idempotency
  ON tfg.service_order_status_events (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX idx_os_status_events_timeline
  ON tfg.service_order_status_events (service_order_id, occurred_at ASC);

CREATE TABLE tfg.service_order_audit_logs (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  service_order_id uuid NOT NULL REFERENCES tfg.service_orders(id) ON DELETE RESTRICT,
  action text NOT NULL CHECK (action IN ('edited', 'priority_changed', 'photo_added', 'photo_removed', 'portal_token_issued', 'portal_token_revoked')),
  summary text NOT NULL CHECK (char_length(btrim(summary)) > 0),
  changes jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_os_audit_logs_order
  ON tfg.service_order_audit_logs (service_order_id, occurred_at DESC);

-- Armazena apenas o hash SHA-256 do token de acompanhamento público.
CREATE TABLE tfg.service_order_portal_tokens (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  service_order_id uuid NOT NULL REFERENCES tfg.service_orders(id) ON DELETE RESTRICT,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_accessed_at timestamptz
);

CREATE UNIQUE INDEX idx_os_portal_tokens_one_active
  ON tfg.service_order_portal_tokens (service_order_id)
  WHERE revoked_at IS NULL;

-- Tabela interna usada apenas pela Edge Function (via service_role) para limitar taxa de requisições no portal.
CREATE TABLE tfg.portal_rate_limits (
  key_hash text NOT NULL,
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 1 CHECK (request_count > 0),
  PRIMARY KEY (key_hash, window_start)
);

CREATE INDEX idx_portal_rate_limits_window
  ON tfg.portal_rate_limits (window_start);

-- Módulo de Peças
CREATE TABLE tfg.parts (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  sku text NOT NULL CHECK (char_length(btrim(sku)) > 0),
  normalized_sku text GENERATED ALWAYS AS (upper(btrim(sku))) STORED UNIQUE,
  name text NOT NULL CHECK (char_length(btrim(name)) > 0),
  unit_of_measure text NOT NULL CHECK (char_length(btrim(unit_of_measure)) > 0),
  description text,
  compatible_models text[] NOT NULL DEFAULT '{}',
  current_balance numeric(12, 3) NOT NULL DEFAULT 0 CHECK (current_balance >= 0),
  is_archived boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  archived_by uuid REFERENCES auth.users(id),
  archive_reason text,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  updated_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_parts_archive_consistency CHECK (
    (is_archived = true AND archived_at IS NOT NULL AND archived_by IS NOT NULL)
    OR (is_archived = false AND archived_at IS NULL AND archived_by IS NULL)
  )
);

CREATE INDEX idx_parts_archived_name
  ON tfg.parts (is_archived, name);

CREATE TRIGGER trg_parts_updated_at
BEFORE UPDATE ON tfg.parts
FOR EACH ROW
EXECUTE FUNCTION tfg.set_updated_at();

-- Livro-razão imutável de entradas, saídas e reversões auditáveis.
CREATE TABLE tfg.part_movements (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  part_id uuid NOT NULL REFERENCES tfg.parts(id) ON DELETE RESTRICT,
  direction text NOT NULL CHECK (direction IN ('entry', 'exit')),
  reason text NOT NULL,
  quantity numeric(12, 3) NOT NULL CHECK (quantity > 0),
  unit_of_measure_snapshot text NOT NULL CHECK (char_length(btrim(unit_of_measure_snapshot)) > 0),
  occurred_at timestamptz NOT NULL,
  service_order_id uuid REFERENCES tfg.service_orders(id) ON DELETE RESTRICT,
  notes text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reversed')),
  reversed_at timestamptz,
  reversed_by uuid REFERENCES auth.users(id),
  reversal_reason text,
  idempotency_key text,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_part_movements_reason_by_direction CHECK (
    (direction = 'entry' AND reason IN ('initial_balance', 'purchase'))
    OR (direction = 'exit' AND reason IN ('maintenance', 'sale'))
  ),
  CONSTRAINT chk_part_movements_os_only_maintenance CHECK (
    service_order_id IS NULL OR (direction = 'exit' AND reason = 'maintenance')
  ),
  CONSTRAINT chk_part_movements_reversal_consistency CHECK (
    (status = 'active' AND reversed_at IS NULL AND reversed_by IS NULL AND reversal_reason IS NULL)
    OR (
      status = 'reversed'
      AND reversed_at IS NOT NULL
      AND reversed_by IS NOT NULL
      AND char_length(btrim(COALESCE(reversal_reason, ''))) >= 3
    )
  )
);

CREATE UNIQUE INDEX idx_part_movements_idempotency
  ON tfg.part_movements (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX idx_part_movements_part_timeline
  ON tfg.part_movements (part_id, occurred_at DESC);

CREATE INDEX idx_part_movements_os_links
  ON tfg.part_movements (service_order_id)
  WHERE service_order_id IS NOT NULL AND status = 'active';

CREATE INDEX idx_part_movements_active_exits_period
  ON tfg.part_movements (occurred_at, reason, part_id)
  WHERE status = 'active' AND direction = 'exit';
