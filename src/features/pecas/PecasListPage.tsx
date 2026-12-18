import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Package, Plus, Search } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Pagination } from '../../components/ui/Pagination';
import { PeriodFilter } from '../../components/ui/PeriodFilter';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StatusFeedback';
import { Badge, Card } from '../../components/ui/Surface';
import { getDefaultPeriodDates } from '../../lib/format/datetime';
import { formatQuantity } from '../../lib/format/quantity';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import { PartEntryDialog, PartExitDialog, PartFormDialog } from './PartDialogs';
import { PartMetricsSection } from './PartMetricsSection';
import { getPartMetrics, listParts } from './pecas.repository';
import type { Part } from './pecas.types';

const PAGE_SIZE = 12;

export function PecasListPage() {
  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState(() => getDefaultPeriodDates(30));

  const [createOpen, setCreateOpen] = useState(false);
  const [entryTarget, setEntryTarget] = useState<Part | null>(null);
  const [exitTarget, setExitTarget] = useState<Part | null>(null);

  const listQuery = useQuery({
    queryKey: ['parts', { search, includeArchived, page }],
    queryFn: () =>
      listParts({
        search,
        includeArchived,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const metricsQuery = useQuery({
    queryKey: ['part-metrics', period.startDate, period.endDate],
    queryFn: () => getPartMetrics(period),
  });

  const parts = listQuery.data?.items ?? [];
  const totalCount = listQuery.data?.totalCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-on-surface">Peças</h1>
          <p className="text-sm text-muted">
            Catálogo por SKU gerado automaticamente (unidade fixa UN), histórico auditável e saldo em estoque.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => setCreateOpen(true)}
          className="w-full sm:w-auto"
          icon={<Plus className="h-4 w-4" aria-hidden="true" />}
        >
          Cadastrar peça
        </Button>
      </div>

      {/* Busca e filtros */}
      <Card className="p-4 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted flex-1 md:max-w-md min-w-0">
          Buscar por SKU ou nome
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
              placeholder="Ex: TFG-P-0001 ou Pastilha"
              className="w-full rounded-lg bg-surface-raised border border-outline-strong pl-9 pr-3 py-2 text-sm text-on-surface placeholder:text-muted min-h-[44px]"
            />
          </div>
        </label>

        <label className="inline-flex items-center gap-2.5 text-sm text-on-surface min-h-[44px] cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => {
              setIncludeArchived(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-outline-strong accent-primary"
          />
          <span>Mostrar peças arquivadas</span>
        </label>
      </Card>

      {/* Listagem */}
      {listQuery.isLoading ? (
        <LoadingState label="Carregando catálogo de peças..." />
      ) : listQuery.isError ? (
        <ErrorBanner
          message={getFriendlyErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      ) : parts.length === 0 ? (
        <EmptyState
          icon={<Package className="h-8 w-8" aria-hidden="true" />}
          title={search.trim() ? 'Nenhuma peça encontrada' : 'Nenhuma peça cadastrada ainda'}
          description={
            search.trim()
              ? 'Tente outro SKU ou nome, ou limpe a busca.'
              : 'Cadastre a primeira peça para registrar entradas e saídas por manutenção ou venda.'
          }
          action={
            search.trim() ? (
              <Button variant="secondary" onClick={() => setSearch('')}>
                Limpar busca
              </Button>
            ) : (
              <Button variant="primary" onClick={() => setCreateOpen(true)}>
                Cadastrar peça
              </Button>
            )
          }
        />
      ) : (
        <>
          {/* Grade operacional para celular e tablet (< 1024px) sem cartões aninhados */}
          <div className="space-y-4 lg:hidden">
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {parts.map((part) => (
                <li
                  key={part.id}
                  className="rounded-xl border border-outline bg-surface p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/pecas/${part.id}`}
                          className="font-mono text-xs font-semibold text-primary hover:underline"
                        >
                          {part.sku}
                        </Link>
                        <p className="text-sm font-medium text-on-surface break-words">{part.name}</p>
                      </div>
                      <Badge
                        tone={part.is_archived ? 'neutral' : part.current_balance > 0 ? 'success' : 'warning'}
                        className="shrink-0"
                      >
                        {part.is_archived
                          ? 'Arquivada'
                          : formatQuantity(part.current_balance, part.unit_of_measure)}
                      </Badge>
                    </div>

                    {part.compatible_models.length > 0 && (
                      <p className="text-xs text-muted break-words">
                        Compatível: {part.compatible_models.join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 pt-1">
                    {!part.is_archived && (
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setEntryTarget(part)}
                          className="min-h-[44px]"
                          icon={<ArrowDownLeft className="h-3.5 w-3.5 text-success" aria-hidden="true" />}
                        >
                          Entrada
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setExitTarget(part)}
                          disabled={part.current_balance <= 0}
                          className="min-h-[44px]"
                          icon={<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Saída
                        </Button>
                      </div>
                    )}
                    <Link
                      to={`/pecas/${part.id}`}
                      className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-outline-strong bg-surface-raised text-xs font-medium text-on-surface hover:bg-surface-hover inline-flex items-center justify-center"
                    >
                      Histórico e detalhes
                    </Link>
                  </div>
                </li>
              ))}
            </ul>

            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              totalCount={totalCount}
              onPageChange={setPage}
            />
          </div>

          {/* Tabela desktop (>= 1024px) */}
          <Card className="hidden lg:block p-4 space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-medium text-muted border-b border-outline">
                    <th className="pb-3 pr-4">SKU</th>
                    <th className="pb-3 pr-4">Nome</th>
                    <th className="pb-3 pr-4">Compatibilidade</th>
                    <th className="pb-3 pr-4 text-right">Saldo atual</th>
                    <th className="pb-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {parts.map((part) => (
                    <tr key={part.id} className="hover:bg-surface-raised/60">
                      <td className="py-3 pr-4 font-mono text-xs">
                        <Link to={`/pecas/${part.id}`} className="text-primary hover:underline font-semibold">
                          {part.sku}
                        </Link>
                      </td>
                      <td className="py-3 pr-4">
                        <Link to={`/pecas/${part.id}`} className="font-medium text-on-surface hover:text-primary">
                          {part.name}
                        </Link>
                        {part.is_archived && (
                          <span className="ml-2">
                            <Badge tone="neutral">Arquivada</Badge>
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted">
                        {part.compatible_models.length > 0 ? part.compatible_models.join(', ') : '-'}
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums">
                        <Badge tone={part.current_balance > 0 ? 'success' : 'warning'}>
                          {formatQuantity(part.current_balance, part.unit_of_measure)}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {!part.is_archived && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setEntryTarget(part)}
                              >
                                Registrar entrada
                              </Button>
                              <Button
                                size="sm"
                                variant="primary"
                                disabled={part.current_balance <= 0}
                                onClick={() => setExitTarget(part)}
                              >
                                Registrar saída
                              </Button>
                            </>
                          )}
                          <Link
                            to={`/pecas/${part.id}`}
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
        </>
      )}

      {/* Métricas de saída de peças */}
      <section aria-labelledby="pecas-metricas-titulo" className="space-y-4 pt-2">
        <div className="space-y-1">
          <h2 id="pecas-metricas-titulo" className="text-lg font-semibold text-on-surface">
            Saídas de peças no período
          </h2>
          <p className="text-sm text-muted">
            Separação por motivo (Manutenção vs Venda) pela data da movimentação, excluindo lançamentos revertidos.
          </p>
        </div>

        <PeriodFilter value={period} onChange={setPeriod} />

        <PartMetricsSection
          metrics={metricsQuery.data}
          isLoading={metricsQuery.isLoading}
          error={metricsQuery.error}
          onRetry={() => void metricsQuery.refetch()}
        />
      </section>

      <PartFormDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <PartEntryDialog
        open={Boolean(entryTarget)}
        onClose={() => setEntryTarget(null)}
        part={entryTarget}
      />
      <PartExitDialog
        open={Boolean(exitTarget)}
        onClose={() => setExitTarget(null)}
        part={exitTarget}
      />
    </div>
  );
}
