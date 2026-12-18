import { getSupabaseClient } from '../../lib/supabase/client';
import type {
  BikeColor,
  BikeEvent,
  BikeMetricsResponse,
  BikeModel,
  BikeSale,
  BikeStatus,
  BikeUnitWithCatalog,
  SaleChannel,
} from './motos.types';

export interface ListBikesParams {
  search?: string;
  modelId?: string;
  colorId?: string;
  status?: BikeStatus | 'all';
  page: number;
  pageSize: number;
}

export async function listBikeModels(includeArchived = true): Promise<BikeModel[]> {
  const supabase = getSupabaseClient();
  let query = supabase
    .from('bike_models')
    .select('id, name, description, is_archived, created_at')
    .order('is_archived', { ascending: true })
    .order('name', { ascending: true });

  if (!includeArchived) {
    query = query.eq('is_archived', false);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function listBikeColors(includeArchived = true): Promise<BikeColor[]> {
  const supabase = getSupabaseClient();
  let query = supabase
    .from('bike_colors')
    .select('id, name, is_archived, created_at')
    .order('is_archived', { ascending: true })
    .order('name', { ascending: true });

  if (!includeArchived) {
    query = query.eq('is_archived', false);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function listBikeUnits(params: ListBikesParams): Promise<{
  items: BikeUnitWithCatalog[];
  totalCount: number;
}> {
  const supabase = getSupabaseClient();
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;

  let query = supabase
    .from('bike_units')
    .select(
      `
      id,
      internal_code,
      model_id,
      color_id,
      chassis_number,
      entry_date,
      status,
      notes,
      archived_at,
      archived_by,
      archive_reason,
      created_by,
      updated_by,
      created_at,
      updated_at,
      model:bike_models!bike_units_model_id_fkey ( id, name ),
      color:bike_colors!bike_units_color_id_fkey ( id, name )
    `,
      { count: 'exact' },
    )
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (params.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }
  if (params.modelId) {
    query = query.eq('model_id', params.modelId);
  }
  if (params.colorId) {
    query = query.eq('color_id', params.colorId);
  }

  const cleanSearch = params.search?.trim();
  if (cleanSearch) {
    const escaped = cleanSearch.replace(/[,%()]/g, ' ');
    query = query.or(
      `internal_code.ilike.%${escaped}%,chassis_number.ilike.%${escaped}%,notes.ilike.%${escaped}%`,
    );
  }

  const { data, count, error } = await query;
  if (error) throw error;

  const items: BikeUnitWithCatalog[] = (data ?? []).map((row) => {
    const rawModel = row.model as unknown as { id: string; name: string } | { id: string; name: string }[] | null;
    const rawColor = row.color as unknown as { id: string; name: string } | { id: string; name: string }[] | null;
    return {
      ...row,
      status: row.status as BikeStatus,
      model: Array.isArray(rawModel) ? (rawModel[0] ?? null) : rawModel,
      color: Array.isArray(rawColor) ? (rawColor[0] ?? null) : rawColor,
    };
  });

  return {
    items,
    totalCount: count ?? 0,
  };
}

export async function getBikeDetail(bikeUnitId: string): Promise<{
  unit: BikeUnitWithCatalog;
  sales: BikeSale[];
  events: BikeEvent[];
}> {
  const supabase = getSupabaseClient();

  const [unitRes, salesRes, eventsRes] = await Promise.all([
    supabase
      .from('bike_units')
      .select(
        `
        id,
        internal_code,
        model_id,
        color_id,
        chassis_number,
        entry_date,
        status,
        notes,
        archived_at,
        archived_by,
        archive_reason,
        created_by,
        updated_by,
        created_at,
        updated_at,
        model:bike_models!bike_units_model_id_fkey ( id, name ),
        color:bike_colors!bike_units_color_id_fkey ( id, name )
      `,
      )
      .eq('id', bikeUnitId)
      .single(),
    supabase
      .from('bike_sales')
      .select('*')
      .eq('bike_unit_id', bikeUnitId)
      .order('sold_at', { ascending: false }),
    supabase
      .from('bike_events')
      .select('*')
      .eq('bike_unit_id', bikeUnitId)
      .order('occurred_at', { ascending: false }),
  ]);

  if (unitRes.error) throw unitRes.error;
  if (salesRes.error) throw salesRes.error;
  if (eventsRes.error) throw eventsRes.error;

  const rawUnit = unitRes.data;
  const rawModel = rawUnit.model as unknown as { id: string; name: string } | { id: string; name: string }[] | null;
  const rawColor = rawUnit.color as unknown as { id: string; name: string } | { id: string; name: string }[] | null;
  const unit: BikeUnitWithCatalog = {
    ...rawUnit,
    status: rawUnit.status as BikeStatus,
    model: Array.isArray(rawModel) ? (rawModel[0] ?? null) : rawModel,
    color: Array.isArray(rawColor) ? (rawColor[0] ?? null) : rawColor,
  };

  return {
    unit,
    sales: (salesRes.data ?? []) as BikeSale[],
    events: (eventsRes.data ?? []) as BikeEvent[],
  };
}

export async function createBikeModel(name: string, description?: string | null) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_bike_model', {
    p_name: name,
    p_description: description || undefined,
  });
  if (error) throw error;
  return data;
}

export async function updateBikeModel(modelId: string, name: string, description?: string | null) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('update_bike_model', {
    p_model_id: modelId,
    p_name: name,
    p_description: description || undefined,
  });
  if (error) throw error;
  return data;
}

