import { DropdownSelect } from '../../components/ui/DropdownSelect';
import { HorizontalBarList } from '../../components/ui/HorizontalBarList';
import { Badge, Card } from '../../components/ui/Surface';
import { ErrorBanner, LoadingState } from '../../components/ui/StatusFeedback';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import type { BikeMetricsResponse, LeaderSummary } from './motos.types';

function formatLeaderText(leader: LeaderSummary, nounSingular: string): string {
  if (leader.count === 0 || leader.winners.length === 0) {
    return 'Nenhuma venda no período';
  }
  if (leader.is_tie) {
    return `Empate (${leader.count} un cada): ${leader.winners.join(' · ')}`;
  }
  return `${leader.winners[0]} (${leader.count} ${leader.count === 1 ? nounSingular : `${nounSingular}s`})`;
}

interface BikeMetricsSectionProps {
  metrics: BikeMetricsResponse | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  selectedModel: string | null;
  onSelectModel: (modelName: string) => void;
}

export function BikeMetricsSection({
  metrics,
  isLoading,
  error,
  onRetry,
  selectedModel,
  onSelectModel,
}: BikeMetricsSectionProps) {
  if (isLoading) {
    return <LoadingState label="Calculando métricas comerciais..." />;
  }

  if (error) {
    return <ErrorBanner message={getFriendlyErrorMessage(error)} onRetry={onRetry} />;
  }

  if (!metrics) return null;

  const activeModelName = selectedModel ?? metrics.selected_model;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-4 space-y-1">
          <p className="text-xs font-medium text-muted">Estoque disponível (agora)</p>
          <p className="text-2xl font-semibold text-on-surface tabular-nums">
            {metrics.available_stock}
          </p>
          <p className="text-xs text-muted">Unidades físicas prontas para venda</p>
        </Card>

        <Card className="p-4 space-y-1">
          <p className="text-xs font-medium text-muted">Vendidas no período</p>
          <p className="text-2xl font-semibold text-primary tabular-nums">
            {metrics.total_sold}
          </p>
          <p className="text-xs text-muted">Exclui vendas estornadas</p>
        </Card>

        <Card className="p-4 space-y-1">
          <p className="text-xs font-medium text-muted">Canal com mais vendas</p>
          <p className="text-sm font-semibold text-on-surface leading-snug break-words">
            {formatLeaderText(metrics.channel_leader, 'venda')}
          </p>
          {metrics.channel_leader.is_tie && (
            <Badge tone="warning">Empate técnico</Badge>
          )}
        </Card>

        <Card className="p-4 space-y-1">
          <p className="text-xs font-medium text-muted">Modelo líder no período</p>
          <p className="text-sm font-semibold text-on-surface leading-snug break-words">
            {formatLeaderText(metrics.model_leader, 'unidade')}
          </p>
          {metrics.model_leader.is_tie && (
            <Badge tone="warning">Empate técnico</Badge>
          )}
        </Card>
      </div>

      {metrics.total_sold === 0 ? (
        <Card className="p-6 text-center space-y-1">
          <p className="text-base font-medium text-on-surface">Nenhuma venda no período</p>
          <p className="text-sm text-muted">
            Ajuste as datas do filtro ou registre a venda de uma moto disponível para comparar canais, modelos e cores.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <Card className="p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-on-surface">Vendas por canal</h3>
              <p className="text-xs text-muted">Comparação em unidades e participação percentual</p>
            </div>
            <HorizontalBarList
              ariaLabel="Vendas por canal"
              items={metrics.channels.map((c) => ({
                key: c.channel,
                label: c.label,
                value: c.count,
                valueLabel: `${c.count} un`,
                sharePercent: c.share_percent,
              }))}
            />
            <div className="overflow-x-auto pt-2 border-t border-outline">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted border-b border-outline">
                    <th className="py-1.5 font-medium">Canal</th>
                    <th className="py-1.5 font-medium text-right">Unidades</th>
                    <th className="py-1.5 font-medium text-right">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {metrics.channels.map((c) => (
                    <tr key={c.channel}>
                      <td className="py-1.5 text-on-surface">{c.label}</td>
                      <td className="py-1.5 text-right tabular-nums text-on-surface">{c.count}</td>
                      <td className="py-1.5 text-right tabular-nums text-muted">
                        {c.share_percent.toFixed(1).replace('.', ',')}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-on-surface">Modelos mais vendidos</h3>
              <p className="text-xs text-muted">Clique em um modelo para ver as cores vendidas dele</p>
            </div>
            <HorizontalBarList
              ariaLabel="Ranking de modelos"
              items={metrics.models.map((m) => ({
                key: m.model_name,
                label: m.model_name,
                value: m.count,
                valueLabel: `${m.count} un`,
                sharePercent: m.share_percent,
                selected: activeModelName === m.model_name,
                onClick: () => onSelectModel(m.model_name),
              }))}
            />
          </Card>

          <Card className="p-5 space-y-4 md:col-span-2 xl:col-span-1">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-on-surface">
                  Cores do modelo selecionado
                </h3>
                {metrics.selected_model_color_leader.is_tie && (
                  <Badge tone="warning">Empate entre cores</Badge>
                )}
              </div>
              {metrics.models.length > 0 && (
                <div className="space-y-1 text-xs text-muted">
                  <span>Modelo em análise</span>
                  <DropdownSelect
                    ariaLabel="Modelo em análise"
                    value={activeModelName ?? ''}
                    onChange={onSelectModel}
                    searchable
                    searchPlaceholder="Buscar modelo..."
                    options={metrics.models.map((m) => ({
                      value: m.model_name,
                      label: m.model_name,
                      badge: `${m.count} un`,
                    }))}
                  />
                </div>
              )}
            </div>

            <HorizontalBarList
              ariaLabel={`Cores vendidas do modelo ${activeModelName ?? ''}`}
              emptyMessage="Nenhuma venda registrada para este modelo no período."
              items={metrics.selected_model_colors.map((c) => ({
                key: c.color_name,
                label: c.color_name,
                value: c.count,
                valueLabel: `${c.count} un`,
                sharePercent: c.share_percent,
              }))}
            />
          </Card>
        </div>
      )}
    </div>
  );
}
