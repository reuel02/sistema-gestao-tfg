import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bike, Plus, Search, Settings2, ShoppingBag } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Pagination } from '../../components/ui/Pagination';
import { PeriodFilter } from '../../components/ui/PeriodFilter';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StatusFeedback';
import { Badge, Card } from '../../components/ui/Surface';
import { formatDateBR, getDefaultPeriodDates } from '../../lib/format/datetime';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import {
  BikeFormDialog,
  CatalogManagerDialog,
  RegisterSaleDialog,
} from './BikeDialogs';
import { BikeMetricsSection } from './BikeMetricsSection';
import {
  getBikeMetrics,
  listBikeColors,
  listBikeModels,
  listBikeUnits,
} from './motos.repository';
import {
  BIKE_STATUS_LABEL,
  type BikeStatus,
  type BikeUnitWithCatalog,
} from './motos.types';

const PAGE_SIZE = 12;

export function getBikeStatusTone(status: BikeStatus) {
  switch (status) {
    case 'available':
      return 'success' as const;
    case 'sold':
      return 'info' as const;
    case 'archived':
      return 'neutral' as const;
  }
}

export function MotosListPage() {
  const [search, setSearch] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [colorFilter, setColorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<BikeStatus | 'all'>('all');
  const [page, setPage] = useState(1);

  const [period, setPeriod] = useState(() => getDefaultPeriodDates(30));
  const [selectedMetricModel, setSelectedMetricModel] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [saleTarget, setSaleTarget] = useState<BikeUnitWithCatalog | null>(null);

  const modelsQuery = useQuery({
    queryKey: ['bike-models'],
    queryFn: () => listBikeModels(true),
  });

  const colorsQuery = useQuery({
    queryKey: ['bike-colors'],
    queryFn: () => listBikeColors(true),
  });

  const listQuery = useQuery({
    queryKey: ['bikes', { search, modelFilter, colorFilter, statusFilter, page }],
    queryFn: () =>
      listBikeUnits({
        search,
        modelId: modelFilter || undefined,
        colorId: colorFilter || undefined,
        status: statusFilter,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const metricsQuery = useQuery({
    queryKey: ['bike-metrics', period.startDate, period.endDate, selectedMetricModel],
    queryFn: () =>
      getBikeMetrics({
        startDate: period.startDate,
        endDate: period.endDate,
        selectedModel: selectedMetricModel,
      }),
  });

  const models = modelsQuery.data ?? [];
  const colors = colorsQuery.data ?? [];
  const bikes = listQuery.data?.items ?? [];
  const totalCount = listQuery.data?.totalCount ?? 0;

  const hasFilters = useMemo(
    () => Boolean(search.trim() || modelFilter || colorFilter || statusFilter !== 'all'),
    [search, modelFilter, colorFilter, statusFilter],
  );

  function resetFilters() {
    setSearch('');
    setModelFilter('');
    setColorFilter('');
    setStatusFilter('all');
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-on-surface">Motos</h1>
          <p className="text-sm text-muted">
            Controle de unidades físicas, vendas por canal e histórico individual.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => setCatalogOpen(true)}
            icon={<Settings2 className="h-4 w-4" aria-hidden="true" />}
          >
            Gerenciar catálogo
          </Button>
          <Button
            variant="primary"
            onClick={() => setCreateOpen(true)}
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Cadastrar moto
          </Button>
        </div>
      </div>

      {/* Filtros do estoque */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Buscar unidade ou chassi
            <div className="relative">
              <Search
                className="h-4 w-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Código, chassi ou observação"
                className="w-full rounded-lg bg-surface-raised border border-outline-strong pl-9 pr-3 py-2 text-sm text-on-surface placeholder:text-muted min-h-[44px]"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Modelo
            <select
              value={modelFilter}
              onChange={(e) => {
                setModelFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg bg-surface-raised border border-outline-strong px-3 py-2 text-sm text-on-surface min-h-[44px]"
            >
              <option value="">Todos os modelos</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.is_archived ? '(arquivado)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Cor
            <select
              value={colorFilter}
              onChange={(e) => {
                setColorFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg bg-surface-raised border border-outline-strong px-3 py-2 text-sm text-on-surface min-h-[44px]"
            >
              <option value="">Todas as cores</option>
              {colors.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.is_archived ? '(arquivada)' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Situação
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as BikeStatus | 'all');
                setPage(1);
              }}
              className="w-full rounded-lg bg-surface-raised border border-outline-strong px-3 py-2 text-sm text-on-surface min-h-[44px]"
            >
              <option value="all">Todas as situações</option>
              <option value="available">Disponível</option>
              <option value="sold">Vendida</option>
              <option value="archived">Arquivada</option>
            </select>
          </label>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" onClick={resetFilters}>
              Limpar filtros
            </Button>
          </div>
        )}
      </Card>

      {/* Listagem */}
      {listQuery.isLoading ? (
        <LoadingState label="Carregando estoque de motos..." />
      ) : listQuery.isError ? (
        <ErrorBanner
          message={getFriendlyErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      ) : bikes.length === 0 ? (
        <EmptyState
          icon={<Bike className="h-8 w-8" aria-hidden="true" />}
          title={hasFilters ? 'Nenhuma moto encontrada com estes filtros' : 'Nenhuma moto cadastrada ainda'}
          description={
            hasFilters
              ? 'Altere os critérios de busca ou limpe os filtros para visualizar todas as unidades.'
              : 'Cadastre modelos, cores e sua primeira unidade física para começar o controle de estoque.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Limpar filtros
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                Cadastrar moto
              </Button>
            )
          }
        />
      ) : (
        <Card className="p-4 space-y-4">
          {/* Lista móvel em coluna única sem cartões aninhados */}
          <ul className="divide-y divide-outline md:hidden">
            {bikes.map((unit) => (
              <li key={unit.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/motos/${unit.id}`}
                      className="font-mono text-sm font-semibold text-primary hover:underline"
                    >
                      {unit.internal_code}
                    </Link>
                    <p className="text-sm font-medium text-on-surface truncate">
                      {unit.model?.name ?? '-'} · {unit.color?.name ?? '-'}
                    </p>
                  </div>
                  <Badge tone={getBikeStatusTone(unit.status)}>
                    {BIKE_STATUS_LABEL[unit.status]}
                  </Badge>
                </div>

                <div className="text-xs text-muted space-y-1">
                  <p>Entrada: {formatDateBR(unit.entry_date)}</p>
                  {unit.chassis_number && (
                    <p className="font-mono">Chassi: {unit.chassis_number}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Link
                    to={`/motos/${unit.id}`}
                    className="min-h-[40px] px-3 py-2 rounded-lg border border-outline-strong bg-surface-raised text-xs font-medium text-on-surface hover:bg-surface-hover inline-flex items-center"
                  >
                    Ver detalhes
                  </Link>
                  {unit.status === 'available' && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setSaleTarget(unit)}
                      icon={<ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />}
                    >
                      Registrar venda
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {/* Tabela desktop */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-muted border-b border-outline">
                  <th className="pb-3 pr-4">Identificador</th>
                  <th className="pb-3 pr-4">Modelo</th>
                  <th className="pb-3 pr-4">Cor</th>
                  <th className="pb-3 pr-4">Entrada</th>
                  <th className="pb-3 pr-4">Situação</th>
                  <th className="pb-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {bikes.map((unit) => (
                  <tr key={unit.id} className="hover:bg-surface-raised/60">
                    <td className="py-3 pr-4">
                      <Link
                        to={`/motos/${unit.id}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        {unit.internal_code}
                      </Link>
                      {unit.chassis_number && (
                        <p className="text-xs font-mono text-muted">{unit.chassis_number}</p>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-on-surface">{unit.model?.name ?? '-'}</td>
                    <td className="py-3 pr-4 text-on-surface">{unit.color?.name ?? '-'}</td>
                    <td className="py-3 pr-4 text-muted tabular-nums">
                      {formatDateBR(unit.entry_date)}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={getBikeStatusTone(unit.status)}>
                        {BIKE_STATUS_LABEL[unit.status]}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {unit.status === 'available' && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => setSaleTarget(unit)}
                          >
                            Registrar venda
                          </Button>
                        )}
                        <Link
                          to={`/motos/${unit.id}`}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-outline-strong bg-surface-raised text-sm font-medium text-on-surface hover:bg-surface-hover inline-flex items-center"
                        >
                          Detalhes
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            totalCount={totalCount}
            onPageChange={setPage}
          />
        </Card>
      )}

      {/* Métricas comerciais do módulo */}
      <section aria-labelledby="motos-metricas-titulo" className="space-y-4 pt-2">
        <div className="space-y-1">
          <h2 id="motos-metricas-titulo" className="text-lg font-semibold text-on-surface">
            Métricas comerciais de motos
          </h2>
          <p className="text-sm text-muted">
            Totais calculados pela data da venda no fuso de São Paulo, excluindo vendas estornadas.
          </p>
        </div>

        <PeriodFilter
          value={period}
          onChange={(next) => {
            setPeriod(next);
          }}
        />

        <BikeMetricsSection
          metrics={metricsQuery.data}
          isLoading={metricsQuery.isLoading}
          error={metricsQuery.error}
          onRetry={() => void metricsQuery.refetch()}
          selectedModel={selectedMetricModel}
          onSelectModel={setSelectedMetricModel}
        />
      </section>

      <BikeFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        models={models}
        colors={colors}
      />

      <RegisterSaleDialog
        open={Boolean(saleTarget)}
        onClose={() => setSaleTarget(null)}
        unit={saleTarget}
      />

      <CatalogManagerDialog
        open={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        models={models}
        colors={colors}
      />
    </div>
  );
}
