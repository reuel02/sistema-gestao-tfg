export interface PhoneNormalizationResult {
  valid: boolean;
  e164: string | null;
  waDigits: string | null;
  error?: string;
}

export function normalizePhoneToE164(rawInput: string): PhoneNormalizationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { valid: false, e164: null, waDigits: null, error: 'Telefone é obrigatório.' };
  }

  const hasPlusPrefix = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');

  if (hasPlusPrefix) {
    if (!/^[1-9][0-9]{7,14}$/.test(digits)) {
      return {
        valid: false,
        e164: null,
        waDigits: null,
        error: 'Número internacional inválido. Informe código do país e número completo.',
      };
    }
    if (digits.startsWith('55') && digits.length !== 12 && digits.length !== 13) {
      return {
        valid: false,
        e164: null,
        waDigits: null,
        error: 'Número brasileiro deve conter DDD e 8 ou 9 dígitos.',
      };
    }
    return {
      valid: true,
      e164: `+${digits}`,
      waDigits: digits,
    };
  }

  // Sem prefixo "+": interpreta formato brasileiro com DDD (10 ou 11 dígitos) ou já com DDI 55 (12 ou 13 dígitos)
  let brNationalDigits = digits;
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    brNationalDigits = digits.slice(2);
  }

  if (brNationalDigits.length !== 10 && brNationalDigits.length !== 11) {
    return {
      valid: false,
      e164: null,
      waDigits: null,
      error: 'Informe um telefone válido com DDD (ex: (11) 98765-4321) ou DDI +número.',
    };
  }

  const ddd = brNationalDigits.slice(0, 2);
  if (!/^[1-9][1-9]$/.test(ddd)) {
    return {
      valid: false,
      e164: null,
      waDigits: null,
      error: 'DDD inválido.',
    };
  }

  if (brNationalDigits.length === 11 && brNationalDigits[2] !== '9') {
    return {
      valid: false,
      e164: null,
      waDigits: null,
      error: 'Celular com 11 dígitos deve começar com 9 após o DDD.',
    };
  }

  const fullDigits = `55${brNationalDigits}`;
  return {
    valid: true,
    e164: `+${fullDigits}`,
    waDigits: fullDigits,
  };
}

export function formatBrazilianPhoneInput(raw: string): string {
  const trimmed = raw.trimStart();
  if (trimmed.startsWith('+') && !trimmed.startsWith('+55')) {
    return `+${trimmed.slice(1).replace(/[^\d\s()-]/g, '')}`;
  }

  let digits = raw.replace(/\D/g, '');
  const hadCountry55 = trimmed.startsWith('+55') || (digits.startsWith('55') && digits.length > 11);
  if (hadCountry55 && digits.startsWith('55')) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);

  if (digits.length === 0) return hadCountry55 ? '+55 ' : '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function formatPhoneDisplay(e164OrRaw: string): string {
  const norm = normalizePhoneToE164(e164OrRaw);
  if (!norm.valid || !norm.waDigits) return e164OrRaw;
  if (norm.waDigits.startsWith('55')) {
    const local = norm.waDigits.slice(2);
    if (local.length === 11) {
      return `+55 (${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
    }
    if (local.length === 10) {
      return `+55 (${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
    }
  }
  return `+${norm.waDigits}`;
}

export function extractFirstName(fullName: string): string {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  return cleaned.split(' ')[0] ?? '';
}

export function buildWhatsAppCompletionMessage(params: {
  customerName: string;
  orderNumber: string;
  portalUrl?: string | null;
  includePortalLink?: boolean;
}): string {
  const firstName = extractFirstName(params.customerName) || 'cliente';
  const base = `Olá, ${firstName}! A manutenção da sua moto foi finalizada pela TFG Imports. Sua moto já está disponível para retirada. Ordem de serviço: ${params.orderNumber}.`;

  if (params.includePortalLink && params.portalUrl && params.portalUrl.trim().length > 0) {
    return `${base}\n\nAcompanhe o atendimento pelo link: ${params.portalUrl.trim()}`;
  }

  return base;
}

export function buildWhatsAppUrl(phoneInput: string, message: string): string | null {
  const norm = normalizePhoneToE164(phoneInput);
  if (!norm.valid || !norm.waDigits) {
    return null;
  }
  return `https://wa.me/${norm.waDigits}?text=${encodeURIComponent(message)}`;
}
