import { useCallback, useEffect, useRef, useState } from 'react';
import { supabaseEnvConfig } from '../../lib/supabase/client';
import type { PortalOrderStatus } from './portal.types';

export const BASE_POLL_INTERVAL_MS = 15_000;
export const MAX_BACKOFF_INTERVAL_MS = 120_000;

export function extractPortalTokenFromHash(hash: string): string | null {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!clean) return null;
  if (clean.includes('token=')) {
    const params = new URLSearchParams(clean);
    const val = params.get('token')?.trim();
    return val || null;
  }
  const trimmed = clean.trim();
  return /^[A-Za-z0-9_-]{22,128}$/.test(trimmed) ? trimmed : null;
}

export type PortalPollingPhase =
  | 'missing_token'
  | 'loading'
  | 'ready'
  | 'invalid_or_expired'
  | 'error_no_data';

export interface UsePortalPollingResult {
  phase: PortalPollingPhase;
  data: PortalOrderStatus | null;
  errorMessage: string | null;
  isStale: boolean;
  isRefreshing: boolean;
  nextPollMs: number;
  refreshNow: () => void;
}

class PortalHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function isJwtToken(value: string): boolean {
  return /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);
}

export async function defaultFetchPortalStatus(
  token: string,
  signal: AbortSignal,
): Promise<PortalOrderStatus> {
  const baseUrl = supabaseEnvConfig.url.replace(/\/+$/, '');
  const endpoint = `${baseUrl}/functions/v1/portal-status`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (supabaseEnvConfig.anonKey) {
    headers.apikey = supabaseEnvConfig.anonKey;
    if (isJwtToken(supabaseEnvConfig.anonKey)) {
      headers.Authorization = `Bearer ${supabaseEnvConfig.anonKey}`;
    }
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({ token }),
    referrerPolicy: 'no-referrer',
    signal,
  });

  const payload = (await response.json().catch(() => null)) as
    | (PortalOrderStatus & { error?: string })
    | { error?: string }
    | null;

  if (!response.ok) {
    throw new PortalHttpError(
      response.status,
      payload?.error ?? 'Não foi possível consultar o acompanhamento no momento.',
    );
  }

  if (!payload || !('found' in payload) || payload.found !== true) {
    throw new PortalHttpError(404, 'Link de acompanhamento inválido ou expirado.');
  }

  return payload;
}

interface PollingState {
  token: string | null;
  phase: PortalPollingPhase;
  data: PortalOrderStatus | null;
  errorMessage: string | null;
  isStale: boolean;
  isRefreshing: boolean;
  nextPollMs: number;
}

export function usePortalPolling(
  token: string | null,
  fetcher: (token: string, signal: AbortSignal) => Promise<PortalOrderStatus> = defaultFetchPortalStatus,
): UsePortalPollingResult {
  const [state, setState] = useState<PollingState>(() => ({
    token,
    phase: token ? 'loading' : 'missing_token',
    data: null,
    errorMessage: null,
    isStale: false,
    isRefreshing: false,
    nextPollMs: BASE_POLL_INTERVAL_MS,
  }));

  const inFlightRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const failureCountRef = useRef(0);
  const dataRef = useRef<PortalOrderStatus | null>(null);
  const terminalRef = useRef(false);
  const runPollRef = useRef<(manual?: boolean) => Promise<void>>(async () => {});

  const clearScheduledTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleNext = useCallback(
    (delayMs: number) => {
      clearScheduledTimer();
      if (terminalRef.current) return;
      if (document.visibilityState !== 'visible') return;
      timerRef.current = window.setTimeout(() => {
        void runPollRef.current(false);
      }, delayMs);
    },
    [clearScheduledTimer],
  );

  const executePoll = useCallback(
    async (manual = false) => {
      if (!token) return;
      if (terminalRef.current && !manual) return;
      if (inFlightRef.current) return;

      inFlightRef.current = true;

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await fetcher(token, controller.signal);
        failureCountRef.current = 0;
        terminalRef.current = false;
        dataRef.current = result;
        setState({
          token,
          phase: 'ready',
          data: result,
          errorMessage: null,
          isStale: false,
          isRefreshing: false,
          nextPollMs: BASE_POLL_INTERVAL_MS,
        });
        scheduleNext(BASE_POLL_INTERVAL_MS);
      } catch (err) {
        if (controller.signal.aborted) return;

        const status = err instanceof PortalHttpError ? err.status : 0;
        const message =
          err instanceof Error
            ? err.message
            : 'Falha de conexão ao atualizar acompanhamento.';

        if (status === 404) {
          terminalRef.current = true;
          dataRef.current = null;
          clearScheduledTimer();
          setState({
            token,
            phase: 'invalid_or_expired',
            data: null,
            errorMessage:
              message ||
              'Link de acompanhamento inválido, expirado ou revogado. Entre em contato com a TFG Imports.',
            isStale: false,
            isRefreshing: false,
            nextPollMs: BASE_POLL_INTERVAL_MS,
          });
          return;
        }

        failureCountRef.current += 1;
        const backoff = Math.min(
          MAX_BACKOFF_INTERVAL_MS,
          BASE_POLL_INTERVAL_MS * 2 ** (failureCountRef.current - 1),
        );

        setState((prev) => {
          const retained = dataRef.current ?? (prev.token === token ? prev.data : null);
          return {
            token,
            phase: retained ? 'ready' : 'error_no_data',
            data: retained,
            errorMessage: retained
              ? 'Sem conexão ou instabilidade temporária. Exibindo a última atualização obtida.'
              : message,
            isStale: Boolean(retained),
            isRefreshing: false,
            nextPollMs: backoff,
          };
        });

        scheduleNext(backoff);
      } finally {
        inFlightRef.current = false;
      }
    },
    [clearScheduledTimer, fetcher, scheduleNext, token],
  );

  useEffect(() => {
    runPollRef.current = executePoll;
  }, [executePoll]);

  useEffect(() => {
    failureCountRef.current = 0;
    terminalRef.current = false;
    dataRef.current = null;

    if (!token) {
      return;
    }

    let cancelled = false;
    if (document.visibilityState === 'visible') {
      void Promise.resolve().then(() => {
        if (!cancelled) {
          void runPollRef.current(false);
        }
      });
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearScheduledTimer();
      } else if (!terminalRef.current) {
        clearScheduledTimer();
        void executePoll(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearScheduledTimer();
      abortRef.current?.abort();
    };
  }, [clearScheduledTimer, executePoll, token]);

  const refreshNow = useCallback(() => {
    if (!token) return;
    if (inFlightRef.current) return;
    clearScheduledTimer();
    failureCountRef.current = 0;
    setState((prev) => ({ ...prev, token, isRefreshing: true }));
    void executePoll(true);
  }, [clearScheduledTimer, executePoll, token]);

  const effectivePhase: PortalPollingPhase = !token
    ? 'missing_token'
    : state.token !== token
      ? 'loading'
      : state.phase;

  return {
    phase: effectivePhase,
    data: state.token === token ? state.data : null,
    errorMessage: state.token === token ? state.errorMessage : null,
    isStale: state.token === token ? state.isStale : false,
    isRefreshing: state.token === token ? state.isRefreshing : false,
    nextPollMs: state.nextPollMs,
    refreshNow,
  };
}
