export function formatBRL(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return 'Não informado';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function parseBRLInput(raw: string): { valid: boolean; value: number | null } {
  const cleaned = raw.replace(/R\$/gi, '').trim();
  if (cleaned === '') {
    return { valid: true, value: null };
  }

  // Aceita 1.234,56 ou 1234,56 ou 1234.56
  let normalized = cleaned.replace(/\s+/g, '');
  if (normalized.includes(',') && normalized.includes('.')) {
    // Formato pt-BR com separador de milhar e vírgula decimal
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.');
  }

  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) {
    return { valid: false, value: null };
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) {
    return { valid: false, value: null };
  }

  return { valid: true, value: Math.round(num * 100) / 100 };
}

export function formatBRLInputValue(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '';
  }
  return value.toFixed(2).replace('.', ',');
}
