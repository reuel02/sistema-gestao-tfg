import { useState, type FormEvent } from 'react';
import { LockKeyhole, LogIn, ShieldAlert } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/FormFields';
import { Card } from '../../components/ui/Surface';
import { useAuth } from './AuthContext';

export function LoginPage() {
  const { status, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === 'misconfigured') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-lg p-6 space-y-4">
          <BrandLogo size="lg" subtitle="Gestão Operacional" />
          <div className="rounded-lg border border-warning/40 bg-warning-surface p-4 space-y-2">
            <p className="text-sm font-semibold text-warning flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              Configuração de ambiente pendente
            </p>
            <p className="text-sm text-on-surface leading-relaxed">
              Defina <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-surface-raised">VITE_SUPABASE_URL</code> e{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-surface-raised">VITE_SUPABASE_ANON_KEY</code> no arquivo{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-surface-raised">.env.local</code> seguindo o{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-surface-raised">README.md</code>.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Informe e-mail e senha para entrar.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await signIn(email, password);
      if (result.error) {
        setError(result.error);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <main className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-4">
          <div className="h-24 w-24 rounded-2xl bg-brand-logo-bg border border-outline-strong overflow-hidden flex items-center justify-center shadow-[var(--shadow-elevated)]">
            <img
              src="/brand/tfg-logo.jpg"
              alt="TFG Imports"
              className="h-full w-full object-contain"
              width={150}
              height={150}
            />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-on-surface">
              TFG Imports
            </h1>
            <p className="text-sm text-muted">
              Acesso interno ao painel de motos, peças e oficina
            </p>
          </div>
        </div>

        <Card className="p-6 space-y-5">
          <div className="flex items-center gap-2 text-sm font-medium text-on-surface">
            <LockKeyhole className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Entrar com conta da equipe</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="E-mail"
              type="email"
              name="email"
              autoComplete="email"
              required
              placeholder="equipe@tfgimports.com.br"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <Input
              label="Senha"
              type="password"
              name="password"
              autoComplete="current-password"
              required
              placeholder="Digite sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-danger/40 bg-danger-surface px-3 py-2.5 text-sm text-danger"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              className="w-full"
              icon={<LogIn className="h-4 w-4" aria-hidden="true" />}
            >
              Entrar no painel
            </Button>
          </form>

          <p className="text-xs text-muted leading-relaxed">
            Contas internas são provisionadas pela administração. Não há cadastro público neste painel.
          </p>
        </Card>
      </main>
    </div>
  );
}
