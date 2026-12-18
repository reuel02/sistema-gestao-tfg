-- =============================================================================
-- SEED OPCIONAL DE DESENVOLVIMENTO (NUNCA EXECUTAR AUTOMATICAMENTE EM PRODUÇÃO)
-- =============================================================================
-- Pré-requisito: substitua o e-mail abaixo por um usuário já criado em auth.users
-- e já cadastrado em tfg.staff_members, ou execute após criar a primeira conta.
-- Este script insere dados fictícios apenas para testes locais visuais.

DO $$
DECLARE
  v_staff_id uuid;
  v_m_city uuid;
  v_m_sport uuid;
  v_c_black uuid;
  v_c_white uuid;
  v_c_olive uuid;
  v_bike1 uuid;
  v_bike2 uuid;
  v_bike3 uuid;
  v_bike4 uuid;
  v_sale_rev uuid;
  v_part1 uuid;
  v_part2 uuid;
  v_os1 uuid;
BEGIN
  SELECT user_id INTO v_staff_id
  FROM tfg.staff_members
  WHERE is_active = true
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_staff_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum membro ativo em tfg.staff_members encontrado. Crie uma conta interna antes de rodar o seed de desenvolvimento.';
  END IF;

  INSERT INTO tfg.bike_models (name, description, created_by)
  VALUES
    ('TFG City 2000W', 'Scooter elétrica urbana 60V', v_staff_id),
    ('TFG Sport 3000W', 'Moto elétrica de alta autonomia', v_staff_id)
  ON CONFLICT (normalized_name) DO UPDATE SET name = EXCLUDED.name;

  SELECT id INTO v_m_city FROM tfg.bike_models WHERE normalized_name = 'tfg city 2000w';
  SELECT id INTO v_m_sport FROM tfg.bike_models WHERE normalized_name = 'tfg sport 3000w';

  INSERT INTO tfg.bike_colors (name, created_by)
  VALUES
    ('Preto Fosco', v_staff_id),
    ('Branco Pérola', v_staff_id),
    ('Verde Oliva', v_staff_id)
  ON CONFLICT (normalized_name) DO UPDATE SET name = EXCLUDED.name;

  SELECT id INTO v_c_black FROM tfg.bike_colors WHERE normalized_name = 'preto fosco';
  SELECT id INTO v_c_white FROM tfg.bike_colors WHERE normalized_name = 'branco pérola';
  SELECT id INTO v_c_olive FROM tfg.bike_colors WHERE normalized_name = 'verde oliva';

  IF NOT EXISTS (SELECT 1 FROM tfg.bike_units WHERE internal_code = 'TFG-DEV-001') THEN
    INSERT INTO tfg.bike_units (internal_code, model_id, color_id, chassis_number, entry_date, status, notes, created_by, updated_by)
    VALUES
      ('TFG-DEV-001', v_m_city, v_c_black, '9BWDEV0000000001', CURRENT_DATE - 20, 'sold', 'Unidade de demonstração dev (vendida ML)', v_staff_id, v_staff_id)
    RETURNING id INTO v_bike1;

    INSERT INTO tfg.bike_units (internal_code, model_id, color_id, chassis_number, entry_date, status, notes, created_by, updated_by)
    VALUES
      ('TFG-DEV-002', v_m_city, v_c_white, '9BWDEV0000000002', CURRENT_DATE - 15, 'available', 'Pronta para entrega', v_staff_id, v_staff_id)
    RETURNING id INTO v_bike2;

    INSERT INTO tfg.bike_units (internal_code, model_id, color_id, entry_date, status, notes, created_by, updated_by)
    VALUES
      ('TFG-DEV-003', v_m_sport, v_c_olive, CURRENT_DATE - 10, 'sold', 'Venda direta na loja', v_staff_id, v_staff_id)
    RETURNING id INTO v_bike3;

    INSERT INTO tfg.bike_units (internal_code, model_id, color_id, entry_date, status, notes, created_by, updated_by)
    VALUES
      ('TFG-DEV-004', v_m_sport, v_c_black, CURRENT_DATE - 5, 'available', 'Estoque oficina/showroom', v_staff_id, v_staff_id)
    RETURNING id INTO v_bike4;

    INSERT INTO tfg.bike_sales (bike_unit_id, channel, sold_at, external_reference, customer_name, model_id_snapshot, model_name_snapshot, color_id_snapshot, color_name_snapshot, status, created_by)
    VALUES
      (v_bike1, 'mercado_livre', now() - interval '7 days', 'MLB-2026-9901', 'Cliente Dev ML', v_m_city, 'TFG City 2000W', v_c_black, 'Preto Fosco', 'active', v_staff_id),
      (v_bike3, 'direct', now() - interval '3 days', NULL, 'Cliente Dev Direto', v_m_sport, 'TFG Sport 3000W', v_c_olive, 'Verde Oliva', 'active', v_staff_id);

    INSERT INTO tfg.bike_sales (bike_unit_id, channel, sold_at, external_reference, model_id_snapshot, model_name_snapshot, color_id_snapshot, color_name_snapshot, status, created_by, reversed_at, reversed_by, reversal_reason)
    VALUES
      (v_bike2, 'direct', now() - interval '12 days', NULL, v_m_city, 'TFG City 2000W', v_c_white, 'Branco Pérola', 'reversed', v_staff_id, now() - interval '11 days', v_staff_id, 'Desistência de exemplo em seed dev')
    RETURNING id INTO v_sale_rev;

    INSERT INTO tfg.bike_events (bike_unit_id, event_type, occurred_at, actor_id, summary)
    VALUES
      (v_bike1, 'registered', now() - interval '20 days', v_staff_id, 'Unidade TFG-DEV-001 cadastrada (seed dev).'),
      (v_bike1, 'sold', now() - interval '7 days', v_staff_id, 'Venda registrada pelo canal Mercado Livre (seed dev).'),
      (v_bike2, 'registered', now() - interval '15 days', v_staff_id, 'Unidade TFG-DEV-002 cadastrada (seed dev).'),
      (v_bike2, 'sale_reversed', now() - interval '11 days', v_staff_id, 'Venda estornada (seed dev).'),
      (v_bike3, 'registered', now() - interval '10 days', v_staff_id, 'Unidade TFG-DEV-003 cadastrada (seed dev).'),
      (v_bike3, 'sold', now() - interval '3 days', v_staff_id, 'Venda registrada pelo canal Venda direta (seed dev).'),
      (v_bike4, 'registered', now() - interval '5 days', v_staff_id, 'Unidade TFG-DEV-004 cadastrada (seed dev).');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM tfg.parts WHERE normalized_sku = 'DEV-BAT-60V') THEN
    INSERT INTO tfg.parts (sku, name, unit_of_measure, description, compatible_models, current_balance, created_by, updated_by)
    VALUES
      ('DEV-BAT-60V', 'Bateria Lítio 60V 20Ah', 'un', 'Pack removível com BMS integrado', ARRAY['TFG City 2000W', 'TFG Sport 3000W'], 4, v_staff_id, v_staff_id)
    RETURNING id INTO v_part1;

    INSERT INTO tfg.parts (sku, name, unit_of_measure, description, compatible_models, current_balance, created_by, updated_by)
    VALUES
      ('DEV-CABO-4MM', 'Cabo silicone alta corrente 4mm', 'm', 'Cabo para chicote de controlador', ARRAY['TFG Sport 3000W'], 12.5, v_staff_id, v_staff_id)
    RETURNING id INTO v_part2;

    INSERT INTO tfg.part_movements (part_id, direction, reason, quantity, unit_of_measure_snapshot, occurred_at, notes, status, created_by)
    VALUES
      (v_part1, 'entry', 'initial_balance', 6, 'un', now() - interval '14 days', 'Saldo inicial dev', 'active', v_staff_id),
      (v_part1, 'exit', 'sale', 2, 'un', now() - interval '4 days', 'Venda balcão dev', 'active', v_staff_id),
      (v_part2, 'entry', 'initial_balance', 15, 'm', now() - interval '10 days', 'Saldo inicial dev', 'active', v_staff_id),
      (v_part2, 'exit', 'maintenance', 2.5, 'm', now() - interval '2 days', 'Troca de chicote dev', 'active', v_staff_id);
  END IF;
END $$;
