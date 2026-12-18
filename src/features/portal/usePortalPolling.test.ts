import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { supabaseEnvConfig } from '../../lib/supabase/client';
import type { PortalOrderStatus } from './portal.types';
import {
  defaultFetchPortalStatus,
  extractPortalTokenFromHash,
  usePortalPolling,
} from './usePortalPolling';

const sampleStatus: PortalOrderStatus = {
  found: true,
  brand: 'TFG Imports',
  order_number: 'OS-2026-1001',
  bike_model: 'TFG City 2000W',
  bike_color: 'Preto Fosco',
  status: 'in_progress',
  opened_at: '2026-12-18T10:00:00Z',
  completed_at: null,
  last_updated_at: '2026-12-18T10:30:00Z',
  timeline: [
    {
      id: '1',
      to_status: 'new',
      public_note: 'Ordem de serviço aberta.',
      occurred_at: '2026-12-18T10:00:00Z',
    },
  ],
};

describe('portal token hash parser and polling hook', () => {
  const originalUrl = supabaseEnvConfig.url;
  const originalKey = supabaseEnvConfig.anonKey;

  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
  });

  afterEach(() => {
    supabaseEnvConfig.url = originalUrl;
    supabaseEnvConfig.anonKey = originalKey;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('extracts token strictly from URL fragment formats', () => {
    expect(extractPortalTokenFromHash('#token=AbCdEfGhIjKlMnOpQrStUvWxYz')).toBe(
      'AbCdEfGhIjKlMnOpQrStUvWxYz',
    );
    expect(extractPortalTokenFromHash('#AbCdEfGhIjKlMnOpQrStUvWxYz123456')).toBe(
      'AbCdEfGhIjKlMnOpQrStUvWxYz123456',
    );
    expect(extractPortalTokenFromHash('')).toBeNull();
  });

  it('normalizes trailing slash and sets Authorization Bearer only for JWT anon keys', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify(sampleStatus), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    supabaseEnvConfig.url = 'https://projeto-exemplo.supabase.co///';
    supabaseEnvConfig.anonKey = 'header.payload.signature';

    await defaultFetchPortalStatus('AbCdEfGhIjKlMnOpQrStUvWxYz', new AbortController().signal);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [jwtUrl, jwtInit] = fetchMock.mock.calls[0]!;
    expect(jwtUrl).toBe('https://projeto-exemplo.supabase.co/functions/v1/portal-status');
    const jwtHeaders = jwtInit?.headers as Record<string, string>;
    expect(jwtHeaders.apikey).toBe('header.payload.signature');
    expect(jwtHeaders.Authorization).toBe('Bearer header.payload.signature');
    expect(jwtInit?.cache).toBeUndefined();

    supabaseEnvConfig.anonKey = 'sb_publishable_sem_ponto_jwt';
    await defaultFetchPortalStatus('AbCdEfGhIjKlMnOpQrStUvWxYz', new AbortController().signal);

    const [, pubInit] = fetchMock.mock.calls[1]!;
    const pubHeaders = pubInit?.headers as Record<string, string>;
    expect(pubHeaders.apikey).toBe('sb_publishable_sem_ponto_jwt');
    expect(pubHeaders.Authorization).toBeUndefined();
  });

  it('polls every 15s when visible, pauses when hidden, and refreshes immediately on return', async () => {
    const fetcher = vi.fn<() => Promise<PortalOrderStatus>>().mockResolvedValue(sampleStatus);

    const { result } = renderHook(() => usePortalPolling('valid-token-123456789012345', fetcher));

    await act(async () => {
      await Promise.resolve();
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe('ready');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);

    // Aba oculta: deve pausar consultas
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(45_000);
    });
    expect(fetcher).toHaveBeenCalledTimes(2);

    // Retorno para aba visível: consulta imediatamente
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('prevents overlapping in-flight requests on manual refresh', async () => {
    let resolveFirst!: (val: PortalOrderStatus) => void;
    const fetcher = vi.fn(
      () =>
        new Promise<PortalOrderStatus>((resolve) => {
          resolveFirst = resolve;
        }),
    );

    const { result } = renderHook(() => usePortalPolling('valid-token-123456789012345', fetcher));

    await act(async () => {
      await Promise.resolve();
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    act(() => {
      result.current.refreshNow();
      result.current.refreshNow();
    });
    expect(fetcher).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFirst(sampleStatus);
      await Promise.resolve();
    });
    expect(result.current.phase).toBe('ready');
  });

  it('preserves last status with stale indicator and exponential backoff on transient error', async () => {
    const fetcher = vi
      .fn<() => Promise<PortalOrderStatus>>()
      .mockResolvedValueOnce(sampleStatus)
      .mockRejectedValueOnce(new Error('Network offline'))
      .mockResolvedValueOnce({ ...sampleStatus, status: 'completed' });

    const { result } = renderHook(() => usePortalPolling('valid-token-123456789012345', fetcher));

    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.data?.status).toBe('in_progress');
    expect(result.current.isStale).toBe(false);

    // Próximo ciclo falha -> mantém último status e marca stale + dobra intervalo (15s)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(result.current.phase).toBe('ready');
    expect(result.current.data?.status).toBe('in_progress');
    expect(result.current.isStale).toBe(true);
    expect(result.current.nextPollMs).toBe(15_000);

    // Em mais 15s tenta novamente e recupera
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(result.current.data?.status).toBe('completed');
    expect(result.current.isStale).toBe(false);
  });
});
