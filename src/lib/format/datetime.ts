export const SAO_PAULO_TIMEZONE = 'America/Sao_Paulo';

export function formatDateBR(value: string | Date | null | undefined): string {
  if (!value) return '-';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [year, month, day] = value.trim().split('-');
    return `${day}/${month}/${year}`;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: SAO_PAULO_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeBR(value: string | Date | null | undefined): string {
  if (!value) return '-';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: SAO_PAULO_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function getTodaySaoPauloDateString(referenceDate: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SAO_PAULO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(referenceDate);
}

export function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function getDefaultPeriodDates(days: number = 30, referenceDate: Date = new Date()): {
  startDate: string;
  endDate: string;
} {
  const endDate = getTodaySaoPauloDateString(referenceDate);
  const startDate = shiftIsoDate(endDate, -(Math.max(1, days) - 1));
  return { startDate, endDate };
}

function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  const hour = map.hour === 24 ? 0 : (map.hour ?? 0);
  const tzAsUtc = Date.UTC(
    map.year ?? 1970,
    (map.month ?? 1) - 1,
    map.day ?? 1,
    hour,
    map.minute ?? 0,
    map.second ?? 0,
  );
  return Math.round((tzAsUtc - date.getTime()) / 60000);
}

export function getNowSaoPauloDateTimeInput(referenceDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: SAO_PAULO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(referenceDate);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}

export function saoPauloDateTimeInputToIso(localValue: string): string {
  const trimmed = localValue.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(trimmed);
  if (!match) {
    const fallback = new Date(trimmed);
    if (Number.isNaN(fallback.getTime())) {
      throw new Error('Data e hora inválidas.');
    }
    return fallback.toISOString();
  }
  const [, yStr, mStr, dStr, hStr, minStr] = match;
  const guessUtc = new Date(
    Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr), Number(hStr), Number(minStr), 0),
  );
  const offsetMinutes = getTimeZoneOffsetMinutes(guessUtc, SAO_PAULO_TIMEZONE);
  const adjusted = new Date(guessUtc.getTime() - offsetMinutes * 60000);
  const secondOffset = getTimeZoneOffsetMinutes(adjusted, SAO_PAULO_TIMEZONE);
  if (secondOffset !== offsetMinutes) {
    return new Date(guessUtc.getTime() - secondOffset * 60000).toISOString();
  }
  return adjusted.toISOString();
}
