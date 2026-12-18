import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Max-Age': '86400',
};

const securityHeaders: Record<string, string> = {
  ...corsHeaders,
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate, private',
  'Pragma': 'no-cache',
  'Expires': '0',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(body: Record<string, unknown>, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...securityHeaders,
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

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: securityHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405);
  }

  const url = new URL(req.url);
  if (url.searchParams.has('token')) {
    return jsonResponse(
      { error: 'Envie o token no corpo da requisição, nunca na URL.' },
      400,
    );
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { error: 'Serviço temporariamente indisponível.' },
      503,
    );
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: 'Corpo da requisição inválido.' }, 400);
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
      {
        error:
          'Link de acompanhamento inválido, expirado ou revogado. Entre em contato com a TFG Imports para solicitar um novo link.',
      },
      404,
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: 'tfg' },
  });

  const rateLimitSalt = Deno.env.get('PORTAL_RATE_LIMIT_SALT') ?? 'tfg-portal-rate-v1';
  const ipHash = await sha256Hex(`${rateLimitSalt}:${getClientIpKey(req)}`);

  const { data: rateData, error: rateError } = await supabase.rpc('check_portal_rate_limit', {
    p_key_hash: ipHash,
    p_limit: 60,
    p_window_seconds: 60,
  });

  if (rateError) {
    return jsonResponse(
      { error: 'Não foi possível consultar o atendimento no momento.' },
      500,
    );
  }

  const rateResult = rateData as { allowed?: boolean; retry_after_seconds?: number } | null;
  if (rateResult && rateResult.allowed === false) {
    const retryAfter = String(rateResult.retry_after_seconds ?? 60);
    return jsonResponse(
      {
        error: 'Muitas consultas em sequência. Aguarde alguns instantes e tente novamente.',
      },
      429,
      { 'Retry-After': retryAfter },
    );
  }

  const tokenHash = await sha256Hex(rawToken);
  const { data, error } = await supabase.rpc('get_public_service_order_by_token_hash', {
    p_token_hash: tokenHash,
  });

  if (error) {
    return jsonResponse(
      { error: 'Não foi possível consultar o atendimento no momento.' },
      500,
    );
  }

  const result = data as { found?: boolean } & Record<string, unknown> | null;
  if (!result || result.found !== true) {
    return jsonResponse(
      {
        error:
          'Link de acompanhamento inválido, expirado ou revogado. Entre em contato com a TFG Imports para solicitar um novo link.',
      },
      404,
    );
  }

  return jsonResponse(result, 200);
});
