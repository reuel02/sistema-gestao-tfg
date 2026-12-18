import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, ShieldAlert } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { LoadingState } from '../../components/ui/StatusFeedback';
import { Badge, Card } from '../../components/ui/Surface';
import { formatDateTimeBR } from '../../lib/format/datetime';
import { OS_STATUS_LABEL } from '../oficina/oficina.types';
import { getServiceOrderStatusTone } from '../oficina/OficinaListPage';
import { extractPortalTokenFromHash, usePortalPolling } from './usePortalPolling';

export function PortalPage() {
  const [token, setToken] = useState<string | null>(() =>
    extractPortalTokenFromHash(window.location.hash),
  );

  useEffect(() => {
    // Impede indexação do conteúdo privado do cliente por mecanismos de busca.
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow, noarchive';
    document.head.appendChild(meta);
    const prevTitle = document.title;
    document.title = 'Acompanhamento de Manutenção - TFG Imports';

    const handleHashChange = () => {
      setToken(extractPortalTokenFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', handleHashChange);

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      meta.remove();
      document.title = prevTitle;
    };
  }, []);

  const { phase, data, errorMessage, isStale, isRefreshing, refreshNow } = usePortalPolling(token);

  return (
    <div className="min-h-screen bg-background text-on-surface flex flex-col">
      <header className="border-b border-outline bg-surface px-4 sm:px-6 py-4">
        <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <BrandLogo size="md" subtitle="Portal da oficina" />
          {phase === 'ready' && (
            <Button
              size="sm"
              variant="secondary"
              loading={isRefreshing}
              onClick={refreshNow}
              icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            >
              Atualizar agora
            </Button>
          )}
        </div>
      </header>

      <main className="flex-1 px-3.5 sm:px-6 py-5 sm:py-6 max-w-2xl w-full mx-auto space-y-5">
        {phase === 'missing_token' && (
          <Card className="p-6 space-y-3 text-center">
            <ShieldAlert className="h-8 w-8 text-warning mx-auto" aria-hidden="true" />
            <h1 className="text-lg font-semibold text-on-surface">
              Link de acompanhamento incompleto
            </h1>
            <p className="text-sm text-muted max-w-md mx-auto">
              Abra o link privado completo enviado pela equipe da TFG Imports ou solicite um novo link diretamente na loja.
            </p>
          </Card>
        )}

        {phase === 'loading' && <LoadingState label="Consultando andamento da sua manutenção..." />}

        {phase === 'invalid_or_expired' && (
          <Card className="p-6 space-y-3 text-center">
            <ShieldAlert className="h-8 w-8 text-danger mx-auto" aria-hidden="true" />
            <h1 className="text-lg font-semibold text-on-surface">
              Link indisponível
            </h1>
            <p className="text-sm text-muted max-w-md mx-auto">
              {errorMessage ??
                'Este link de acompanhamento é inválido, expirou ou foi revogado. Entre em contato com a TFG Imports para solicitar um novo link.'}
            </p>
          </Card>
        )}

        {phase === 'error_no_data' && (
          <Card className="p-6 space-y-4 text-center">
            <AlertTriangle className="h-8 w-8 text-warning mx-auto" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="text-lg font-semibold text-on-surface">
                Não foi possível carregar agora
              </h1>
              <p className="text-sm text-muted">
                {errorMessage ?? 'Verifique sua conexão com a internet e tente novamente.'}
              </p>
            </div>
            <Button variant="primary" onClick={refreshNow} loading={isRefreshing}>
              Atualizar agora
            </Button>
          </Card>
        )}

        {phase === 'ready' && data && (
          <>
            {isStale && (
              <div
                role="alert"
                className="rounded-xl border border-warning/40 bg-warning-surface p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div className="flex items-start gap-2.5 text-warning min-w-0">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="break-words">{errorMessage}</span>
                </div>
                <Button size="sm" variant="secondary" onClick={refreshNow} loading={isRefreshing}>
                  Tentar agora
                </Button>
              </div>
            )}

            <Card className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-medium text-muted">Ordem de serviço</p>
                  <h1 className="text-2xl font-semibold font-mono text-on-surface break-words">
                    {data.order_number}
                  </h1>
                  <p className="text-sm text-on-surface break-words">
                    {data.bike_model} · {data.bike_color}
                  </p>
                </div>
                <Badge tone={getServiceOrderStatusTone(data.status)} className="self-start shrink-0">
                  {data.status === 'completed' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{OS_STATUS_LABEL[data.status]}</span>
                </Badge>
              </div>

              <ol
                aria-label="Etapas do atendimento"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-medium pt-1"
              >
                {(
                  [
                    { key: 'new', label: '1. Novo', reached: true },
                    {
                      key: 'in_progress',
                      label: '2. Em atendimento',
                      reached: data.status === 'in_progress' || data.status === 'completed',
                    },
                    {
                      key: 'completed',
                      label: '3. Finalizado',
                      reached: data.status === 'completed',
                    },
                  ] as const
                ).map((step) => (
                  <li
                    key={step.key}
                    className={`rounded-lg border px-3 py-2.5 ${
                      data.status === step.key
                        ? 'bg-primary/15 border-primary text-primary'
                        : step.reached
                          ? 'bg-surface-raised border-outline-strong text-on-surface'
                          : 'bg-background border-outline text-muted'
                    }`}
                  >
                    {step.label}
                  </li>
                ))}
              </ol>

              <p className="text-xs text-muted tabular-nums pt-1 border-t border-outline">
                Última atualização: {formatDateTimeBR(data.last_updated_at)} · Atualização automática a cada 15s enquanto esta aba estiver aberta.
              </p>
            </Card>

            <Card className="p-4 sm:p-5 space-y-4">
              <h2 className="text-base font-semibold text-on-surface">
                Histórico do atendimento
              </h2>
              {data.timeline.length === 0 ? (
                <p className="text-sm text-muted">Nenhuma atualização registrada ainda.</p>
              ) : (
                <ol className="divide-y divide-outline">
                  {data.timeline.map((item) => (
                    <li key={item.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge tone={getServiceOrderStatusTone(item.to_status)}>
                          {OS_STATUS_LABEL[item.to_status]}
                        </Badge>
                        <span className="text-xs text-muted tabular-nums">
                          {formatDateTimeBR(item.occurred_at)}
                        </span>
                      </div>
                      {item.public_note && (
                        <p className="text-sm text-on-surface whitespace-pre-line break-words">
                          {item.public_note}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </>
        )}
      </main>

      <footer className="border-t border-outline bg-surface px-4 py-4 text-center text-xs text-muted">
        TFG Imports · Acompanhamento exclusivo do atendimento
      </footer>
    </div>
  );
}
