import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Link2,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Dialog';
import { ErrorBanner, LoadingState, useToast } from '../../components/ui/StatusFeedback';
import { Badge, Card } from '../../components/ui/Surface';
import { formatDateTimeBR } from '../../lib/format/datetime';
import { formatQuantity } from '../../lib/format/quantity';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import { useStaffDirectory } from '../auth/AuthContext';
import {
  LinkOsDialog,
  PartEntryDialog,
  PartExitDialog,
  PartFormDialog,
  ReverseMovementDialog,
} from './PartDialogs';
import { archivePart, deletePart, getPartDetail } from './pecas.repository';
import { PART_DIRECTION_LABEL, PART_REASON_LABEL, type PartMovement } from './pecas.types';

export function PartDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { getStaffName } = useStaffDirectory();

  const [editOpen, setEditOpen] = useState(false);
  const [entryOpen, setEntryOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<PartMovement | null>(null);
  const [linkTarget, setLinkTarget] = useState<PartMovement | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['part-detail', id],
    enabled: Boolean(id),
    queryFn: () => getPartDetail(id!),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archivePart(id!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['parts'] });
      void queryClient.invalidateQueries({ queryKey: ['part-detail', id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Peça arquivada preservando o histórico de movimentações.');
      setArchiveConfirmOpen(false);
    },
    onError: (err) => setActionError(getFriendlyErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deletePart(id!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['parts'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Peça excluída definitivamente.');
      void navigate('/pecas');
    },
    onError: (err) => setActionError(getFriendlyErrorMessage(err)),
  });

  if (detailQuery.isLoading) {
    return <LoadingState label="Carregando detalhes da peça..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          to="/pecas"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para peças
        </Link>
        <ErrorBanner
          message={getFriendlyErrorMessage(detailQuery.error, 'Peça não encontrada.')}
          onRetry={() => void detailQuery.refetch()}
        />
      </div>
    );
  }

  const { part, movements } = detailQuery.data;
  const hasMovements = movements.length > 0;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          to="/pecas"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para peças
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-on-surface">
                {part.name}
              </h1>
              <Badge tone={part.is_archived ? 'neutral' : part.current_balance > 0 ? 'success' : 'warning'}>
                {part.is_archived
                  ? 'Arquivada'
                  : formatQuantity(part.current_balance, part.unit_of_measure)}
              </Badge>
            </div>
            <p className="text-sm font-mono text-muted">SKU: {part.sku}</p>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
            {!part.is_archived && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => setEntryOpen(true)}
                  icon={<ArrowDownLeft className="h-4 w-4 text-success" aria-hidden="true" />}
                >
                  Registrar entrada
                </Button>
                <Button
                  variant="primary"
                  disabled={part.current_balance <= 0}
                  onClick={() => setExitOpen(true)}
                  icon={<ArrowUpRight className="h-4 w-4" aria-hidden="true" />}
                >
                  Registrar saída
                </Button>
              </>
            )}
            <Button
              variant="secondary"
              onClick={() => setEditOpen(true)}
              icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
            >
              Editar cadastro
            </Button>
            {!part.is_archived && (
              <Button
                variant="secondary"
                onClick={() => {
                  setActionError(null);
                  setArchiveConfirmOpen(true);
                }}
                icon={<Archive className="h-4 w-4" aria-hidden="true" />}
              >
                Arquivar
              </Button>
            )}
            {!hasMovements && (
              <Button
                variant="ghost"
                onClick={() => {
                  setActionError(null);
                  setDeleteConfirmOpen(true);
                }}
                icon={<Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />}
              >
                Excluir
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 space-y-4 lg:col-span-1">
          <h2 className="text-base font-semibold text-on-surface">Dados da peça</h2>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-muted">SKU</dt>
              <dd className="font-mono text-on-surface">{part.sku}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Unidade de medida</dt>
              <dd className="text-on-surface font-mono">{part.unit_of_measure}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Saldo atual em estoque</dt>
              <dd className="text-lg font-semibold text-on-surface tabular-nums">
                {formatQuantity(part.current_balance, part.unit_of_measure)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Modelos compatíveis</dt>
              <dd className="text-on-surface break-words">
                {part.compatible_models.length > 0
                  ? part.compatible_models.join(', ')
                  : 'Não informado'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Descrição</dt>
              <dd className="text-on-surface whitespace-pre-line break-words">
                {part.description ?? 'Nenhuma descrição'}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5 space-y-4 lg:col-span-2">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-on-surface">
              Histórico de movimentações
            </h2>
            <p className="text-xs text-muted">
              Livro-razão auditável: correções são feitas por reversão sem editar saldo manualmente.
            </p>
          </div>

          {movements.length === 0 ? (
            <p className="text-sm text-muted py-4">
              Nenhuma entrada ou saída registrada para esta peça.
            </p>
          ) : (
            <ul className="divide-y divide-outline">
              {movements.map((mov) => {
                const isReversed = mov.status === 'reversed';
                const canLinkOs =
                  !isReversed && mov.direction === 'exit' && mov.reason === 'maintenance';

                return (
                  <li
                    key={mov.id}
                    className={`py-4 first:pt-1 last:pb-1 space-y-2 text-sm ${
                      isReversed ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={mov.direction === 'entry' ? 'success' : 'warning'}>
                          {PART_DIRECTION_LABEL[mov.direction]}
                        </Badge>
                        <Badge tone="neutral">{PART_REASON_LABEL[mov.reason]}</Badge>
                        {isReversed && <Badge tone="danger">Revertida</Badge>}
                        <span className="font-semibold text-on-surface tabular-nums">
                          {mov.direction === 'entry' ? '+' : '-'}
                          {formatQuantity(mov.quantity, mov.unit_of_measure_snapshot)}
                        </span>
                      </div>
                      <span className="text-xs text-muted tabular-nums">
                        {formatDateTimeBR(mov.occurred_at)}
                      </span>
                    </div>

                    <div className="text-xs text-muted space-y-1">
                      <p>Responsável: {getStaffName(mov.created_by)}</p>
                      {mov.service_order && (
                        <p>
                          OS vinculada:{' '}
                          <Link
                            to={`/oficina/${mov.service_order.id}`}
                            className="font-mono text-primary hover:underline"
                          >
                            {mov.service_order.order_number}
                          </Link>{' '}
                          ({mov.service_order.bike_model})
                        </p>
                      )}
                      {mov.notes && <p className="text-on-surface/90">Obs.: {mov.notes}</p>}
                      {isReversed && (
                        <p className="text-danger pt-1">
                          Revertida em {formatDateTimeBR(mov.reversed_at)} por{' '}
                          {getStaffName(mov.reversed_by)}: {mov.reversal_reason}
                        </p>
                      )}
                    </div>

                    {!isReversed && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {canLinkOs && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setLinkTarget(mov)}
                            icon={<Link2 className="h-3.5 w-3.5" aria-hidden="true" />}
                          >
                            {mov.service_order ? 'Alterar OS vinculada' : 'Vincular a OS'}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setReverseTarget(mov)}
                          icon={<RotateCcw className="h-3.5 w-3.5 text-danger" aria-hidden="true" />}
                        >
                          Reverter lançamento
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <PartFormDialog open={editOpen} onClose={() => setEditOpen(false)} editingPart={part} />
      <PartEntryDialog open={entryOpen} onClose={() => setEntryOpen(false)} part={part} />
      <PartExitDialog open={exitOpen} onClose={() => setExitOpen(false)} part={part} />
      <ReverseMovementDialog
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        movement={reverseTarget}
        partName={part.name}
      />
      <LinkOsDialog
        open={Boolean(linkTarget)}
        onClose={() => setLinkTarget(null)}
        movement={linkTarget}
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        onClose={() => setArchiveConfirmOpen(false)}
        onConfirm={() => archiveMutation.mutate()}
        title="Arquivar peça"
        description={
          part.current_balance > 0
            ? `Esta peça ainda possui saldo positivo de ${formatQuantity(part.current_balance, part.unit_of_measure)}. O arquivamento só é permitido após zerar o saldo por saídas ou reversões.`
            : `A peça ${part.name} (${part.sku}) será arquivada preservando todo o histórico.`
        }
        confirmLabel="Arquivar peça"
        variant="primary"
        loading={archiveMutation.isPending}
        error={actionError}
      />

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
        title="Excluir peça definitivamente"
        description={`A peça ${part.name} (${part.sku}) não possui movimentações e será removida definitivamente.`}
        confirmLabel="Excluir definitivamente"
        variant="danger"
        loading={deleteMutation.isPending}
        error={actionError}
      />
    </div>
  );
}
