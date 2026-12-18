import { execSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../../src/lib/supabase/database.types';

function readLocalSupabaseEnv(): {
  apiUrl: string;
  anonKey: string;
  serviceRoleKey: string;
} {
  if (
    process.env.SUPABASE_TEST_URL &&
    process.env.SUPABASE_TEST_ANON_KEY &&
    process.env.SUPABASE_TEST_SERVICE_ROLE_KEY
  ) {
    return {
      apiUrl: process.env.SUPABASE_TEST_URL,
      anonKey: process.env.SUPABASE_TEST_ANON_KEY,
      serviceRoleKey: process.env.SUPABASE_TEST_SERVICE_ROLE_KEY,
    };
  }

  const raw = execSync('npx supabase status -o env', { encoding: 'utf8' });
  const pick = (name: string) => {
    const match = new RegExp(`^${name}="([^"]+)"`, 'm').exec(raw);
    if (!match?.[1]) throw new Error(`Variável ${name} ausente em supabase status -o env.`);
    return match[1];
  };

  return {
    apiUrl: pick('API_URL'),
    anonKey: pick('ANON_KEY'),
    serviceRoleKey: pick('SERVICE_ROLE_KEY'),
  };
}

// JPEG mínimo válido 1x1 pixel para teste real de upload no Storage privado
const TINY_VALID_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);

