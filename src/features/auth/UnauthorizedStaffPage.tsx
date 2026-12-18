import { LogOut, ShieldOff } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Surface';
import { useAuth } from './AuthContext';

export function UnauthorizedStaffPage() {
  const { session, authError, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-5">
        <BrandLogo size="md" subtitle="Acesso restrito" />

        <div className="rounded-xl border border-danger/40 bg-danger-surface p-4 flex items-start gap-3">
          <ShieldOff className="h-5 w-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h1 className="text-base font-semibold text-on-surface">
              Conta sem vínculo ativo na equipe
            </h1>
            <p className="text-sm text-on-surface/90 leading-relaxed">
              {authError ??
                'Esta conta está autenticada, mas não consta como membro ativo da equipe TFG Imports.'}
            </p>
            {session?.user.email && (
              <p className="text-xs text-muted pt-1">
                Sessão atual: <span className="font-mono">{session.user.email}</span>
              </p>
            )}
          </div>
        </div>

        <Button
          variant="secondary"
          className="w-full"
          onClick={() => void signOut()}
          icon={<LogOut className="h-4 w-4" aria-hidden="true" />}
        >
          Sair da conta
        </Button>
      </Card>
    </div>
  );
}
