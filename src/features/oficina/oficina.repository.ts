import { getSupabaseClient } from '../../lib/supabase/client';
import type { Json } from '../../lib/supabase/database.types';
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MAX_PHOTO_SIZE_BYTES,
  OS_PHOTO_BUCKET,
  type LinkedPartMovement,
  type ServiceOrder,
  type ServiceOrderAuditLog,
  type ServiceOrderPhoto,
  type ServiceOrderPortalTokenMeta,
  type ServiceOrderPriority,
  type ServiceOrderStatus,
  type ServiceOrderStatusEvent,
} from './oficina.types';

export interface ListServiceOrdersParams {
  search?: string;
  status?: ServiceOrderStatus | 'all';
  priority?: ServiceOrderPriority | 'none' | 'all';
  page: number;
  pageSize: number;
}

export async function listServiceOrders(params: ListServiceOrdersParams): Promise<{
  items: ServiceOrder[];
  totalCount: number;
}> {
  const supabase = getSupabaseClient();
  const from = (params.page - 1) * params.pageSize;
  const to = from + params.pageSize - 1;

  let query = supabase
    .from('service_orders')
    .select('*', { count: 'exact' })
    .order('opened_at', { ascending: false })
    .range(from, to);

  if (params.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }
  if (params.priority === 'none') {
    query = query.is('priority', null);
  } else if (params.priority && params.priority !== 'all') {
    query = query.eq('priority', params.priority);
  }

  const cleanSearch = params.search?.trim();
  if (cleanSearch) {
    const escaped = cleanSearch.replace(/[,%()]/g, ' ');
    query = query.or(
      `order_number.ilike.%${escaped}%,customer_name.ilike.%${escaped}%,bike_model.ilike.%${escaped}%`,
    );
  }

  const { data, count, error } = await query;
  if (error) throw error;

  return {
    items: (data ?? []) as ServiceOrder[],
    totalCount: count ?? 0,
  };
}

export async function getServiceOrderDetail(serviceOrderId: string): Promise<{
  order: ServiceOrder;
  photos: ServiceOrderPhoto[];
  statusEvents: ServiceOrderStatusEvent[];
  auditLogs: ServiceOrderAuditLog[];
  portalTokens: ServiceOrderPortalTokenMeta[];
  linkedParts: LinkedPartMovement[];
}> {
  const supabase = getSupabaseClient();

  const [orderRes, photosRes, eventsRes, auditRes, tokensRes, partsRes] = await Promise.all([
    supabase.from('service_orders').select('*').eq('id', serviceOrderId).single(),
    supabase
      .from('service_order_photos')
      .select('*')
      .eq('service_order_id', serviceOrderId)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('service_order_status_events')
      .select('*')
      .eq('service_order_id', serviceOrderId)
      .order('occurred_at', { ascending: true }),
    supabase
      .from('service_order_audit_logs')
      .select('*')
      .eq('service_order_id', serviceOrderId)
      .order('occurred_at', { ascending: false }),
    supabase
      .from('service_order_portal_tokens')
      .select('id, service_order_id, expires_at, revoked_at, revoked_by, created_by, created_at, last_accessed_at')
      .eq('service_order_id', serviceOrderId)
      .order('created_at', { ascending: false }),
    supabase
      .from('part_movements')
      .select(
        `
        id,
        part_id,
        quantity,
        unit_of_measure_snapshot,
        occurred_at,
        notes,
        created_by,
        part:parts!part_movements_part_id_fkey (
          id,
          sku,
          name,
          unit_of_measure
        )
      `,
      )
      .eq('service_order_id', serviceOrderId)
      .eq('status', 'active')
      .order('occurred_at', { ascending: false }),
  ]);

  if (orderRes.error) throw orderRes.error;
  if (photosRes.error) throw photosRes.error;
  if (eventsRes.error) throw eventsRes.error;
  if (auditRes.error) throw auditRes.error;
  if (tokensRes.error) throw tokensRes.error;
  if (partsRes.error) throw partsRes.error;

  const rawPhotos = (photosRes.data ?? []) as ServiceOrderPhoto[];
  let signedUrlMap: Record<string, string | null> = {};

  if (rawPhotos.length > 0) {
    const paths = rawPhotos.map((p) => p.storage_path);
    const { data: signedList } = await supabase.storage
      .from(OS_PHOTO_BUCKET)
      .createSignedUrls(paths, 300);

    if (signedList) {
      signedUrlMap = Object.fromEntries(
        signedList.map((entry) => [entry.path ?? '', entry.signedUrl ?? null]),
      );
    }
  }

  const photos = rawPhotos.map((p) => ({
    ...p,
    signedUrl: signedUrlMap[p.storage_path] ?? null,
  }));

  const linkedParts: LinkedPartMovement[] = (partsRes.data ?? []).map((row) => {
    const rawPart = row.part as unknown as LinkedPartMovement['part'] | LinkedPartMovement['part'][];
    return {
      ...row,
      part: Array.isArray(rawPart) ? (rawPart[0] ?? null) : rawPart,
    };
  });

  return {
    order: orderRes.data as ServiceOrder,
    photos,
    statusEvents: (eventsRes.data ?? []) as ServiceOrderStatusEvent[],
    auditLogs: (auditRes.data ?? []) as ServiceOrderAuditLog[],
    portalTokens: tokensRes.data ?? [],
    linkedParts,
  };
}

