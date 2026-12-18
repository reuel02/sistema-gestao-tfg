import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, Plus, Search } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { DropdownSelect, type SelectOption } from '../../components/ui/DropdownSelect';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorBanner, LoadingState } from '../../components/ui/StatusFeedback';
import { Badge, Card } from '../../components/ui/Surface';
import { formatDateTimeBR } from '../../lib/format/datetime';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import { listServiceOrders } from './oficina.repository';
import {
  getPriorityDisplayLabel,
  OS_STATUS_LABEL,
  type ServiceOrderPriority,
  type ServiceOrderStatus,
} from './oficina.types';

const PAGE_SIZE = 12;

export function getServiceOrderStatusTone(status: ServiceOrderStatus) {
  switch (status) {
    case 'new':
      return 'info' as const;
    case 'in_progress':
      return 'warning' as const;
    case 'completed':
      return 'success' as const;
  }
}

export function getPriorityTone(priority: ServiceOrderPriority | null) {
  switch (priority) {
    case 'urgent':
      return 'danger' as const;
    case 'high':
      return 'warning' as const;
    case 'medium':
      return 'primary' as const;
    case 'low':
      return 'info' as const;
    default:
      return 'neutral' as const;
  }
}

const OS_STATUS_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Todos os status' },
  { value: 'new', label: 'Novo' },
  { value: 'in_progress', label: 'Em atendimento' },
  { value: 'completed', label: 'Finalizado' },
];

const OS_PRIORITY_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Todas as prioridades' },
  { value: 'urgent', label: 'Urgente' },
  { value: 'high', label: 'Alta' },
  { value: 'medium', label: 'Média' },
  { value: 'low', label: 'Baixa' },
  { value: 'none', label: 'Sem prioridade' },
];

