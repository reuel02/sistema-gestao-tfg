import type { ServiceOrderStatus } from '../oficina/oficina.types';

export interface PortalTimelineItem {
  id: string;
  to_status: ServiceOrderStatus;
  public_note: string | null;
  occurred_at: string;
}

export interface PortalOrderStatus {
  found: true;
  brand: string;
  order_number: string;
  bike_model: string;
  bike_color: string;
  status: ServiceOrderStatus;
  opened_at: string;
  completed_at: string | null;
  last_updated_at: string;
  timeline: PortalTimelineItem[];
}