export async function archiveBikeModel(modelId: string, archived = true) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('archive_bike_model', {
    p_model_id: modelId,
    p_archived: archived,
  });
  if (error) throw error;
  return data;
}

export async function deleteBikeModel(modelId: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('delete_bike_model', { p_model_id: modelId });
  if (error) throw error;
}

export async function createBikeColor(name: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_bike_color', { p_name: name });
  if (error) throw error;
  return data;
}

export async function updateBikeColor(colorId: string, name: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('update_bike_color', {
    p_color_id: colorId,
    p_name: name,
  });
  if (error) throw error;
  return data;
}

export async function archiveBikeColor(colorId: string, archived = true) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('archive_bike_color', {
    p_color_id: colorId,
    p_archived: archived,
  });
  if (error) throw error;
  return data;
}

export async function deleteBikeColor(colorId: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('delete_bike_color', { p_color_id: colorId });
  if (error) throw error;
}

export async function createBikeUnit(params: {
  modelId: string;
  colorId: string;
  entryDate: string;
  internalCode?: string | null;
  chassisNumber?: string | null;
  notes?: string | null;
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_bike_unit', {
    p_model_id: params.modelId,
    p_color_id: params.colorId,
    p_entry_date: params.entryDate,
    p_internal_code: params.internalCode || undefined,
    p_chassis_number: params.chassisNumber || undefined,
    p_notes: params.notes || undefined,
  });
  if (error) throw error;
  return data;
}

export async function updateBikeUnit(params: {
  bikeUnitId: string;
  internalCode: string;
  modelId: string;
  colorId: string;
  entryDate: string;
  chassisNumber?: string | null;
  notes?: string | null;
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('update_bike_unit', {
    p_bike_unit_id: params.bikeUnitId,
    p_internal_code: params.internalCode,
    p_model_id: params.modelId,
    p_color_id: params.colorId,
    p_entry_date: params.entryDate,
    p_chassis_number: params.chassisNumber || undefined,
    p_notes: params.notes || undefined,
  });
  if (error) throw error;
  return data;
}

export async function registerBikeSale(params: {
  bikeUnitId: string;
  channel: SaleChannel;
  soldAtIso: string;
  externalReference?: string | null;
  customerName?: string | null;
  notes?: string | null;
  idempotencyKey: string;
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('register_bike_sale', {
    p_bike_unit_id: params.bikeUnitId,
    p_channel: params.channel,
    p_sold_at: params.soldAtIso,
    p_external_reference: params.externalReference || undefined,
    p_customer_name: params.customerName || undefined,
    p_notes: params.notes || undefined,
    p_idempotency_key: params.idempotencyKey,
  });
  if (error) throw error;
  return data;
}

export async function reverseBikeSale(saleId: string, reason: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('reverse_bike_sale', {
    p_sale_id: saleId,
    p_reason: reason,
  });
  if (error) throw error;
  return data;
}

export async function archiveBikeUnit(bikeUnitId: string, reason?: string | null) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('archive_bike_unit', {
    p_bike_unit_id: bikeUnitId,
    p_reason: reason || undefined,
  });
  if (error) throw error;
  return data;
}

export async function deleteBikeUnit(bikeUnitId: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('delete_bike_unit', {
    p_bike_unit_id: bikeUnitId,
  });
  if (error) throw error;
}

export async function getBikeMetrics(params: {
  startDate: string;
  endDate: string;
  selectedModel?: string | null;
}): Promise<BikeMetricsResponse> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('get_bike_metrics', {
    p_start_date: params.startDate,
    p_end_date: params.endDate,
    p_selected_model: params.selectedModel || undefined,
  });
  if (error) throw error;
  return data as unknown as BikeMetricsResponse;
}
