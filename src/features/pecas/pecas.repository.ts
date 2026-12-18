import { getSupabaseClient } from '../../lib/supabase/client';
import type { Part, PartMetricsResponse, PartMovement } from './pecas.types';

export interface ListPartsParams {
  search?: string;
  includeArchived?: boolean;
  page: number;
  pageSize: number;
}

export interface ServiceOrderOption {
  id: string;
  order_number: string;
  customer_name: string;
  bike_model: string;
  status: string;
}

export async function listParts(params: ListPartsParams): Promise<{
  items: Part[];
  totalCount: number;
}> {
  const supabase = getSupabaseClient();
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;

  let query = supabase
    .from('parts')
    .select('*', { count: 'exact' })
    .order('is_archived', { ascending: true })
    .order('name', { ascending: true })
    .range(from, to);

  if (!params.includeArchived) {
    query = query.eq('is_archived', false);
  }

  const cleanSearch = params.search?.trim();
  if (cleanSearch) {
    const escaped = cleanSearch.replace(/[,%()]/g, ' ');
    query = query.or(`sku.ilike.%${escaped}%,name.ilike.%${escaped}%`);
  }

  const { data, count, error } = await query;
  if (error) throw error;

  return {
    items: data ?? [],
    totalCount: count ?? 0,
  };
}

export async function getPartDetail(partId: string): Promise<{
  part: Part;
  movements: PartMovement[];
}> {
  const supabase = getSupabaseClient();

  const [partRes, movRes] = await Promise.all([
    supabase.from('parts').select('*').eq('id', partId).single(),
    supabase
      .from('part_movements')
      .select(
        `
        *,
        service_order:service_orders!part_movements_service_order_id_fkey (
          id,
          order_number,
          bike_model,
          status
        )
      `,
      )
      .eq('part_id', partId)
      .order('occurred_at', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (partRes.error) throw partRes.error;
  if (movRes.error) throw movRes.error;

  const movements: PartMovement[] = (movRes.data ?? []).map((row) => {
    const rawOrder = row.service_order as unknown as PartMovement['service_order'] | PartMovement['service_order'][];
    return {
      ...row,
      direction: row.direction as PartMovement['direction'],
      reason: row.reason as PartMovement['reason'],
      status: row.status as PartMovement['status'],
      service_order: Array.isArray(rawOrder) ? (rawOrder[0] ?? null) : rawOrder,
    };
  });

  return {
    part: partRes.data,
    movements,
  };
}

export async function listServiceOrdersForLinking(): Promise<ServiceOrderOption[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('service_orders')
    .select('id, order_number, customer_name, bike_model, status')
    .order('opened_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

export async function createPart(params: {
  sku: string;
  name: string;
  unitOfMeasure: string;
  description?: string | null;
  compatibleModels: string[];
  initialQuantity?: number | null;
  initialDateIso?: string | null;
  initialNotes?: string | null;
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_part', {
    p_sku: params.sku,
    p_name: params.name,
    p_unit_of_measure: params.unitOfMeasure,
    p_description: params.description || undefined,
    p_compatible_models: params.compatibleModels,
    p_initial_quantity: params.initialQuantity ?? undefined,
    p_initial_date: params.initialDateIso || undefined,
    p_initial_notes: params.initialNotes || undefined,
  });
  if (error) throw error;
  return data;
}

export async function updatePart(params: {
  partId: string;
  sku: string;
  name: string;
  unitOfMeasure: string;
  description?: string | null;
  compatibleModels: string[];
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('update_part', {
    p_part_id: params.partId,
    p_sku: params.sku,
    p_name: params.name,
    p_unit_of_measure: params.unitOfMeasure,
    p_description: params.description || undefined,
    p_compatible_models: params.compatibleModels,
  });
  if (error) throw error;
  return data;
}

export async function archivePart(partId: string, reason?: string | null) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('archive_part', {
    p_part_id: partId,
    p_reason: reason || undefined,
  });
  if (error) throw error;
  return data;
}

export async function deletePart(partId: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('delete_part', { p_part_id: partId });
  if (error) throw error;
}

export async function registerPartEntry(params: {
  partId: string;
  quantity: number;
  occurredAtIso: string;
  notes?: string | null;
  idempotencyKey: string;
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('register_part_entry', {
    p_part_id: params.partId,
    p_quantity: params.quantity,
    p_occurred_at: params.occurredAtIso,
    p_notes: params.notes || undefined,
    p_idempotency_key: params.idempotencyKey,
  });
  if (error) throw error;
  return data;
}

export async function registerPartExit(params: {
  partId: string;
  quantity: number;
  reason: 'maintenance' | 'sale';
  occurredAtIso: string;
  serviceOrderId?: string | null;
  notes?: string | null;
  idempotencyKey: string;
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('register_part_exit', {
    p_part_id: params.partId,
    p_quantity: params.quantity,
    p_reason: params.reason,
    p_occurred_at: params.occurredAtIso,
    p_service_order_id: params.serviceOrderId || undefined,
    p_notes: params.notes || undefined,
    p_idempotency_key: params.idempotencyKey,
  });
  if (error) throw error;
  return data;
}

export async function reversePartMovement(movementId: string, reason: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('reverse_part_movement', {
    p_movement_id: movementId,
    p_reason: reason,
  });
  if (error) throw error;
  return data;
}

export async function linkPartMovementToOs(movementId: string, serviceOrderId: string | null) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('link_part_movement_to_os', {
    p_movement_id: movementId,
    p_service_order_id: serviceOrderId ?? undefined,
  });
  if (error) throw error;
  return data;
}

export async function getPartMetrics(params: {
  startDate: string;
  endDate: string;
}): Promise<PartMetricsResponse> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('get_part_metrics', {
    p_start_date: params.startDate,
    p_end_date: params.endDate,
  });
  if (error) throw error;
  return data as unknown as PartMetricsResponse;
}
