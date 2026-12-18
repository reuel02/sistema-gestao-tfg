export interface BarMetricItem {
  key: string;
  label: string;
  value: number;
  valueLabel: string;
  sharePercent?: number;
  onClick?: () => void;
  selected?: boolean;
}

interface HorizontalBarListProps {
  items: BarMetricItem[];
  emptyMessage?: string;
  ariaLabel: string;
}

export function HorizontalBarList({
  items,
  emptyMessage = 'Nenhum registro no período.',
  ariaLabel,
}: HorizontalBarListProps) {
  if (items.length === 0) {
    return <p className="text-sm text-muted py-3">{emptyMessage}</p>;
  }

  const maxValue = Math.max(...items.map((item) => item.value), 1);

  return (
    <ul aria-label={ariaLabel} className="space-y-3">
      {items.map((item) => {
        const widthPct = item.value === 0 ? 0 : Math.max(4, Math.round((item.value / maxValue) * 100));
        const content = (
          <div className="space-y-1.5 w-full">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className={`font-medium truncate ${item.selected ? 'text-primary' : 'text-on-surface'}`}>
                {item.label}
              </span>
              <span className="text-xs text-muted tabular-nums shrink-0">
                <strong className="text-on-surface font-semibold">{item.valueLabel}</strong>
                {item.sharePercent !== undefined ? ` (${item.sharePercent.toFixed(1).replace('.', ',')}%)` : ''}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-surface-raised overflow-hidden border border-outline">
              <div
                className={`h-full rounded-full transition-[width] duration-300 ${
                  item.selected ? 'bg-primary' : 'bg-primary/80'
                }`}
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );

        return (
          <li key={item.key}>
            {item.onClick ? (
              <button
                type="button"
                onClick={item.onClick}
                aria-pressed={Boolean(item.selected)}
                className={`w-full text-left rounded-lg p-2 -mx-2 transition-colors cursor-pointer ${
                  item.selected
                    ? 'bg-surface-raised border border-primary/40'
                    : 'hover:bg-surface-raised border border-transparent'
                }`}
              >
                {content}
              </button>
            ) : (
              <div>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
