export type PartDirection = 'entry' | 'exit';
export type PartMovementReason = 'initial_balance' | 'purchase' | 'maintenance' | 'sale';
export type PartMovementStatus = 'active' | 'reversed';

export interface Part {
  id: string;
  sku: string;
  name: string;
  unit_of_measure: string;
  description: string | null;
  compatible_models: string[];
  current_balance: number;
  is_archived: boolean;
  archived_at: string | null;
  archived_by: string | null;
  archive_reason: string | null;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface PartMovement {
  id: string;
  part_id: string;
  direction: PartDirection;
  reason: PartMovementReason;
  quantity: number;
  unit_of_measure_snapshot: string;
  occurred_at: string;
  service_order_id: string | null;
  notes: string | null;
  status: PartMovementStatus;
  reversed_at: string | null;
  reversed_by: string | null;
  reversal_reason: string | null;
  created_by: string;
  created_at: string;
  service_order: {
    id: string;
    order_number: string;
    bike_model: string;
    status: string;
  } | null;
}

export interface PartMetricsResponse {
  movement_counts: {
    total_exits: number;
    maintenance_exits: number;
    sale_exits: number;
  };
  totals_by_unit: {
    unit_of_measure: string;
    maintenance_quantity: number;
    sale_quantity: number;
    total_quantity: number;
    maintenance_count: number;
    sale_count: number;
    movement_count: number;
  }[];
  top_parts: {
    part_id: string;
    sku: string;
    name: string;
    unit_of_measure: string;
    maintenance_quantity: number;
    sale_quantity: number;
    total_quantity: number;
    maintenance_count: number;
    sale_count: number;
    total_count: number;
  }[];
}

export const PART_DIRECTION_LABEL: Record<PartDirection, string> = {
  entry: 'Entrada',
  exit: 'Saída',
};

export const PART_REASON_LABEL: Record<PartMovementReason, string> = {
  initial_balance: 'Saldo inicial',
  purchase: 'Entrada / reposição',
  maintenance: 'Manutenção',
  sale: 'Venda',
};