export function validatePhotoFile(file: File): string | null {
  if (!ALLOWED_PHOTO_MIME_TYPES.includes(file.type as (typeof ALLOWED_PHOTO_MIME_TYPES)[number])) {
    return `"${file.name}": formato não suportado. Use JPEG, PNG ou WebP.`;
  }
  if (file.size <= 0) {
    return `"${file.name}": arquivo vazio.`;
  }
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return `"${file.name}": tamanho excede o limite de 8 MB.`;
  }
  return null;
}

function getFileExtension(file: File): string {
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  return 'jpg';
}

export interface UploadedPhotoMeta {
  storage_path: string;
  file_name: string;
  mime_type: 'image/jpeg' | 'image/png' | 'image/webp';
  size_bytes: number;
}

export async function uploadStagingPhoto(
  file: File,
  userId: string,
  batchId: string,
): Promise<UploadedPhotoMeta> {
  const validationError = validatePhotoFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const supabase = getSupabaseClient();
  const ext = getFileExtension(file);
  const storagePath = `staging/${userId}/${batchId}/${crypto.randomUUID()}.${ext}`;

  const { error } = await supabase.storage.from(OS_PHOTO_BUCKET).upload(storagePath, file, {
    contentType: file.type,
    upsert: false,
  });

  if (error) {
    throw new Error(`Falha ao enviar "${file.name}". Tente reenviar este arquivo.`);
  }

  return {
    storage_path: storagePath,
    file_name: file.name,
    mime_type: file.type as UploadedPhotoMeta['mime_type'],
    size_bytes: file.size,
  };
}

export async function removeStoragePaths(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const supabase = getSupabaseClient();
  await supabase.storage.from(OS_PHOTO_BUCKET).remove(paths);
}

export async function createServiceOrder(params: {
  customerName: string;
  customerPhoneRaw: string;
  customerPhoneE164: string;
  bikeCondition: string;
  bikeModel: string;
  bikeColor: string;
  odometerKm: number;
  serviceDescription: string;
  budgetAmount: number | null;
  deadlineDays: number | null;
  priority: ServiceOrderPriority | null;
  internalNotes: string | null;
  photos: UploadedPhotoMeta[];
}): Promise<{
  service_order_id: string;
  order_number: string;
  initial_portal_token: string;
  portal_expires_at: string;
}> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_service_order', {
    p_customer_name: params.customerName,
    p_customer_phone_raw: params.customerPhoneRaw,
    p_customer_phone_e164: params.customerPhoneE164,
    p_bike_condition: params.bikeCondition,
    p_bike_model: params.bikeModel,
    p_bike_color: params.bikeColor,
    p_odometer_km: params.odometerKm,
    p_service_description: params.serviceDescription,
    p_budget_amount: params.budgetAmount ?? undefined,
    p_deadline_days: params.deadlineDays ?? undefined,
    p_priority: params.priority ?? undefined,
    p_internal_notes: params.internalNotes ?? undefined,
    p_photos: params.photos as unknown as Json,
  });

  if (error) throw error;
  return data as unknown as {
    service_order_id: string;
    order_number: string;
    initial_portal_token: string;
    portal_expires_at: string;
  };
}

