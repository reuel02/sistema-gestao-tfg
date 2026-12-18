export type ServiceOrderStatus = 'new' | 'in_progress' | 'completed';
export type ServiceOrderPriority = 'low' | 'medium' | 'high' | 'urgent';

export const MAX_ENTRY_PHOTOS = 8;
export const MAX_PHOTO_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB
export const ALLOWED_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const OS_PHOTO_BUCKET = 'os-entry-photos';

export interface ServiceOrder {
  id: string;
  order_number: string;
  customer_name: string;
  customer_phone_raw: string;
  customer_phone_e164: string;
  bike_condition: string;
  bike_model: string;
  bike_color: string;
  odometer_km: number;
  service_description: string;
  budget_amount: number | null;
  deadline_days: number | null;
  priority: ServiceOrderPriority | null;
  internal_notes: string | null;
  status: ServiceOrderStatus;
  opened_at: string;
  opened_by: string;
  completed_at: string | null;
  completed_by: string | null;
  updated_at: string;
  updated_by: string;
}

export interface ServiceOrderPhoto {
  id: string;
  service_order_id: string;
  storage_path: string;
  file_name: string;
  mime_type: 'image/jpeg' | 'image/png' | 'image/webp';
  size_bytes: number;
  display_order: number;
  uploaded_by: string;
  created_at: string;
  signedUrl?: string | null;
}

export interface ServiceOrderStatusEvent {
  id: string;
  service_order_id: string;
  from_status: ServiceOrderStatus | null;
  to_status: ServiceOrderStatus;
  public_note: string | null;
  internal_note: string | null;
  occurred_at: string;
  actor_id: string;
}

export interface ServiceOrderAuditLog {
  id: string;
  service_order_id: string;
  action: string;
  summary: string;
  changes: Record<string, unknown>;
  actor_id: string;
  occurred_at: string;
}

export interface ServiceOrderPortalTokenMeta {
  id: string;
  service_order_id: string;
  expires_at: string;
  revoked_at: string | null;
  revoked_by: string | null;
  created_by: string;
  created_at: string;
  last_accessed_at: string | null;
}

export interface LinkedPartMovement {
  id: string;
  part_id: string;
  quantity: number;
  unit_of_measure_snapshot: string;
  occurred_at: string;
  notes: string | null;
  created_by: string;
  part: {
    id: string;
    sku: string;
    name: string;
    unit_of_measure: string;
  } | null;
}

export const OS_STATUS_LABEL: Record<ServiceOrderStatus, string> = {
  new: 'Novo',
  in_progress: 'Em atendimento',
  completed: 'Finalizado',
};

export const OS_PRIORITY_LABEL: Record<ServiceOrderPriority, string> = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
  urgent: 'Urgente',
};

export function getPriorityDisplayLabel(priority: ServiceOrderPriority | null): string {
  return priority ? OS_PRIORITY_LABEL[priority] : 'Sem prioridade';
}
