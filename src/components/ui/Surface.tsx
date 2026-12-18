import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface-raised text-on-surface border-outline-strong',
  primary: 'bg-primary/15 text-primary border-primary/35',
  success: 'bg-success-surface text-success border-success/35',
  warning: 'bg-warning-surface text-warning border-warning/35',
  danger: 'bg-danger-surface text-danger border-danger/35',
  info: 'bg-info-surface text-info border-info/35',
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

interface CardProps {
  children: ReactNode;
  className?: string;
  raised?: boolean;
}

export function Card({ children, className = '', raised = false }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-outline ${raised ? 'bg-surface-raised' : 'bg-surface'} ${className}`}
    >
      {children}
    </div>
  );
}
