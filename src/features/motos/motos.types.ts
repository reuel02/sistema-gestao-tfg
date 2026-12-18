export type BikeStatus = 'available' | 'sold' | 'archived';
export type SaleChannel = 'mercado_livre' | 'direct';

export interface BikeModel {
  id: string;
  name: string;
  description: string | null;
  is_archived: boolean;
  created_at: string;
}

export interface BikeColor {
  id: string;
  name: string;
  is_archived: boolean;
  created_at: string;
}

export interface BikeUnitWithCatalog {
  id: string;
  internal_code: string;
  model_id: string;
  color_id: string;
  chassis_number: string | null;
  entry_date: string;
  status: BikeStatus;
  notes: string | null;
  archived_at: string | null;
  archived_by: string | null;
  archive_reason: string | null;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
  model: { id: string; name: string } | null;
  color: { id: string; name: string } | null;
}

export interface BikeSale {
  id: string;
  bike_unit_id: string;
  channel: SaleChannel;
  sold_at: string;
  external_reference: string | null;
  customer_name: string | null;
  notes: string | null;
  model_id_snapshot: string;
  model_name_snapshot: string;
  color_id_snapshot: string;
  color_name_snapshot: string;
  status: 'active' | 'reversed';
  created_by: string;
  created_at: string;
  reversed_at: string | null;
  reversed_by: string | null;
  reversal_reason: string | null;
}

export interface BikeEvent {
  id: string;
  bike_unit_id: string;
  event_type: 'registered' | 'updated' | 'sold' | 'sale_reversed' | 'archived';
  occurred_at: string;
  actor_id: string;
  sale_id: string | null;
  channel: SaleChannel | null;
  summary: string;
  metadata: Record<string, unknown>;
}

export interface LeaderSummary {
  is_tie: boolean;
  winners: string[];
  count: number;
}

export interface BikeMetricsResponse {
  available_stock: number;
  total_sold: number;
  channels: {
    channel: SaleChannel;
    label: string;
    count: number;
    share_percent: number;
  }[];
  channel_leader: LeaderSummary;
  models: {
    model_name: string;
    count: number;
    share_percent: number;
  }[];
  model_leader: LeaderSummary;
  selected_model: string | null;
  selected_model_colors: {
    color_name: string;
    count: number;
    share_percent: number;
  }[];
  selected_model_color_leader: LeaderSummary;
}

export const BIKE_STATUS_LABEL: Record<BikeStatus, string> = {
  available: 'Disponível',
  sold: 'Vendida',
  archived: 'Arquivada',
};

export const SALE_CHANNEL_LABEL: Record<SaleChannel, string> = {
  mercado_livre: 'Mercado Livre',
  direct: 'Venda direta',
};
