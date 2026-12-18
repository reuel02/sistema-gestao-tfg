-- RLS com menor privilégio, revogação de acesso anônimo e configuração do bucket privado de fotos da oficina.

-- Habilita RLS em todas as tabelas do schema tfg.
ALTER TABLE tfg.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.bike_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.bike_colors ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.bike_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.bike_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.bike_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.service_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.service_order_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.service_order_status_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.service_order_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.service_order_portal_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.portal_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE tfg.part_movements ENABLE ROW LEVEL SECURITY;

-- Nenhuma tabela do schema tfg deve ficar acessível para PUBLIC ou anon.
REVOKE ALL ON ALL TABLES IN SCHEMA tfg FROM PUBLIC, anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA tfg FROM PUBLIC, anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA tfg FROM PUBLIC, anon;

-- Usuários autenticados leem apenas tabelas operacionais permitidas via RLS;
-- todas as mutações passam obrigatoriamente pelas funções transacionais SECURITY DEFINER.
GRANT SELECT ON
  tfg.staff_members,
  tfg.bike_models,
  tfg.bike_colors,
  tfg.bike_units,
  tfg.bike_sales,
  tfg.bike_events,
  tfg.service_orders,
  tfg.service_order_photos,
  tfg.service_order_status_events,
  tfg.service_order_audit_logs,
  tfg.service_order_portal_tokens,
  tfg.parts,
  tfg.part_movements
TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA tfg TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA tfg TO service_role;

-- Políticas de leitura por tabela (exclusivo para equipe ativa).
CREATE POLICY staff_members_select
  ON tfg.staff_members
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR tfg.is_active_staff());

CREATE POLICY bike_models_select
  ON tfg.bike_models
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY bike_colors_select
  ON tfg.bike_colors
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY bike_units_select
  ON tfg.bike_units
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY bike_sales_select
  ON tfg.bike_sales
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY bike_events_select
  ON tfg.bike_events
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY service_orders_select
  ON tfg.service_orders
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY service_order_photos_select
  ON tfg.service_order_photos
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY service_order_status_events_select
  ON tfg.service_order_status_events
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY service_order_audit_logs_select
  ON tfg.service_order_audit_logs
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY service_order_portal_tokens_select
  ON tfg.service_order_portal_tokens
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY parts_select
  ON tfg.parts
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

CREATE POLICY part_movements_select
  ON tfg.part_movements
  FOR SELECT
  TO authenticated
  USING (tfg.is_active_staff());

-- Bucket privado de fotos de entrada das ordens de serviço (máximo 8 MB, JPEG/PNG/WebP).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'os-entry-photos',
  'os-entry-photos',
  false,
  8388608,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 8388608,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- Políticas do Storage para acesso interno exclusivo da equipe TFG.
DROP POLICY IF EXISTS tfg_os_photos_select ON storage.objects;
CREATE POLICY tfg_os_photos_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'os-entry-photos' AND tfg.is_active_staff());

DROP POLICY IF EXISTS tfg_os_photos_insert ON storage.objects;
CREATE POLICY tfg_os_photos_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'os-entry-photos' AND tfg.is_active_staff());

DROP POLICY IF EXISTS tfg_os_photos_update ON storage.objects;
CREATE POLICY tfg_os_photos_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'os-entry-photos' AND tfg.is_active_staff())
  WITH CHECK (bucket_id = 'os-entry-photos' AND tfg.is_active_staff());

DROP POLICY IF EXISTS tfg_os_photos_delete ON storage.objects;
CREATE POLICY tfg_os_photos_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'os-entry-photos' AND tfg.is_active_staff());
