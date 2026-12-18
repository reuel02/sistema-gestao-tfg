import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Surface';
import { ErrorBanner, LoadingState } from '../../components/ui/StatusFeedback';
import { formatQuantity } from '../../lib/format/quantity';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import type { PartMetricsResponse } from './pecas.types';

interface PartMetricsSectionProps {
  metrics: PartMetricsResponse | undefined;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}

export function PartMetricsSection({
  metrics,
  isLoading,
  error,
  onRetry,
}: PartMetricsSectionProps) {
  if (isLoading) {
    return <LoadingState label="Calculando saídas de peças..." />;
  }

  if (error) {
    return <ErrorBanner message={getFriendlyErrorMessage(error)} onRetry={onRetry} />;
  }

  if (!metrics) return null;

  const { movement_counts, totals_by_unit, top_parts } = metrics;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 space-y-1">
          <p className="text-xs font-medium text-muted">Movimentações de saída (período)</p>
          <p className="text-2xl font-semibold text-on-surface tabular-nums">
            {movement_counts.total_exits}
          </p>
          <p className="text-xs text-muted">Contagem de lançamentos ativos (exclui revertidos)</p>
        </Card>

        <Card className="p-4 space-y-1">
          <p className="text-xs font-medium text-muted">Saídas por manutenção</p>
          <p className="text-2xl font-semibold text-warning tabular-nums">
            {movement_counts.maintenance_exits}
          </p>
          <p className="text-xs text-muted">Lançamentos com motivo Manutenção</p>
        </Card>

        <Card className="p-4 space-y-1">
          <p className="text-xs font-medium text-muted">Saídas por venda</p>
          <p className="text-2xl font-semibold text-primary tabular-nums">
            {movement_counts.sale_exits}
          </p>
          <p className="text-xs text-muted">Lançamentos com motivo Venda</p>
        </Card>
      </div>

      {movement_counts.total_exits === 0 ? (
        <Card className="p-6 text-center space-y-1">
          <p className="text-base font-medium text-on-surface">Nenhuma saída de peça no período</p>
          <p className="text-sm text-muted">
            Quando houver saídas por manutenção ou venda, os volumes por unidade e peças mais usadas aparecerão aqui.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-5 space-y-4 lg:col-span-1">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-on-surface">
                Quantidade saída por unidade
              </h3>
              <p className="text-xs text-muted">
                Totais contabilizados na unidade fixa UN (ou registro histórico equivalente).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-muted border-b border-outline">
                    <th className="py-2 pr-2 font-medium">Unidade</th>
                    <th className="py-2 pr-2 font-medium text-right">Manutenção</th>
                    <th className="py-2 font-medium text-right">Venda</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {totals_by_unit.map((u) => (
                    <tr key={u.unit_of_measure}>
                      <td className="py-2 pr-2 font-mono text-on-surface">{u.unit_of_measure}</td>
                      <td className="py-2 pr-2 text-right tabular-nums text-warning">
                        {formatQuantity(u.maintenance_quantity, u.unit_of_measure)}
                      </td>
                      <td className="py-2 text-right tabular-nums text-primary">
                        {formatQuantity(u.sale_quantity, u.unit_of_measure)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5 space-y-4 lg:col-span-2">
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-on-surface">
                Peças com mais saídas no período
              </h3>
              <p className="text-xs text-muted">
                Quantidade movimentada e contagem de lançamentos por peça (Manutenção vs Venda).
              </p>
            </div>
            <ul className="divide-y divide-outline md:hidden">
              {top_parts.map((row) => (
                <li key={row.part_id} className="py-3 first:pt-1 last:pb-1 space-y-1.5 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <Link
                      to={`/pecas/${row.part_id}`}
                      className="font-medium text-on-surface hover:text-primary"
                    >
                      {row.name}
                    </Link>
                    <span className="font-semibold text-on-surface tabular-nums whitespace-nowrap">
                      {formatQuantity(row.total_quantity, row.unit_of_measure)}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-muted">{row.sku}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums">
                    <span className="text-warning">
                      Manutenção: {formatQuantity(row.maintenance_quantity, row.unit_of_measure)} ({row.maintenance_count} mov.)
                    </span>
                    <span className="text-primary">
                      Venda: {formatQuantity(row.sale_quantity, row.unit_of_measure)} ({row.sale_count} mov.)
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted border-b border-outline">
                    <th className="pb-2 pr-3 font-medium">Peça</th>
                    <th className="pb-2 pr-3 font-medium text-right">Manutenção</th>
                    <th className="pb-2 pr-3 font-medium text-right">Venda</th>
                    <th className="pb-2 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {top_parts.map((row) => (
                    <tr key={row.part_id}>
                      <td className="py-2.5 pr-3">
                        <Link
                          to={`/pecas/${row.part_id}`}
                          className="font-medium text-on-surface hover:text-primary"
                        >
                          {row.name}
                        </Link>
                        <p className="text-xs font-mono text-muted">{row.sku}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums whitespace-nowrap">
                        <span className="text-warning font-medium">
                          {formatQuantity(row.maintenance_quantity, row.unit_of_measure)}
                        </span>
                        <span className="block text-xs text-muted">
                          {row.maintenance_count} mov.
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums whitespace-nowrap">
                        <span className="text-primary font-medium">
                          {formatQuantity(row.sale_quantity, row.unit_of_measure)}
                        </span>
                        <span className="block text-xs text-muted">{row.sale_count} mov.</span>
                      </td>
                      <td className="py-2.5 text-right tabular-nums font-semibold text-on-surface whitespace-nowrap">
                        {formatQuantity(row.total_quantity, row.unit_of_measure)}
                        <span className="block text-xs font-normal text-muted">
                          {row.total_count} mov.
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
