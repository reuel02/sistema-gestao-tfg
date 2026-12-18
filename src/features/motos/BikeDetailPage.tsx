import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  Pencil,
  RotateCcw,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Dialog';
import { ErrorBanner, LoadingState, useToast } from '../../components/ui/StatusFeedback';
import { Badge, Card } from '../../components/ui/Surface';
import { formatDateBR, formatDateTimeBR } from '../../lib/format/datetime';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import { useStaffDirectory } from '../auth/AuthContext';
import {
  BikeFormDialog,
  RegisterSaleDialog,
  ReverseSaleDialog,
} from './BikeDialogs';
import {
  archiveBikeUnit,
  deleteBikeUnit,
  getBikeDetail,
  listBikeColors,
  listBikeModels,
} from './motos.repository';
import {
  BIKE_STATUS_LABEL,
  SALE_CHANNEL_LABEL,
  type BikeSale,
} from './motos.types';
import { getBikeStatusTone } from './MotosListPage';

export function BikeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { getStaffName } = useStaffDirectory();

  const [editOpen, setEditOpen] = useState(false);
  const [saleOpen, setSaleOpen] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<BikeSale | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['bike-detail', id],
    enabled: Boolean(id),
    queryFn: () => getBikeDetail(id!),
  });

  const modelsQuery = useQuery({
    queryKey: ['bike-models'],
    queryFn: () => listBikeModels(true),
  });

  const colorsQuery = useQuery({
    queryKey: ['bike-colors'],
    queryFn: () => listBikeColors(true),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveBikeUnit(id!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bikes'] });
      void queryClient.invalidateQueries({ queryKey: ['bike-detail', id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Unidade arquivada preservando todo o histórico.');
      setArchiveConfirmOpen(false);
    },
    onError: (err) => setActionError(getFriendlyErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteBikeUnit(id!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bikes'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Unidade removida do catálogo operacional.');
      void navigate('/motos');
    },
    onError: (err) => setActionError(getFriendlyErrorMessage(err)),
  });

  if (detailQuery.isLoading) {
    return <LoadingState label="Carregando detalhes da moto..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          to="/motos"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para motos
        </Link>
        <ErrorBanner
          message={getFriendlyErrorMessage(detailQuery.error, 'Moto não encontrada.')}
          onRetry={() => void detailQuery.refetch()}
        />
      </div>
    );
  }

  const { unit, sales, events } = detailQuery.data;
  const activeSale = sales.find((s) => s.status === 'active') ?? null;
  const hasAnySales = sales.length > 0;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          to="/motos"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para motos
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight font-mono text-on-surface">
                {unit.internal_code}
              </h1>
              <Badge tone={getBikeStatusTone(unit.status)}>
                {BIKE_STATUS_LABEL[unit.status]}
              </Badge>
            </div>
            <p className="text-sm text-muted">
              {unit.model?.name ?? '-'} · {unit.color?.name ?? '-'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
            {unit.status === 'available' && (
              <Button
                variant="primary"
                onClick={() => setSaleOpen(true)}
                icon={<ShoppingBag className="h-4 w-4" aria-hidden="true" />}
              >
                Registrar venda
              </Button>
            )}
            {activeSale && (
              <Button
                variant="danger"
                onClick={() => setReverseTarget(activeSale)}
                icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
              >
                Estornar venda
              </Button>
            )}
            {unit.status !== 'archived' && (
              <Button
                variant="secondary"
                onClick={() => setEditOpen(true)}
                icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
              >
                Editar cadastro
              </Button>
            )}
            {unit.status === 'sold' && (
              <Button
                variant="secondary"
                onClick={() => {
                  setActionError(null);
                  setArchiveConfirmOpen(true);
                }}
                icon={<Archive className="h-4 w-4" aria-hidden="true" />}
              >
                Arquivar unidade
              </Button>
            )}
            {unit.status === 'available' && !hasAnySales && (
              <Button
                variant="ghost"
                onClick={() => {
                  setActionError(null);
                  setDeleteConfirmOpen(true);
                }}
                icon={<Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />}
              >
                Excluir cadastro
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Dados cadastrais */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 space-y-4 lg:col-span-1">
          <h2 className="text-base font-semibold text-on-surface">Dados da unidade</h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-muted">Identificador interno</dt>
              <dd className="font-mono text-on-surface break-words">{unit.internal_code}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Modelo</dt>
              <dd className="text-on-surface break-words">{unit.model?.name ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Cor</dt>
              <dd className="text-on-surface">{unit.color?.name ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Data de entrada</dt>
              <dd className="text-on-surface tabular-nums">{formatDateBR(unit.entry_date)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Número de série / chassi</dt>
              <dd className="font-mono text-on-surface break-all">{unit.chassis_number ?? 'Não informado'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Observações</dt>
              <dd className="text-on-surface whitespace-pre-line break-words">
                {unit.notes ?? 'Nenhuma observação'}
              </dd>
            </div>
            {unit.archived_at && (
              <div>
                <dt className="text-xs text-muted">Arquivamento</dt>
                <dd className="text-on-surface">
                  {formatDateTimeBR(unit.archived_at)} por {getStaffName(unit.archived_by)}
                  {unit.archive_reason ? ` (${unit.archive_reason})` : ''}
                </dd>
              </div>
            )}
          </dl>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {/* Vendas associadas */}
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-semibold text-on-surface">Registros de venda</h2>
            {sales.length === 0 ? (
              <p className="text-sm text-muted">Nenhuma venda registrada para esta unidade.</p>
            ) : (
              <ul className="divide-y divide-outline">
                {sales.map((sale) => (
                  <li key={sale.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={sale.status === 'active' ? 'info' : 'danger'}>
                          {sale.status === 'active' ? 'Venda ativa' : 'Venda estornada'}
                        </Badge>
                        <span className="font-medium text-on-surface">
                          {SALE_CHANNEL_LABEL[sale.channel]}
                        </span>
                      </div>
                      <span className="text-xs text-muted tabular-nums">
                        {formatDateTimeBR(sale.sold_at)}
                      </span>
                    </div>

                    <div className="text-xs text-muted space-y-1">
                      <p>
                        Snapshot no momento da venda: {sale.model_name_snapshot} ·{' '}
                        {sale.color_name_snapshot}
                      </p>
                      <p>Responsável: {getStaffName(sale.created_by)}</p>
                      {sale.external_reference && (
                        <p className="font-mono text-on-surface">
                          Referência externa: {sale.external_reference}
                        </p>
                      )}
                      {sale.customer_name && <p>Cliente: {sale.customer_name}</p>}
                      {sale.notes && <p>Observação: {sale.notes}</p>}
                      {sale.status === 'reversed' && (
                        <p className="text-danger pt-1">
                          Estornada em {formatDateTimeBR(sale.reversed_at)} por{' '}
                          {getStaffName(sale.reversed_by)}: {sale.reversal_reason}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Histórico cronológico */}
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-semibold text-on-surface">
              Histórico cronológico da unidade
            </h2>
            {events.length === 0 ? (
              <p className="text-sm text-muted">Nenhum evento registrado.</p>
            ) : (
              <ol className="divide-y divide-outline">
                {events.map((ev) => (
                  <li key={ev.id} className="py-3 first:pt-1 last:pb-1 space-y-1 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-on-surface">{ev.summary}</span>
                      <span className="text-xs text-muted tabular-nums">
                        {formatDateTimeBR(ev.occurred_at)}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      Responsável: {getStaffName(ev.actor_id)}
                      {ev.channel ? ` · Canal: ${SALE_CHANNEL_LABEL[ev.channel]}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>

      <BikeFormDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        models={modelsQuery.data ?? []}
        colors={colorsQuery.data ?? []}
        editingUnit={unit}
      />

      <RegisterSaleDialog
        open={saleOpen}
        onClose={() => setSaleOpen(false)}
        unit={unit}
      />

      <ReverseSaleDialog
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        sale={reverseTarget}
        internalCode={unit.internal_code}
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        onConfirm={() => archiveMutation.mutate()}
        title="Arquivar moto vendida"
        description={`A unidade ${unit.internal_code} será arquivada e sairá das listagens operacionais padrão, preservando integralmente suas vendas e histórico.`}
        confirmLabel="Arquivar unidade"
        variant="primary"
        loading={archiveMutation.isPending}
        error={actionError}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Excluir cadastro definitivamente"
        description={`A unidade ${unit.internal_code} não possui vendas vinculadas e será excluída de forma definitiva.`}
        confirmLabel="Excluir definitivamente"
        variant="danger"
        loading={deleteMutation.isPending}
        error={actionError}
      />
    </div>
  );
}