export function OficinaListPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ServiceOrderStatus | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<ServiceOrderPriority | 'none' | 'all'>('all');
  const [page, setPage] = useState(1);

  const listQuery = useQuery({
    queryKey: ['service-orders', { search, statusFilter, priorityFilter, page }],
    queryFn: () =>
      listServiceOrders({
        search,
        status: statusFilter,
        priority: priorityFilter,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const orders = listQuery.data?.items ?? [];
  const totalCount = listQuery.data?.totalCount ?? 0;

  const hasFilters = useMemo(
    () => Boolean(search.trim() || statusFilter !== 'all' || priorityFilter !== 'all'),
    [search, statusFilter, priorityFilter],
  );

  function resetFilters() {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-on-surface">Oficina</h1>
          <p className="text-sm text-muted">
            Ordens de serviço, fotos privadas de entrada, prioridade e acompanhamento do cliente.
          </p>
        </div>

        <Link
          to="/oficina/nova"
          className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-lg bg-primary text-on-primary border border-primary hover:bg-primary-hover text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Abrir ordem de serviço</span>
        </Link>
      </div>

      {/* Filtros */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted min-w-0 sm:col-span-2 lg:col-span-1">
            Buscar por OS, cliente ou modelo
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
                placeholder="Ex: OS-2026-1001, Maria ou City"
                className="w-full rounded-lg bg-surface-raised border border-outline-strong pl-9 pr-3 py-2 text-sm text-on-surface placeholder:text-muted min-h-[44px]"
              />
            </div>
          </label>

          <div className="flex flex-col gap-1 text-xs font-medium text-muted min-w-0">
            <span>Status</span>
            <DropdownSelect
              ariaLabel="Status"
              value={statusFilter}
              onChange={(next) => {
                setStatusFilter(next as ServiceOrderStatus | 'all');
                setPage(1);
              }}
              options={OS_STATUS_OPTIONS}
              searchable={false}
            />
          </div>

          <div className="flex flex-col gap-1 text-xs font-medium text-muted min-w-0">
            <span>Prioridade</span>
            <DropdownSelect
              ariaLabel="Prioridade"
              value={priorityFilter}
              onChange={(next) => {
                setPriorityFilter(next as ServiceOrderPriority | 'none' | 'all');
                setPage(1);
              }}
              options={OS_PRIORITY_OPTIONS}
              searchable={false}
            />
          </div>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <Button size="sm" variant="ghost" onClick={resetFilters}>
              Limpar filtros
            </Button>
          </div>
        )}
      </Card>

      {/* Lista */}
      {listQuery.isLoading ? (
        <LoadingState label="Carregando ordens de serviço..." />
      ) : listQuery.isError ? (
        <ErrorBanner
          message={getFriendlyErrorMessage(listQuery.error)}
          onRetry={() => void listQuery.refetch()}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-8 w-8" aria-hidden="true" />}
          title={hasFilters ? 'Nenhuma OS encontrada com estes filtros' : 'Nenhuma ordem de serviço aberta'}
          description={
            hasFilters
              ? 'Ajuste sua busca ou limpe os filtros para ver todas as ordens de serviço.'
              : 'Abra a primeira ordem de serviço para registrar entrada, fotos e link de acompanhamento.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Limpar filtros
              </Button>
            ) : (
              <Link
                to="/oficina/nova"
                className="min-h-[44px] px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold inline-flex items-center"
              >
                Abrir ordem de serviço
              </Link>
            )
          }
        />
      ) : (
        <>
          {/* Grade operacional para celular e tablet (< 1024px) sem cartões aninhados */}
          <div className="space-y-4 lg:hidden">
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {orders.map((os) => (
                <li
                  key={os.id}
                  className="rounded-xl border border-outline bg-surface p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/oficina/${os.id}`}
                          className="font-mono text-sm font-semibold text-primary hover:underline"
                        >
                          {os.order_number}
                        </Link>
                        <p className="text-sm font-medium text-on-surface truncate">
                          {os.customer_name}
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-end gap-1.5 shrink-0">
                        <Badge tone={getServiceOrderStatusTone(os.status)}>
                          {OS_STATUS_LABEL[os.status]}
                        </Badge>
                        <Badge tone={getPriorityTone(os.priority)}>
                          {getPriorityDisplayLabel(os.priority)}
                        </Badge>
                      </div>
                    </div>

                    <div className="text-xs text-muted space-y-0.5">
                      <p className="text-on-surface/90 break-words">
                        {os.bike_model} · {os.bike_color}
                      </p>
                      <p className="tabular-nums">Abertura: {formatDateTimeBR(os.opened_at)}</p>
                      {os.deadline_days !== null && (
                        <p className="tabular-nums">
                          Prazo informado: {os.deadline_days}{' '}
                          {os.deadline_days === 1 ? 'dia corrido' : 'dias corridos'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-1 flex">
                    <Link
                      to={`/oficina/${os.id}`}
                      className="min-h-[44px] flex-1 sm:flex-none px-3.5 py-2 rounded-lg border border-outline-strong bg-surface-raised text-xs font-medium text-on-surface hover:bg-surface-hover inline-flex items-center justify-center"
                    >
                      Abrir detalhes da OS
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
                    <th className="pb-3 pr-4">OS</th>
                    <th className="pb-3 pr-4">Cliente</th>
                    <th className="pb-3 pr-4">Moto</th>
                    <th className="pb-3 pr-4">Abertura</th>
                    <th className="pb-3 pr-4">Prazo</th>
                    <th className="pb-3 pr-4">Status</th>
                    <th className="pb-3 pr-4">Prioridade</th>
                    <th className="pb-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {orders.map((os) => (
                    <tr key={os.id} className="hover:bg-surface-raised/60">
                      <td className="py-3 pr-4 font-mono">
                        <Link
                          to={`/oficina/${os.id}`}
                          className="text-primary font-semibold hover:underline"
                        >
                          {os.order_number}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 text-on-surface font-medium">{os.customer_name}</td>
                      <td className="py-3 pr-4 text-on-surface">
                        {os.bike_model}
                        <span className="block text-xs text-muted">{os.bike_color}</span>
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted tabular-nums">
                        {formatDateTimeBR(os.opened_at)}
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted tabular-nums">
                        {os.deadline_days !== null
                          ? `${os.deadline_days} ${os.deadline_days === 1 ? 'dia corrido' : 'dias corridos'}`
                          : '-'}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={getServiceOrderStatusTone(os.status)}>
                          {OS_STATUS_LABEL[os.status]}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone={getPriorityTone(os.priority)}>
                          {getPriorityDisplayLabel(os.priority)}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        <Link
                          to={`/oficina/${os.id}`}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-outline-strong bg-surface-raised text-sm font-medium text-on-surface hover:bg-surface-hover inline-flex items-center"
                        >
                          Detalhes
                        </Link>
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
    </div>
  );
}