describe('TFG Imports - Live Supabase Security, Concurrency & E2E Integration', () => {
  const env = readLocalSupabaseEnv();
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  let serviceClient: SupabaseClient<Database, 'tfg'>;
  let anonClient: SupabaseClient<Database, 'tfg'>;
  let outsiderClient: SupabaseClient<Database, 'tfg'>;
  let staffClient: SupabaseClient<Database, 'tfg'>;

  let staffUserId = '';
  let outsiderUserId = '';

  const createdPathsToClean: string[] = [];

  beforeAll(async () => {
    serviceClient = createClient<Database, 'tfg'>(env.apiUrl, env.serviceRoleKey, {
      db: { schema: 'tfg' },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    anonClient = createClient<Database, 'tfg'>(env.apiUrl, env.anonKey, {
      db: { schema: 'tfg' },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const staffEmail = `staff-${suffix}@tfg.test`;
    const outsiderEmail = `outsider-${suffix}@tfg.test`;
    const password = `Tfg!Pass_${suffix}`;

    const staffCreate = await serviceClient.auth.admin.createUser({
      email: staffEmail,
      password,
      email_confirm: true,
    });
    if (staffCreate.error || !staffCreate.data.user) {
      throw staffCreate.error ?? new Error('Falha ao criar usuário staff de teste.');
    }
    staffUserId = staffCreate.data.user.id;

    const { error: staffInsertErr } = await serviceClient.from('staff_members').insert({
      user_id: staffUserId,
      display_name: 'Técnico Integração',
      email: staffEmail,
      role: 'admin',
      is_active: true,
    });
    if (staffInsertErr) throw staffInsertErr;

    const outsiderCreate = await serviceClient.auth.admin.createUser({
      email: outsiderEmail,
      password,
      email_confirm: true,
    });
    if (outsiderCreate.error || !outsiderCreate.data.user) {
      throw outsiderCreate.error ?? new Error('Falha ao criar usuário outsider de teste.');
    }
    outsiderUserId = outsiderCreate.data.user.id;

    staffClient = createClient<Database, 'tfg'>(env.apiUrl, env.anonKey, {
      db: { schema: 'tfg' },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const staffSignIn = await staffClient.auth.signInWithPassword({
      email: staffEmail,
      password,
    });
    if (staffSignIn.error) throw staffSignIn.error;

    outsiderClient = createClient<Database, 'tfg'>(env.apiUrl, env.anonKey, {
      db: { schema: 'tfg' },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const outsiderSignIn = await outsiderClient.auth.signInWithPassword({
      email: outsiderEmail,
      password,
    });
    if (outsiderSignIn.error) throw outsiderSignIn.error;
  });

  afterAll(async () => {
    if (createdPathsToClean.length > 0) {
      await serviceClient.storage.from('os-entry-photos').remove(createdPathsToClean);
    }
  });

  it('enforces RLS and storage isolation for anon and authenticated non-staff users', async () => {
    const anonTables = await anonClient.from('bike_units').select('*');
    expect(anonTables.error).not.toBeNull();

    const anonRpc = await anonClient.rpc('get_dashboard_snapshot');
    expect(anonRpc.error).not.toBeNull();

    const outsiderSelect = await outsiderClient.from('service_orders').select('*');
    expect(outsiderSelect.error).toBeNull();
    expect(outsiderSelect.data).toEqual([]);

    const outsiderRpc = await outsiderClient.rpc('create_bike_model', {
      p_name: `Unauthorized-${suffix}`,
    });
    expect(outsiderRpc.error?.message).toContain('FORBIDDEN_STAFF_REQUIRED');

    const outsiderMetrics = await outsiderClient.rpc('get_bike_metrics', {
      p_start_date: '2026-01-01',
      p_end_date: '2026-12-31',
    });
    expect(outsiderMetrics.error?.message).toContain('FORBIDDEN_STAFF_REQUIRED');

    const outsiderUpload = await outsiderClient.storage
      .from('os-entry-photos')
      .upload(`staging/${outsiderUserId}/unauth.jpg`, TINY_VALID_JPEG, {
        contentType: 'image/jpeg',
      });
    expect(outsiderUpload.error).not.toBeNull();

    // Usuário autenticado comum jamais pode executar RPC restrita ao service_role do portal
    const outsiderPortalRpc = await (outsiderClient as unknown as {
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
    }).rpc('get_public_service_order_by_token_hash', {
      p_token_hash: 'a'.repeat(64),
    });
    expect(outsiderPortalRpc.error).not.toBeNull();
  });

  it('prevents concurrent double-sales, handles reversal/snapshots, and computes bike metrics accurately', async () => {
    const modelA = await staffClient.rpc('create_bike_model', { p_name: `Modelo-A-${suffix}` });
    const modelB = await staffClient.rpc('create_bike_model', { p_name: `Modelo-B-${suffix}` });
    expect(modelA.error).toBeNull();
    expect(modelB.error).toBeNull();

    const colorBlack = await staffClient.rpc('create_bike_color', { p_name: `Preta-${suffix}` });
    const colorWhite = await staffClient.rpc('create_bike_color', { p_name: `Branca-${suffix}` });
    expect(colorBlack.error).toBeNull();
    expect(colorWhite.error).toBeNull();

    const unit1 = await staffClient.rpc('create_bike_unit', {
      p_model_id: modelA.data!.id,
      p_color_id: colorBlack.data!.id,
      p_entry_date: '2026-12-01',
      p_internal_code: `INT-1-${suffix}`,
      p_chassis_number: `ch ${suffix} 1`,
    });
    expect(unit1.error).toBeNull();

    // Arquivar moto disponível deve falhar
    const archiveAvail = await staffClient.rpc('archive_bike_unit', {
      p_bike_unit_id: unit1.data!.id,
    });
    expect(archiveAvail.error?.message).toContain('CANNOT_ARCHIVE_AVAILABLE_BIKE');

    // Dispara duas vendas concorrentes para a mesma moto
    const [saleTry1, saleTry2] = await Promise.all([
      staffClient.rpc('register_bike_sale', {
        p_bike_unit_id: unit1.data!.id,
        p_channel: 'mercado_livre',
        p_sold_at: '2026-12-10T15:00:00Z',
        p_external_reference: `MLB-${suffix}`,
        p_idempotency_key: `idem-1-${suffix}`,
      }),
      staffClient.rpc('register_bike_sale', {
        p_bike_unit_id: unit1.data!.id,
        p_channel: 'direct',
        p_sold_at: '2026-12-10T15:00:00Z',
        p_idempotency_key: `idem-2-${suffix}`,
      }),
    ]);

    const successes = [saleTry1, saleTry2].filter((r) => !r.error);
    const failures = [saleTry1, saleTry2].filter((r) => Boolean(r.error));
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.error?.message).toContain('BIKE_NOT_AVAILABLE');

    const winningSale = successes[0]!.data;

    // Cria mais vendas para validar empate, modelo líder e cores isoladas por modelo
    const unit2 = await staffClient.rpc('create_bike_unit', {
      p_model_id: modelA.data!.id,
      p_color_id: colorBlack.data!.id,
      p_entry_date: '2026-12-01',
    });
    const unit3 = await staffClient.rpc('create_bike_unit', {
      p_model_id: modelA.data!.id,
      p_color_id: colorWhite.data!.id,
      p_entry_date: '2026-12-01',
    });
    const unit4 = await staffClient.rpc('create_bike_unit', {
      p_model_id: modelB.data!.id,
      p_color_id: colorWhite.data!.id,
      p_entry_date: '2026-12-01',
    });
    const unit5 = await staffClient.rpc('create_bike_unit', {
      p_model_id: modelB.data!.id,
      p_color_id: colorWhite.data!.id,
      p_entry_date: '2026-12-01',
    });
    const unit6 = await staffClient.rpc('create_bike_unit', {
      p_model_id: modelB.data!.id,
      p_color_id: colorWhite.data!.id,
      p_entry_date: '2026-12-01',
    });

    await staffClient.rpc('register_bike_sale', {
      p_bike_unit_id: unit2.data!.id,
      p_channel: 'direct',
      p_sold_at: '2026-12-11T15:00:00Z',
    });
    await staffClient.rpc('register_bike_sale', {
      p_bike_unit_id: unit3.data!.id,
      p_channel: 'mercado_livre',
      p_sold_at: '2026-12-11T16:00:00Z',
    });
    for (const u of [unit4, unit5, unit6]) {
      await staffClient.rpc('register_bike_sale', {
        p_bike_unit_id: u.data!.id,
        p_channel: 'direct',
        p_sold_at: '2026-12-12T16:00:00Z',
      });
    }

    // Renomear modelo A depois das vendas não deve alterar o snapshot histórico
    await staffClient.rpc('update_bike_model', {
      p_model_id: modelA.data!.id,
      p_name: `Modelo-A-Renomeado-${suffix}`,
    });

    const metricsModelA = await staffClient.rpc('get_bike_metrics', {
      p_start_date: '2026-12-09',
      p_end_date: '2026-12-13',
      p_selected_model: `Modelo-A-${suffix}`,
    });
    expect(metricsModelA.error).toBeNull();
    const mData = metricsModelA.data as {
      total_sold: number;
      model_leader: { is_tie: boolean; winners: string[]; count: number };
      selected_model_colors: { color_name: string; count: number }[];
      selected_model_color_leader: { winners: string[]; count: number };
    };
    expect(mData.total_sold).toBeGreaterThanOrEqual(6);
    // Mesmo com 3 Brancas no Modelo B, dentro de Modelo A Preta (2) lidera sobre Branca (1)
    expect(mData.selected_model_color_leader.winners).toEqual([`Preta-${suffix}`]);
    expect(mData.selected_model_color_leader.count).toBe(2);

    // Período sem vendas: não divide por zero
    const zeroPeriod = await staffClient.rpc('get_bike_metrics', {
      p_start_date: '2020-01-01',
      p_end_date: '2020-01-31',
    });
    expect(zeroPeriod.error).toBeNull();
    expect((zeroPeriod.data as { total_sold: number }).total_sold).toBe(0);

    // Estornar venda devolve moto à disponibilidade e exclui venda das métricas
    const revRes = await staffClient.rpc('reverse_bike_sale', {
      p_sale_id: winningSale.id,
      p_reason: 'Estorno de teste automatizado',
    });
    expect(revRes.error).toBeNull();
    expect(revRes.data?.status).toBe('reversed');

    const unit1After = await staffClient
      .from('bike_units')
      .select('status')
      .eq('id', unit1.data!.id)
      .single();
    expect(unit1After.data?.status).toBe('available');
  });

  it('auto-generates unique TFG-P SKUs, enforces fixed UN unit, and prevents negative part stock on concurrent exits and reversals', async () => {
    // Dispara criações concorrentes para garantir SKUs únicos sequenciais e unidade fixa UN
    const [partRes, extraPartRes] = await Promise.all([
      staffClient.rpc('create_part', {
        p_name: 'Controlador 60V',
        p_initial_quantity: 10,
        p_initial_date: '2026-12-05T12:00:00Z',
      }),
      staffClient.rpc('create_part', {
        p_name: 'Conector alta corrente',
        p_initial_quantity: 20,
        p_initial_date: '2026-12-05T12:00:00Z',
      }),
    ]);
    expect(partRes.error).toBeNull();
    expect(extraPartRes.error).toBeNull();

    const part1 = partRes.data!;
    const part2 = extraPartRes.data!;
    expect(part1.sku).toMatch(/^TFG-P-\d{4,}$/);
    expect(part2.sku).toMatch(/^TFG-P-\d{4,}$/);
    expect(part1.sku).not.toBe(part2.sku);
    expect(part1.unit_of_measure).toBe('UN');
    expect(part2.unit_of_measure).toBe('UN');

    const partId = part1.id;

    // Editar peça preserva o SKU automático e a unidade fixa UN
    const updatedPartRes = await staffClient.rpc('update_part', {
      p_part_id: partId,
      p_name: 'Controlador 60V Revisado',
      p_description: 'Controlador brushless',
      p_compatible_models: ['TFG City 2000W'],
    });
    expect(updatedPartRes.error).toBeNull();
    expect(updatedPartRes.data?.sku).toBe(part1.sku);
    expect(updatedPartRes.data?.unit_of_measure).toBe('UN');
    expect(updatedPartRes.data?.name).toBe('Controlador 60V Revisado');

    // Arquivar com saldo positivo deve falhar
    const archivePositive = await staffClient.rpc('archive_part', { p_part_id: partId });
    expect(archivePositive.error?.message).toContain('PART_HAS_POSITIVE_BALANCE');

    // Duas saídas concorrentes de 6 unidades (total 12 > saldo 10)
    const [exit1, exit2] = await Promise.all([
      staffClient.rpc('register_part_exit', {
        p_part_id: partId,
        p_quantity: 6,
        p_reason: 'maintenance',
        p_occurred_at: '2026-12-12T14:00:00Z',
        p_idempotency_key: `p-exit-1-${suffix}`,
      }),
      staffClient.rpc('register_part_exit', {
        p_part_id: partId,
        p_quantity: 6,
        p_reason: 'sale',
        p_occurred_at: '2026-12-12T14:00:00Z',
        p_idempotency_key: `p-exit-2-${suffix}`,
      }),
    ]);

    const okExits = [exit1, exit2].filter((r) => !r.error);
    const failExits = [exit1, exit2].filter((r) => Boolean(r.error));
    expect(okExits).toHaveLength(1);
    expect(failExits).toHaveLength(1);
    expect(failExits[0]?.error?.message).toContain('INSUFFICIENT_PART_STOCK');

    // Reverter a entrada inicial deixaria o saldo em -6 -> deve bloquear
    const initialMov = await staffClient
      .from('part_movements')
      .select('id')
      .eq('part_id', partId)
      .eq('reason', 'initial_balance')
      .single();

    const unsafeRev = await staffClient.rpc('reverse_part_movement', {
      p_movement_id: initialMov.data!.id,
      p_reason: 'Tentativa inválida de deixar negativo',
    });
    expect(unsafeRev.error?.message).toContain('REVERSAL_WOULD_CREATE_NEGATIVE_STOCK');

    await staffClient.rpc('register_part_exit', {
      p_part_id: part2.id,
      p_quantity: 3,
      p_reason: 'maintenance',
      p_occurred_at: '2026-12-12T15:00:00Z',
    });

    const pMetrics = await staffClient.rpc('get_part_metrics', {
      p_start_date: '2026-12-11',
      p_end_date: '2026-12-13',
    });
    expect(pMetrics.error).toBeNull();
    const pm = pMetrics.data as {
      totals_by_unit: { unit_of_measure: string }[];
    };
    const units = pm.totals_by_unit.map((u) => u.unit_of_measure);
    expect(units).toEqual(['UN']);
  });

  it('creates OS with private entry photos, links part without double deduction, and enforces portal CORS, privacy, revocation & expiry', async () => {
    const storagePath = `staging/${staffUserId}/test-${suffix}/entry.jpg`;
    const uploadRes = await staffClient.storage
      .from('os-entry-photos')
      .upload(storagePath, TINY_VALID_JPEG, { contentType: 'image/jpeg' });
    expect(uploadRes.error).toBeNull();
    createdPathsToClean.push(storagePath);

    // Abertura com campos opcionais nulos não deve bloquear
    const osCreate = await staffClient.rpc('create_service_order', {
      p_customer_name: '  Ana   Paula Souza  ',
      p_customer_phone_raw: '(11) 98765-4321',
      p_customer_phone_e164: '+5511987654321',
      p_bike_condition: 'Sem riscos visíveis, acompanha carregador',
      p_bike_model: 'TFG City 2000W',
      p_bike_color: 'Preto Fosco',
      p_odometer_km: 0,
      p_service_description: 'Revisão geral e verificação do freio',
      p_photos: [
        {
          storage_path: storagePath,
          file_name: 'entry.jpg',
          mime_type: 'image/jpeg',
          size_bytes: TINY_VALID_JPEG.length,
        },
      ],
    });
    expect(osCreate.error).toBeNull();

    const created = osCreate.data as {
      service_order_id: string;
      order_number: string;
      initial_portal_token: string;
    };
    expect(created.order_number).toMatch(/^OS-\d{4}-\d{4,}$/);

    // Signed URL funciona para staff, acesso público direto ao bucket privado falha
    const signedRes = await staffClient.storage
      .from('os-entry-photos')
      .createSignedUrl(storagePath, 60);
    expect(signedRes.data?.signedUrl).toBeTruthy();

    const signedFetch = await fetch(signedRes.data!.signedUrl);
    expect(signedFetch.status).toBe(200);

    const publicUrlAttempt = await fetch(
      `${env.apiUrl}/storage/v1/object/public/os-entry-photos/${storagePath}`,
    );
    expect(publicUrlAttempt.ok).toBe(false);

    // Vincula uma saída de manutenção existente à OS sem gerar nova baixa
    const partForOs = await staffClient.rpc('create_part', {
      p_name: 'Pastilha freio',
      p_initial_quantity: 5,
      p_initial_date: '2026-12-01T10:00:00Z',
    });
    expect(partForOs.error).toBeNull();
    expect(partForOs.data?.sku).toMatch(/^TFG-P-\d{4,}$/);
    expect(partForOs.data?.unit_of_measure).toBe('UN');

    const exitForOs = await staffClient.rpc('register_part_exit', {
      p_part_id: partForOs.data!.id,
      p_quantity: 1,
      p_reason: 'maintenance',
      p_occurred_at: '2026-12-12T10:00:00Z',
    });
    await staffClient.rpc('link_part_movement_to_os', {
      p_movement_id: exitForOs.data!.id,
      p_service_order_id: created.service_order_id,
    });

    const partBalanceAfterLink = await staffClient
      .from('parts')
      .select('current_balance')
      .eq('id', partForOs.data!.id)
      .single();
    expect(Number(partBalanceAfterLink.data?.current_balance)).toBe(4);

    // Avança Novo -> Em atendimento -> Finalizado
    const toProgress = await staffClient.rpc('transition_service_order_status', {
      p_service_order_id: created.service_order_id,
      p_target_status: 'in_progress',
      p_public_note: 'Moto em bancada para revisão.',
      p_internal_note: 'Segredo interno técnico XYZ',
      p_idempotency_key: `prog-${suffix}`,
    });
    expect(toProgress.error).toBeNull();

    const toDone = await staffClient.rpc('transition_service_order_status', {
      p_service_order_id: created.service_order_id,
      p_target_status: 'completed',
      p_public_note: 'Pronta para retirada.',
      p_internal_note: 'Troca interna concluída',
      p_idempotency_key: `done-${suffix}`,
    });
    expect(toDone.error).toBeNull();

    // Finalizar novamente (com outra idempotency key) deve falhar; e saldo de peça não muda!
    const duplicateDone = await staffClient.rpc('transition_service_order_status', {
      p_service_order_id: created.service_order_id,
      p_target_status: 'completed',
      p_idempotency_key: `done-dup-${suffix}`,
    });
    expect(duplicateDone.error?.message).toContain('SERVICE_ORDER_ALREADY_COMPLETED');

    const partBalanceAfterFinish = await staffClient
      .from('parts')
      .select('current_balance')
      .eq('id', partForOs.data!.id)
      .single();
    expect(Number(partBalanceAfterFinish.data?.current_balance)).toBe(4);

    const portalEndpoint = `${env.apiUrl}/functions/v1/portal-status`;
    const corsOrigin = 'https://app.tfgimports.com.br';

    // Preflight OPTIONS deve responder HTTP 200 com origem e cabeçalhos CORS solicitados
    const preflightRes = await fetch(portalEndpoint, {
      method: 'OPTIONS',
      headers: {
        Origin: corsOrigin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'apikey,authorization,content-type,cache-control',
      },
    });
    expect(preflightRes.status).toBe(200);
    expect([corsOrigin, '*']).toContain(preflightRes.headers.get('access-control-allow-origin'));
    expect(preflightRes.headers.get('access-control-allow-methods')).toContain('POST');
    expect(preflightRes.headers.get('access-control-allow-methods')).toContain('OPTIONS');
    const allowedHeaders = (preflightRes.headers.get('access-control-allow-headers') ?? '').toLowerCase();
    expect(allowedHeaders).toContain('apikey');
    expect(allowedHeaders).toContain('authorization');
    expect(allowedHeaders).toContain('content-type');
    expect(allowedHeaders).toContain('cache-control');

    // Consulta ao endpoint público da Edge Function com token válido + headers CORS
    const portalRes = await fetch(portalEndpoint, {
      method: 'POST',
      headers: {
        Origin: corsOrigin,
        'Content-Type': 'application/json',
        apikey: env.anonKey,
      },
      body: JSON.stringify({ token: created.initial_portal_token }),
    });
    expect(portalRes.status).toBe(200);
    expect([corsOrigin, '*']).toContain(portalRes.headers.get('access-control-allow-origin'));
    expect(portalRes.headers.get('cache-control')).toContain('no-store');
    expect(portalRes.headers.get('x-robots-tag')).toContain('noindex');

    const portalJson = (await portalRes.json()) as Record<string, unknown>;
    expect(portalJson.order_number).toBe(created.order_number);
    expect(portalJson.status).toBe('completed');
    // Verifica estritamente que nenhum dado interno vazou
    const rawBody = JSON.stringify(portalJson);
    expect(rawBody).not.toContain('Ana Paula Souza');
    expect(rawBody).not.toContain('987654321');
    expect(rawBody).not.toContain('Segredo interno técnico XYZ');
    expect(rawBody).not.toContain('entry.jpg');
    expect(portalJson).not.toHaveProperty('customer_name');
    expect(portalJson).not.toHaveProperty('customer_phone_e164');
    expect(portalJson).not.toHaveProperty('photos');
    expect(portalJson).not.toHaveProperty('budget_amount');
    expect(portalJson).not.toHaveProperty('priority');
    expect(portalJson).not.toHaveProperty('internal_notes');
    expect(portalJson).not.toHaveProperty('service_description');
    expect(portalJson).not.toHaveProperty('parts');

    // Revogar token -> endpoint deve bloquear com 404 genérico mantendo header CORS
    await staffClient.rpc('revoke_portal_token', {
      p_service_order_id: created.service_order_id,
    });
    const revokedRes = await fetch(portalEndpoint, {
      method: 'POST',
      headers: { Origin: corsOrigin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: created.initial_portal_token }),
    });
    expect(revokedRes.status).toBe(404);
    expect([corsOrigin, '*']).toContain(revokedRes.headers.get('access-control-allow-origin'));

    // Emitir novo token e simular expiração -> endpoint deve bloquear com 404
    const reissued = await staffClient.rpc('issue_portal_token', {
      p_service_order_id: created.service_order_id,
      p_ttl_days: 30,
    });
    const freshToken = (reissued.data as { token_id: string; raw_token: string }).raw_token;
    const tokenId = (reissued.data as { token_id: string }).token_id;

    await serviceClient
      .from('service_order_portal_tokens')
      .update({ expires_at: '2020-01-01T00:00:00Z' })
      .eq('id', tokenId);

    const expiredRes = await fetch(portalEndpoint, {
      method: 'POST',
      headers: { Origin: corsOrigin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: freshToken }),
    });
    expect(expiredRes.status).toBe(404);
    expect([corsOrigin, '*']).toContain(expiredRes.headers.get('access-control-allow-origin'));
  });

  it('blocks public signUp and enforces rate limiting (HTTP 429 with CORS) on portal-status', async () => {
    const signUpRes = await anonClient.auth.signUp({
      email: `public-blocked-${suffix}@tfg.test`,
      password: 'AnyPassword123!',
    });
    expect(signUpRes.error).not.toBeNull();

    const portalEndpoint = `${env.apiUrl}/functions/v1/portal-status`;
    const corsOrigin = 'https://app.tfgimports.com.br';
    let hit429 = false;
    let retryAfterHeader: string | null = null;
    let rateLimitedCorsOrigin: string | null = null;

    for (let i = 0; i < 65; i += 1) {
      const res = await fetch(portalEndpoint, {
        method: 'POST',
        headers: {
          Origin: corsOrigin,
          'Content-Type': 'application/json',
          'x-forwarded-for': '203.0.113.77',
        },
        body: JSON.stringify({ token: 'AbCdEfGhIjKlMnOpQrStUvWxYz123456' }),
      });
      if (res.status === 429) {
        hit429 = true;
        retryAfterHeader = res.headers.get('retry-after');
        rateLimitedCorsOrigin = res.headers.get('access-control-allow-origin');
        break;
      }
    }

    expect(hit429).toBe(true);
    expect(Number(retryAfterHeader)).toBeGreaterThan(0);
    expect([corsOrigin, '*']).toContain(rateLimitedCorsOrigin);
  });
});
