import { AlertCircle, CheckCircle2, Info, Loader2, ShieldAlert, X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { Button } from './Button';

interface ErrorBannerProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorBanner({
  title = 'Não foi possível carregar os dados',
  message,
  onRetry,
  className = '',
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-danger/40 bg-danger-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-on-surface">{title}</p>
          <p className="text-sm text-danger">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0">
          Tentar novamente
        </Button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-outline bg-surface px-6 py-10 text-center flex flex-col items-center gap-3">
      {icon && <div className="text-muted">{icon}</div>}
      <div className="space-y-1 max-w-md">
        <p className="text-base font-semibold text-on-surface">{title}</p>
        <p className="text-sm text-muted">{description}</p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label = 'Carregando informações...' }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-xl border border-outline bg-surface px-6 py-10 flex items-center justify-center gap-3 text-muted"
    >
      <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 5000);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notificações"
        className="fixed bottom-20 md:bottom-5 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto rounded-xl border px-4 py-3 shadow-[var(--shadow-elevated)] flex items-start justify-between gap-3 ${
              toast.tone === 'success'
                ? 'bg-success-surface border-success/40 text-on-surface'
                : toast.tone === 'error'
                  ? 'bg-danger-surface border-danger/40 text-on-surface'
                  : toast.tone === 'warning'
                    ? 'bg-warning-surface border-warning/40 text-on-surface'
                    : 'bg-surface-raised border-outline-strong text-on-surface'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0">
              {toast.tone === 'success' && <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" aria-hidden="true" />}
              {toast.tone === 'error' && <ShieldAlert className="h-5 w-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />}
              {toast.tone === 'warning' && <AlertCircle className="h-5 w-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />}
              {toast.tone === 'info' && <Info className="h-5 w-5 text-info shrink-0 mt-0.5" aria-hidden="true" />}
              <p className="text-sm leading-snug">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dispensar notificação"
              className="text-muted hover:text-on-surface p-1 rounded cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast deve ser usado dentro de ToastProvider.');
  }
  return ctx;
}
