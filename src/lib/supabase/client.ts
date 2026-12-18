import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = ((import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '').replace(
  /\/+$/,
  '',
);
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabaseEnvConfig = {
  url: supabaseUrl,
  anonKey: supabaseAnonKey,
};

let cachedClient: SupabaseClient<Database, 'tfg'> | null = null;

export function getSupabaseClient(): SupabaseClient<Database, 'tfg'> {
  if (!isSupabaseConfigured) {
    throw new Error(
      'Configuração do Supabase ausente: defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.',
    );
  }
  if (!cachedClient) {
    cachedClient = createClient<Database, 'tfg'>(supabaseUrl, supabaseAnonKey, {
      db: { schema: 'tfg' },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return cachedClient;
}
