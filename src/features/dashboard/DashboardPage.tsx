import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bike, ClipboardList, Package } from 'lucide-react';
import { PeriodFilter } from '../../components/ui/PeriodFilter';
import { ErrorBanner, LoadingState } from '../../components/ui/StatusFeedback';
import { Card } from '../../components/ui/Surface';
import { getDefaultPeriodDates } from '../../lib/format/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import { BikeMetricsSection } from '../motos/BikeMetricsSection';
import { getBikeMetrics } from '../motos/motos.repository';
import { PartMetricsSection } from '../pecas/PartMetricsSection';
import { getPartMetrics } from '../pecas/pecas.repository';

interface DashboardSnapshot {
  available_bikes: number;
  sold_bikes_total: number;
  active_parts: number;
  zero_balance_parts: number;
  open_service_orders: number;
  new_service_orders: number;
  in_progress_service_orders: number;
  urgent_open_service_orders: number;
}

async function fetchDashboardSnapshot(): Promise<DashboardSnapshot> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('get_dashboard_snapshot');
  if (error) throw error;
  return data as unknown as DashboardSnapshot;
}

export function DashboardPage() {
  const [period, setPeriod] = useState(() => getDefaultPeriodDates(30));
  const [selectedModel, setSelectedModel] = useState<string | null>(null);

  const snapshotQuery = useQuery({
    queryKey: ['dashboard-snapshot'],
    queryFn: fetchDashboardSnapshot,
  });

  const bikeMetricsQuery = useQuery({
    queryKey: ['bike-metrics', period.startDate, period.endDate, selectedModel],
    queryFn: () =>
      getBikeMetrics({
        startDate: period.startDate,
        endDate: period.endDate,
        selectedModel,
      }),
  });

  const partMetricsQuery = useQuery({
    queryKey: ['part-metrics', period.startDate, period.endDate],
    queryFn: () => getPartMetrics(period),
  });

  const snap = snapshotQuery.data;

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-on-surface">Visão geral</h1>
        <p className="text-sm text-muted">
          Saldos operacionais em tempo atual e desempenho do período selecionado no fuso de São Paulo.
        </p>
      </div>

      {/* Saldos atuais (agora) */}
      <section aria-labelledby="saldos-atuais-titulo" className="space-y-3">
        <h2 id="saldos-atuais-titulo" className="text-lg font-semibold text-on-surface">
          Saldos atuais (agora)
        </h2>

        {snapshotQuery.isLoading ? (
          <LoadingState label="Carregando saldos atuais..." />
        ) : snapshotQuery.isError ? (
          <ErrorBanner
            message={getFriendlyErrorMessage(snapshotQuery.error)}
            onRetry={() => void snapshotQuery.refetch()}
          />
        ) : snap ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">Motos disponíveis agora</span>
                <Bike className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="text-3xl font-semibold text-on-surface tabular-nums">
                {snap.available_bikes}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pt-1">
                <span>{snap.sold_bikes_total} vendidas no histórico</span>
                <Link to="/motos" className="text-primary hover:underline font-medium">
                  Ver motos
                </Link>
              </div>
            </Card>

            <Card className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">Peças ativas no catálogo</span>
                <Package className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="text-3xl font-semibold text-on-surface tabular-nums">
                {snap.active_parts}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pt-1">
                <span>{snap.zero_balance_parts} com saldo zerado</span>
                <Link to="/pecas" className="text-primary hover:underline font-medium">
                  Ver peças
                </Link>
              </div>
            </Card>

            <Card className="p-5 space-y-2 sm:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">OS em aberto na oficina</span>
                <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="text-3xl font-semibold text-on-surface tabular-nums">
                {snap.open_service_orders}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted pt-1">
                <span>
                  {snap.new_service_orders} novo · {snap.in_progress_service_orders} em atendimento
                  {snap.urgent_open_service_orders > 0
                    ? ` · ${snap.urgent_open_service_orders} urgente(s)`
                    : ''}
                </span>
                <Link to="/oficina" className="text-primary hover:underline font-medium">
                  Ver oficina
                </Link>
              </div>
            </Card>
          </div>
        ) : null}
      </section>

      {/* Filtro de período compartilhado */}
      <PeriodFilter value={period} onChange={setPeriod} />

      {/* Vendas de motos no período */}
      <section aria-labelledby="resumo-motos-titulo" className="space-y-4">
        <div className="space-y-1">
          <h2 id="resumo-motos-titulo" className="text-lg font-semibold text-on-surface">
            Vendas de motos no período
          </h2>
          <p className="text-sm text-muted">
            Canal líder, ranking de modelos e cores dentro do modelo selecionado (em unidades).
          </p>
        </div>
        <BikeMetricsSection
          metrics={bikeMetricsQuery.data}
          isLoading={bikeMetricsQuery.isLoading}
          error={bikeMetricsQuery.error}
          onRetry={() => void bikeMetricsQuery.refetch()}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
        />
      </section>

      {/* Saídas de peças no período */}
      <section aria-labelledby="resumo-pecas-titulo" className="space-y-4">
        <div className="space-y-1">
          <h2 id="resumo-pecas-titulo" className="text-lg font-semibold text-on-surface">
            Saídas de peças no período
          </h2>
          <p className="text-sm text-muted">
            Comparativo entre saídas para Manutenção e Venda em unidades (UN).
          </p>
        </div>
        <PartMetricsSection
          metrics={partMetricsQuery.data}
          isLoading={partMetricsQuery.isLoading}
          error={partMetricsQuery.error}
          onRetry={() => void partMetricsQuery.refetch()}
        />
      </section>
    </div>
  );
}
