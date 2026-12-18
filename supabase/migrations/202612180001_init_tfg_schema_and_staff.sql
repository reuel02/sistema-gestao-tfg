-- Schema dedicado do sistema operacional TFG Imports.
-- Preserva os schemas gerenciados pelo Supabase (auth, storage, public).
CREATE SCHEMA IF NOT EXISTS tfg;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

REVOKE ALL ON SCHEMA tfg FROM PUBLIC;
REVOKE ALL ON SCHEMA tfg FROM anon;
GRANT USAGE ON SCHEMA tfg TO authenticated, service_role;

-- Gatilho padrão para manter updated_at consistente nas tabelas mutáveis.
CREATE OR REPLACE FUNCTION tfg.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

-- Contas internas autorizadas a operar o painel administrativo.
-- Estar autenticado no Supabase Auth não basta: o usuário precisa de vínculo ativo aqui.
CREATE TABLE tfg.staff_members (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) > 0),
  email text NOT NULL CHECK (char_length(btrim(email)) > 0),
  role text NOT NULL DEFAULT 'operator' CHECK (role IN ('admin', 'operator')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_staff_members_updated_at
BEFORE UPDATE ON tfg.staff_members
FOR EACH ROW
EXECUTE FUNCTION tfg.set_updated_at();

-- Verifica se a sessão atual pertence a um membro ativo da equipe TFG.
CREATE OR REPLACE FUNCTION tfg.is_active_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM tfg.staff_members s
      WHERE s.user_id = auth.uid()
        AND s.is_active = true
    );
$$;

REVOKE ALL ON FUNCTION tfg.is_active_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION tfg.is_active_staff() TO authenticated, service_role;

-- Exige vínculo ativo da equipe no início de toda RPC interna privilegiada.
CREATE OR REPLACE FUNCTION tfg.require_staff()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid;
BEGIN
  v_uid := auth.uid();

  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1
    FROM tfg.staff_members s
    WHERE s.user_id = v_uid
      AND s.is_active = true
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN_STAFF_REQUIRED: Acesso restrito a membros ativos da equipe TFG.'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_uid;
END;
$$;

REVOKE ALL ON FUNCTION tfg.require_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION tfg.require_staff() TO authenticated, service_role;

-- Retorna os dados do colaborador autenticado, se ativo.
CREATE OR REPLACE FUNCTION tfg.get_current_staff()
RETURNS TABLE (
  user_id uuid,
  display_name text,
  email text,
  role text,
  is_active boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    s.user_id,
    s.display_name,
    s.email,
    s.role,
    s.is_active
  FROM tfg.staff_members s
  WHERE s.user_id = auth.uid()
    AND s.is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION tfg.get_current_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION tfg.get_current_staff() TO authenticated, service_role;