export async function updateServiceOrder(params: {
  serviceOrderId: string;
  customerName: string;
  customerPhoneRaw: string;
  customerPhoneE164: string;
  bikeCondition: string;
  bikeModel: string;
  bikeColor: string;
  odometerKm: number;
  serviceDescription: string;
  budgetAmount: number | null;
  deadlineDays: number | null;
  priority: ServiceOrderPriority | null;
  internalNotes: string | null;
}) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('update_service_order', {
    p_service_order_id: params.serviceOrderId,
    p_customer_name: params.customerName,
    p_customer_phone_raw: params.customerPhoneRaw,
    p_customer_phone_e164: params.customerPhoneE164,
    p_bike_condition: params.bikeCondition,
    p_bike_model: params.bikeModel,
    p_bike_color: params.bikeColor,
    p_odometer_km: params.odometerKm,
    p_service_description: params.serviceDescription,
    p_budget_amount: params.budgetAmount ?? undefined,
    p_deadline_days: params.deadlineDays ?? undefined,
    p_priority: params.priority ?? undefined,
    p_internal_notes: params.internalNotes ?? undefined,
  });
  if (error) throw error;
  return data as ServiceOrder;
}

export async function addServiceOrderPhoto(
  serviceOrderId: string,
  meta: UploadedPhotoMeta,
): Promise<ServiceOrderPhoto> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('add_service_order_photo', {
    p_service_order_id: serviceOrderId,
    p_storage_path: meta.storage_path,
    p_file_name: meta.file_name,
    p_mime_type: meta.mime_type,
    p_size_bytes: meta.size_bytes,
  });
  if (error) throw error;
  return data as ServiceOrderPhoto;
}

export async function removeServiceOrderPhoto(photoId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { data: storagePath, error } = await supabase.rpc('remove_service_order_photo', {
    p_photo_id: photoId,
  });
  if (error) throw error;
  if (typeof storagePath === 'string' && storagePath) {
    await removeStoragePaths([storagePath]);
  }
}

export async function transitionServiceOrderStatus(params: {
  serviceOrderId: string;
  targetStatus: 'in_progress' | 'completed';
  publicNote?: string | null;
  internalNote?: string | null;
  idempotencyKey: string;
}): Promise<ServiceOrder> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('transition_service_order_status', {
    p_service_order_id: params.serviceOrderId,
    p_target_status: params.targetStatus,
    p_public_note: params.publicNote || undefined,
    p_internal_note: params.internalNote || undefined,
    p_idempotency_key: params.idempotencyKey,
  });
  if (error) throw error;
  return data as ServiceOrder;
}

export async function issuePortalToken(serviceOrderId: string, ttlDays = 30): Promise<{
  token_id: string;
  raw_token: string;
  expires_at: string;
}> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('issue_portal_token', {
    p_service_order_id: serviceOrderId,
    p_ttl_days: ttlDays,
  });
  if (error) throw error;
  return data as unknown as {
    token_id: string;
    raw_token: string;
    expires_at: string;
  };
}

export async function revokePortalToken(serviceOrderId: string): Promise<boolean> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('revoke_portal_token', {
    p_service_order_id: serviceOrderId,
  });
  if (error) throw error;
  return Boolean(data);
}
