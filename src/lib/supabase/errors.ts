interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

const DOMAIN_PREFIXES = [
  'FORBIDDEN_STAFF_REQUIRED',
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'ARCHIVED_RECORD',
  'ALREADY_ARCHIVED',
  'MODEL_HAS_HISTORY',
  'COLOR_HAS_HISTORY',
  'CANNOT_RECLASSIFY_SOLD_BIKE',
  'BIKE_NOT_AVAILABLE',
  'SALE_ALREADY_REVERSED',
  'CANNOT_RESTORE_ARCHIVED_BIKE',
  'CANNOT_ARCHIVE_AVAILABLE_BIKE',
  'BIKE_HAS_HISTORY_CANNOT_DELETE',
  'CANNOT_CHANGE_UNIT_WITH_MOVEMENTS',
  'PART_HAS_POSITIVE_BALANCE',
  'PART_HAS_HISTORY_CANNOT_DELETE',
  'INSUFFICIENT_PART_STOCK',
  'MOVEMENT_ALREADY_REVERSED',
  'REVERSAL_WOULD_CREATE_NEGATIVE_STOCK',
  'INVALID_LINK_TARGET',
  'PHOTO_UPLOAD_MISSING',
  'PHOTO_LIMIT_REACHED',
  'MIN_ONE_PHOTO_REQUIRED',
  'SERVICE_ORDER_ALREADY_COMPLETED',
  'INVALID_STATUS_TRANSITION',
] as const;

export function getFriendlyErrorMessage(error: unknown, fallback = 'Não foi possível concluir a operação.'): string {
  if (!error) return fallback;

  if (typeof error === 'string') {
    return cleanDomainMessage(error, fallback);
  }

  const errObj = error as PostgrestLikeError;
  const rawMessage = errObj.message ?? '';

  for (const prefix of DOMAIN_PREFIXES) {
    if (rawMessage.includes(`${prefix}:`)) {
      const idx = rawMessage.indexOf(`${prefix}:`);
      const extracted = rawMessage.slice(idx + prefix.length + 1).trim();
      return extracted || fallback;
    }
  }

  if (errObj.code === '23505') {
    const combined = `${rawMessage} ${errObj.details ?? ''}`.toLowerCase();
    if (combined.includes('normalized_sku')) {
      return 'Já existe uma peça cadastrada com este SKU.';
    }
    if (combined.includes('normalized_internal_code')) {
      return 'Já existe uma moto cadastrada com este identificador interno.';
    }
    if (combined.includes('normalized_chassis') || combined.includes('chassis')) {
      return 'Já existe uma moto cadastrada com este número de chassi/série.';
    }
    if (combined.includes('bike_models')) {
      return 'Já existe um modelo cadastrado com este nome.';
    }
    if (combined.includes('bike_colors')) {
      return 'Já existe uma cor cadastrada com este nome.';
    }
    if (combined.includes('one_active_per_unit')) {
      return 'Esta moto já possui uma venda ativa registrada.';
    }
    return 'Registro duplicado: já existe um item com o mesmo identificador.';
  }

  if (errObj.code === '42501') {
    return 'Você não tem permissão para executar esta operação.';
  }

  if (errObj.code === '23503') {
    return 'Não é possível concluir a ação porque existem registros vinculados.';
  }

  if (rawMessage.toLowerCase().includes('invalid login credentials')) {
    return 'E-mail ou senha inválidos.';
  }

  if (rawMessage.toLowerCase().includes('failed to fetch') || rawMessage.toLowerCase().includes('networkerror')) {
    return 'Falha de conexão com o servidor. Verifique sua rede e tente novamente.';
  }

  return cleanDomainMessage(rawMessage, fallback);
}

function cleanDomainMessage(msg: string, fallback: string): string {
  const trimmed = msg.trim();
  if (!trimmed) return fallback;
  // Evita vazar mensagens internas de SQL/PostgreSQL para o usuário final
  if (/\b(relation|schema|pg_|sql|constraint|violates|function tfg\.)\b/i.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}
