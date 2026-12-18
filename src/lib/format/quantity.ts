export function formatQuantity(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return `0 ${unit}`;
  }
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(value);
  return `${formatted} ${unit}`;
}

export function parsePositiveQuantity(raw: string): { valid: boolean; value: number | null } {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) return { valid: false, value: null };

  let normalized = trimmed;
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }

  if (!/^\d+(\.\d{1,3})?$/.test(normalized)) {
    return { valid: false, value: null };
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, value: null };
  }
  return { valid: true, value: Math.round(num * 1000) / 1000 };
}
