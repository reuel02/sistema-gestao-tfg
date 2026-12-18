import { describe, expect, it } from 'vitest';
import {
  formatDateBR,
  formatDateTimeBR,
  getDefaultPeriodDates,
  saoPauloDateTimeInputToIso,
} from './datetime';
import { formatBRL, formatBRLInputValue, parseBRLInput } from './currency';
import {
  buildWhatsAppCompletionMessage,
  buildWhatsAppUrl,
  extractFirstName,
  formatBrazilianPhoneInput,
  normalizePhoneToE164,
} from './phone';
import { formatQuantity, parsePositiveQuantity } from './quantity';

describe('format/datetime (America/Sao_Paulo)', () => {
  it('formats date-only ISO strings without UTC day shift', () => {
    expect(formatDateBR('2026-12-18')).toBe('18/12/2026');
  });

  it('formats UTC timestamps in America/Sao_Paulo timezone', () => {
    // 2026-06-15T01:30:00Z = 22:30 do dia 14/06 em São Paulo (UTC-3)
    expect(formatDateTimeBR('2026-06-15T01:30:00Z')).toBe('14/06/2026, 22:30');
  });

  it('computes inclusive 30-day default period in Sao Paulo', () => {
    const ref = new Date('2026-03-30T15:00:00Z');
    expect(getDefaultPeriodDates(30, ref)).toEqual({
      startDate: '2026-03-01',
      endDate: '2026-03-30',
    });
  });

  it('converts Sao Paulo datetime-local string accurately to UTC ISO', () => {
    // 2026-06-15 22:30 BRT (UTC-3) -> 2026-06-16T01:30:00.000Z
    expect(saoPauloDateTimeInputToIso('2026-06-15T22:30')).toBe('2026-06-16T01:30:00.000Z');
  });
});

describe('format/currency (BRL)', () => {
  it('distinguishes null/undefined from zero', () => {
    expect(formatBRL(null)).toBe('Não informado');
    expect(formatBRL(undefined)).toBe('Não informado');
    expect(formatBRL(0)).toMatch(/R\$\s*0,00/);
    expect(formatBRL(1250.5)).toMatch(/R\$\s*1\.250,50/);
  });

  it('parses empty string as valid null, zero as 0, and rejects negative numbers', () => {
    expect(parseBRLInput('')).toEqual({ valid: true, value: null });
    expect(parseBRLInput('0')).toEqual({ valid: true, value: 0 });
    expect(parseBRLInput('0,00')).toEqual({ valid: true, value: 0 });
    expect(parseBRLInput('R$ 1.490,75')).toEqual({ valid: true, value: 1490.75 });
    expect(parseBRLInput('-10')).toEqual({ valid: false, value: null });
    expect(parseBRLInput('abc')).toEqual({ valid: false, value: null });
    expect(formatBRLInputValue(null)).toBe('');
    expect(formatBRLInputValue(0)).toBe('0,00');
  });
});

describe('format/phone and WhatsApp message', () => {
  it('normalizes Brazilian landline and mobile inputs to E.164', () => {
    expect(normalizePhoneToE164('(11) 98765-4321')).toEqual({
      valid: true,
      e164: '+5511987654321',
      waDigits: '5511987654321',
    });
    expect(normalizePhoneToE164('1134567890')).toEqual({
      valid: true,
      e164: '+551134567890',
      waDigits: '551134567890',
    });
    expect(normalizePhoneToE164('+55 21 99988-7766')).toEqual({
      valid: true,
      e164: '+5521999887766',
      waDigits: '5521999887766',
    });
  });

  it('accepts international E.164 and rejects invalid phones', () => {
    expect(normalizePhoneToE164('+1 415 555 2671')).toEqual({
      valid: true,
      e164: '+14155552671',
      waDigits: '14155552671',
    });
    expect(normalizePhoneToE164('11876543210').valid).toBe(false);
    expect(normalizePhoneToE164('123').valid).toBe(false);
    expect(formatBrazilianPhoneInput('11987654321')).toBe('(11) 98765-4321');
  });

  it('builds exact WhatsApp completion message and safely encodes URL', () => {
    expect(extractFirstName('  Maria   Clara Souza ')).toBe('Maria');

    const msgWithoutLink = buildWhatsAppCompletionMessage({
      customerName: 'João Pedro Silva',
      orderNumber: 'OS-2026-1001',
      portalUrl: 'https://app.tfg.local/acompanhar#token=abc',
      includePortalLink: false,
    });
    expect(msgWithoutLink).toBe(
      'Olá, João! A manutenção da sua moto foi finalizada pela TFG Imports. Sua moto já está disponível para retirada. Ordem de serviço: OS-2026-1001.',
    );

    const msgWithLink = buildWhatsAppCompletionMessage({
      customerName: 'João Pedro Silva',
      orderNumber: 'OS-2026-1001',
      portalUrl: 'https://app.tfg.local/acompanhar#token=abc',
      includePortalLink: true,
    });
    expect(msgWithLink).toContain('Acompanhe o atendimento pelo link: https://app.tfg.local/acompanhar#token=abc');

    const url = buildWhatsAppUrl('+5511987654321', msgWithLink);
    expect(url).toMatch(/^https:\/\/wa\.me\/5511987654321\?text=/);
    expect(decodeURIComponent(url!.split('?text=')[1]!)).toBe(msgWithLink);
    expect(buildWhatsAppUrl('invalid', msgWithoutLink)).toBeNull();
  });
});

describe('format/quantity', () => {
  it('formats quantities with unit labels and parses decimal commas or dots', () => {
    expect(formatQuantity(3, 'un')).toBe('3 un');
    expect(formatQuantity(1.5, 'm')).toBe('1,5 m');
    expect(parsePositiveQuantity('1,5')).toEqual({ valid: true, value: 1.5 });
    expect(parsePositiveQuantity('2.75')).toEqual({ valid: true, value: 2.75 });
    expect(parsePositiveQuantity('0')).toEqual({ valid: false, value: null });
    expect(parsePositiveQuantity('-2')).toEqual({ valid: false, value: null });
  });
});
