const BASE_ALLOWED_HEADERS = [
  'authorization',
  'x-client-info',
  'apikey',
  'content-type',
  'x-supabase-api-version',
  'cache-control',
  'pragma',
  'accept',
];

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin')?.trim() || '*';
  const requestedRaw = req.headers.get('access-control-request-headers') ?? '';
  const requestedHeaders = requestedRaw
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter((h) => h.length > 0);

  const mergedHeaders = Array.from(new Set([...BASE_ALLOWED_HEADERS, ...requestedHeaders])).join(
    ', ',
  );

  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': mergedHeaders,
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin, Access-Control-Request-Headers',
  };
}

function jsonResponse(
  req: Request,
  body: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      'Pragma': 'no-cache',
      'Expires': '0',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getClientIpKey(req: Request): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const first = forwardedFor.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown-client';
}

async function callTfgRpc<T>(
  supabaseUrl: string,
  serviceRoleKey: string,
  fnName: string,
  body: Record<string, unknown>,
): Promise<{ data: T | null; error: string | null }> {
  const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/${fnName}`;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`,
        'Content-Profile': 'tfg',
        'Accept-Profile': 'tfg',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        data: null,
        error: `RPC ${fnName} falhou com HTTP ${res.status}${errText ? `: ${errText}` : ''}`,
      };
    }

    const parsed = (await res.json()) as T;
    return { data: parsed, error: null };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : `Falha ao chamar RPC ${fnName}`,
    };
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      status: 200,
      headers: buildCorsHeaders(req),
    });
  }

  try {
    if (req.method !== 'POST') {
      return jsonResponse(req, { error: 'Método não permitido.' }, 405);
    }

    const url = new URL(req.url);
    if (url.searchParams.has('token')) {
      return jsonResponse(
        req,
        { error: 'Envie o token no corpo da requisição, nunca na URL.' },
        400,
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        req,
        { error: 'Serviço temporariamente indisponível.' },
        503,
      );
    }

    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      return jsonResponse(req, { error: 'Corpo da requisição inválido.' }, 400);
    }

    const rawToken =
      typeof payload === 'object' &&
      payload !== null &&
      'token' in payload &&
      typeof (payload as { token: unknown }).token === 'string'
        ? (payload as { token: string }).token.trim()
        : '';

    if (!/^[A-Za-z0-9_-]{22,128}$/.test(rawToken)) {
      return jsonResponse(
        req,
        {
          error:
            'Link de acompanhamento inválido, expirado ou revogado. Entre em contato com a TFG Imports para solicitar um novo link.',
        },
        404,
      );
    }

    const rateLimitSalt = Deno.env.get('PORTAL_RATE_LIMIT_SALT') ?? 'tfg-portal-rate-v1';
    const ipHash = await sha256Hex(`${rateLimitSalt}:${getClientIpKey(req)}`);

    const rateRes = await callTfgRpc<{ allowed?: boolean; retry_after_seconds?: number }>(
      supabaseUrl,
      serviceRoleKey,
      'check_portal_rate_limit',
      {
        p_key_hash: ipHash,
        p_limit: 60,
        p_window_seconds: 60,
      },
    );

    if (rateRes.error) {
      return jsonResponse(
        req,
        { error: 'Não foi possível consultar o atendimento no momento.' },
        500,
      );
    }

    if (rateRes.data && rateRes.data.allowed === false) {
      const retryAfter = String(rateRes.data.retry_after_seconds ?? 60);
      return jsonResponse(
        req,
        {
          error: 'Muitas consultas em sequência. Aguarde alguns instantes e tente novamente.',
        },
        429,
        { 'Retry-After': retryAfter },
      );
    }

    const tokenHash = await sha256Hex(rawToken);
    const statusRes = await callTfgRpc<{ found?: boolean } & Record<string, unknown>>(
      supabaseUrl,
      serviceRoleKey,
      'get_public_service_order_by_token_hash',
      {
        p_token_hash: tokenHash,
      },
    );

    if (statusRes.error) {
      return jsonResponse(
        req,
        { error: 'Não foi possível consultar o atendimento no momento.' },
        500,
      );
    }

    if (!statusRes.data || statusRes.data.found !== true) {
      return jsonResponse(
        req,
        {
          error:
            'Link de acompanhamento inválido, expirado ou revogado. Entre em contato com a TFG Imports para solicitar um novo link.',
        },
        404,
      );
    }

    return jsonResponse(req, statusRes.data, 200);
  } catch {
    return jsonResponse(
      req,
      { error: 'Não foi possível consultar o atendimento no momento.' },
      500,
    );
  }
});
