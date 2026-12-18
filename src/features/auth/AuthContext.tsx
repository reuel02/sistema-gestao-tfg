import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getSupabaseClient, isSupabaseConfigured } from '../../lib/supabase/client';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';

export interface StaffMemberProfile {
  user_id: string;
  display_name: string;
  email: string;
  role: 'admin' | 'operator';
  is_active: boolean;
}

export type AuthStatus =
  | 'misconfigured'
  | 'loading'
  | 'unauthenticated'
  | 'unauthorized_staff'
  | 'authorized';

interface AuthContextValue {
  status: AuthStatus;
  session: Session | null;
  staff: StaffMemberProfile | null;
  authError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshStaff: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>(
    isSupabaseConfigured ? 'loading' : 'misconfigured',
  );
  const [session, setSession] = useState<Session | null>(null);
  const [staff, setStaff] = useState<StaffMemberProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadStaffForSession = useCallback(async (activeSession: Session | null) => {
    if (!isSupabaseConfigured) {
      setStatus('misconfigured');
      return;
    }

    if (!activeSession) {
      setSession(null);
      setStaff(null);
      setAuthError(null);
      setStatus('unauthenticated');
      return;
    }

    setSession(activeSession);
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc('get_current_staff');

    if (error) {
      setStaff(null);
      setAuthError(getFriendlyErrorMessage(error, 'Não foi possível validar o acesso da equipe.'));
      setStatus('unauthorized_staff');
      return;
    }

    const row = Array.isArray(data) ? data[0] : null;
    if (!row || !row.is_active) {
      setStaff(null);
      setStatus('unauthorized_staff');
      return;
    }

    setStaff({
      user_id: row.user_id,
      display_name: row.display_name,
      email: row.email,
      role: row.role === 'admin' ? 'admin' : 'operator',
      is_active: row.is_active,
    });
    setAuthError(null);
    setStatus('authorized');
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    const supabase = getSupabaseClient();
    let active = true;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAuthError(getFriendlyErrorMessage(error));
        setStatus('unauthenticated');
        return;
      }
      void loadStaffForSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      void loadStaffForSession(nextSession);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadStaffForSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Configuração do Supabase ausente no ambiente.' };
    }
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { error: getFriendlyErrorMessage(error, 'E-mail ou senha inválidos.') };
    }
    await loadStaffForSession(data.session);
    return { error: null };
  }, [loadStaffForSession]);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    queryClient.clear();
    setSession(null);
    setStaff(null);
    setStatus('unauthenticated');
  }, [queryClient]);

  const refreshStaff = useCallback(async () => {
    await loadStaffForSession(session);
  }, [loadStaffForSession, session]);

  return (
    <AuthContext.Provider
      value={{ status, session, staff, authError, signIn, signOut, refreshStaff }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}

export function useStaffDirectory() {
  const { status } = useAuth();

  const query = useQuery({
    queryKey: ['staff-directory'],
    enabled: status === 'authorized',
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<Record<string, string>> => {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('staff_members')
        .select('user_id, display_name');
      if (error) throw error;
      const map: Record<string, string> = {};
      for (const row of data ?? []) {
        map[row.user_id] = row.display_name;
      }
      return map;
    },
  });

  const getStaffName = useCallback(
    (userId: string | null | undefined) => {
      if (!userId) return 'Equipe TFG';
      return query.data?.[userId] ?? 'Membro da equipe';
    },
    [query.data],
  );

  return { staffMap: query.data ?? {}, getStaffName };
}
