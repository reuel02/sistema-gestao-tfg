import { useState, type ChangeEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  MessageSquare,
  Pencil,
  Play,
  RefreshCw,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog, Dialog } from '../../components/ui/Dialog';
import { ErrorBanner, LoadingState, useToast } from '../../components/ui/StatusFeedback';
import { Badge, Card } from '../../components/ui/Surface';
import { formatBRL } from '../../lib/format/currency';
import { formatDateTimeBR } from '../../lib/format/datetime';
import {
  buildWhatsAppCompletionMessage,
  buildWhatsAppUrl,
  formatPhoneDisplay,
} from '../../lib/format/phone';
import { formatQuantity } from '../../lib/format/quantity';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import { useAuth, useStaffDirectory } from '../auth/AuthContext';
import {
  addServiceOrderPhoto,
  getServiceOrderDetail,
  issuePortalToken,
  removeServiceOrderPhoto,
  revokePortalToken,
  uploadStagingPhoto,
  validatePhotoFile,
} from './oficina.repository';
import {
  getPriorityDisplayLabel,
  MAX_ENTRY_PHOTOS,
  OS_STATUS_LABEL,
  type ServiceOrderPhoto,
} from './oficina.types';
import { getPriorityTone, getServiceOrderStatusTone } from './OficinaListPage';
import {
  CompleteServiceOrderDialog,
  EditServiceOrderDialog,
  StartAttendanceDialog,
} from './ServiceOrderDialogs';

interface LocationTokenState {
  freshPortalToken?: string;
  freshPortalExpiresAt?: string;
}

export function ServiceOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { staff } = useAuth();
  const { getStaffName } = useStaffDirectory();

  const initialState = (location.state as LocationTokenState | null) ?? null;
  const [issuedTokenState, setIssuedTokenState] = useState<{
    orderId: string | undefined;
    token: string;
    expiresAt: string | null;
  } | null>(() =>
    initialState?.freshPortalToken
      ? {
          orderId: id,
          token: initialState.freshPortalToken,
          expiresAt: initialState.freshPortalExpiresAt ?? null,
        }
      : null,
  );
  const [revokedInSession, setRevokedInSession] = useState(false);
  const [renderedAtMs, setRenderedAtMs] = useState(() => Date.now());

  const [editOpen, setEditOpen] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [includePortalInReopen, setIncludePortalInReopen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<ServiceOrderPhoto | null>(null);
  const [photoRemoveTarget, setPhotoRemoveTarget] = useState<ServiceOrderPhoto | null>(null);
  const [photoActionError, setPhotoActionError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['service-order-detail', id],
    enabled: Boolean(id),
    queryFn: () => getServiceOrderDetail(id!),
  });

  const issueTokenMutation = useMutation({
    mutationFn: () => issuePortalToken(id!, 30),
    onSuccess: (res) => {
      setRevokedInSession(false);
      setIssuedTokenState({
        orderId: id,
        token: res.raw_token,
        expiresAt: res.expires_at,
      });
      setRenderedAtMs(Date.now());
      setPortalError(null);
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail', id] });
      notify('Novo link privado de acompanhamento gerado.');
    },
    onError: (err) => setPortalError(getFriendlyErrorMessage(err)),
  });

  const revokeTokenMutation = useMutation({
    mutationFn: () => revokePortalToken(id!),
    onSuccess: () => {
      setRevokedInSession(true);
      setIssuedTokenState(null);
      setRenderedAtMs(Date.now());
      setPortalError(null);
      setRevokeConfirmOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail', id] });
      notify('Link de acompanhamento revogado.');
    },
    onError: (err) => setPortalError(getFriendlyErrorMessage(err)),
  });

  const removePhotoMutation = useMutation({
    mutationFn: (photoId: string) => removeServiceOrderPhoto(photoId),
    onSuccess: () => {
      setPhotoRemoveTarget(null);
      setPhotoActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail', id] });
      notify('Foto removida da OS.');
    },
    onError: (err) => setPhotoActionError(getFriendlyErrorMessage(err)),
  });

  async function handleAddPhoto(e: ChangeEvent<HTMLInputElement>) {
    setPhotoActionError(null);
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length || !staff || !id || !detailQuery.data) return;

    const currentCount = detailQuery.data.photos.length;
    if (currentCount >= MAX_ENTRY_PHOTOS) {
      setPhotoActionError(`Limite máximo de ${MAX_ENTRY_PHOTOS} fotos atingido.`);
      return;
    }

    const accepted = files.slice(0, MAX_ENTRY_PHOTOS - currentCount);
    setUploadingPhoto(true);
    try {
      const batchId = crypto.randomUUID();
      for (const file of accepted) {
        const err = validatePhotoFile(file);
        if (err) {
          throw new Error(err);
        }
        const meta = await uploadStagingPhoto(file, staff.user_id, batchId);
        await addServiceOrderPhoto(id, meta);
      }
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail', id] });
      notify('Foto(s) adicionada(s) à ordem de serviço.');
    } catch (err) {
      setPhotoActionError(getFriendlyErrorMessage(err));
    } finally {
      setUploadingPhoto(false);
    }
  }

  if (detailQuery.isLoading) {
    return <LoadingState label="Carregando ordem de serviço..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="space-y-4">
        <Link
          to="/oficina"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para oficina
        </Link>
        <ErrorBanner
          message={getFriendlyErrorMessage(detailQuery.error, 'Ordem de serviço não encontrada.')}
          onRetry={() => void detailQuery.refetch()}
        />
      </div>
    );
  }

  const { order, photos, statusEvents, auditLogs, portalTokens, linkedParts } = detailQuery.data;

  const activeIssued =
    issuedTokenState && issuedTokenState.orderId === id ? issuedTokenState : null;
  const freshPortalToken = !revokedInSession
    ? (activeIssued?.token ?? initialState?.freshPortalToken ?? null)
    : null;
  const freshPortalExpiresAt =
    activeIssued?.expiresAt ?? initialState?.freshPortalExpiresAt ?? null;

  const activeTokenMeta = portalTokens.find(
    (t) => t.revoked_at === null && new Date(t.expires_at).getTime() > renderedAtMs,
  );
  const latestTokenMeta = portalTokens[0] ?? null;
  const portalUrl =
    freshPortalToken && activeTokenMeta
      ? `${window.location.origin}/acompanhar#token=${freshPortalToken}`
      : null;

  const reopenedWhatsappMessage = buildWhatsAppCompletionMessage({
    customerName: order.customer_name,
    orderNumber: order.order_number,
    portalUrl,
    includePortalLink: Boolean(portalUrl && includePortalInReopen),
  });
  const reopenedWhatsappUrl = buildWhatsAppUrl(order.customer_phone_e164, reopenedWhatsappMessage);

  async function handleCopyPortalLink() {
    if (!portalUrl) return;
    await navigator.clipboard.writeText(portalUrl);
    notify('Link de acompanhamento copiado.', 'info');
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link
          to="/oficina"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para oficina
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight font-mono text-on-surface">
                {order.order_number}
              </h1>
              <Badge tone={getServiceOrderStatusTone(order.status)}>
                {OS_STATUS_LABEL[order.status]}
              </Badge>
              <Badge tone={getPriorityTone(order.priority)}>
                Prioridade: {getPriorityDisplayLabel(order.priority)}
              </Badge>
            </div>
            <p className="text-sm text-muted">
              {order.customer_name} · {order.bike_model} ({order.bike_color}) · Aberta em{' '}
              {formatDateTimeBR(order.opened_at)} por {getStaffName(order.opened_by)}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
            {order.status === 'new' && (
              <Button
                variant="primary"
                onClick={() => setStartOpen(true)}
                icon={<Play className="h-4 w-4" aria-hidden="true" />}
              >
                Iniciar atendimento
              </Button>
            )}
            {order.status === 'in_progress' && (
              <Button
                variant="primary"
                onClick={() => setCompleteOpen(true)}
                icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              >
                Finalizar ordem de serviço
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => setEditOpen(true)}
              icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
            >
              Editar OS
            </Button>
          </div>
        </div>
      </div>

      {/* Barra de progresso das 3 etapas */}
      <Card className="p-4">
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm" aria-label="Etapas da ordem de serviço">
          {(
            [
              { key: 'new', label: '1. Novo', active: true },
              {
                key: 'in_progress',
                label: '2. Em atendimento',
                active: order.status === 'in_progress' || order.status === 'completed',
              },
              {
                key: 'completed',
                label: '3. Finalizado',
                active: order.status === 'completed',
              },
            ] as const
          ).map((step) => (
            <li
              key={step.key}
              className={`rounded-lg border px-3.5 py-2.5 font-medium ${
                order.status === step.key
                  ? 'bg-primary/15 border-primary text-primary'
                  : step.active
                    ? 'bg-surface-raised border-outline-strong text-on-surface'
                    : 'bg-surface border-outline text-muted'
              }`}
            >
              {step.label}
            </li>
          ))}
        </ol>
      </Card>

      {/* Bloco de WhatsApp pós-finalização sem duplicar evento */}
      {order.status === 'completed' && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-on-surface">
                Finalização e contato via WhatsApp
              </h2>
              <p className="text-xs text-muted tabular-nums">
                Finalizada em {formatDateTimeBR(order.completed_at)} por{' '}
                {getStaffName(order.completed_by)}. Reabrir a mensagem não duplica o evento.
              </p>
            </div>
          </div>

          {portalUrl && (
            <label className="flex items-center gap-2.5 text-sm text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={includePortalInReopen}
                onChange={(e) => setIncludePortalInReopen(e.target.checked)}
                className="h-4 w-4 rounded border-outline-strong accent-primary"
              />
              <span>Incluir link ativo de acompanhamento na mensagem</span>
            </label>
          )}

          <p className="rounded-lg border border-outline bg-surface-raised p-3.5 text-sm text-on-surface whitespace-pre-line break-words">
            {reopenedWhatsappMessage}
          </p>

          {!reopenedWhatsappUrl ? (
            <div role="alert" className="rounded-lg border border-warning/40 bg-warning-surface p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-warning">
                O telefone atual ({order.customer_phone_raw}) é inválido para o WhatsApp. Corrija o contato sem perder a finalização.
              </p>
              <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
                Corrigir telefone
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
              <a
                href={reopenedWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-primary-hover"
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span>Abrir WhatsApp</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <Button
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(reopenedWhatsappMessage);
                  notify('Mensagem copiada.', 'info');
                }}
                icon={<Copy className="h-4 w-4" aria-hidden="true" />}
              >
                Copiar mensagem
              </Button>
            </div>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna esquerda: Dados + Portal */}
        <div className="space-y-6 lg:col-span-1">
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-semibold text-on-surface">Informações de entrada</h2>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Cliente</dt>
                <dd className="text-on-surface font-medium break-words">{order.customer_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Telefone</dt>
                <dd className="font-mono text-on-surface">
                  {formatPhoneDisplay(order.customer_phone_e164)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Moto e cor</dt>
                <dd className="text-on-surface break-words">
                  {order.bike_model} · {order.bike_color}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Odômetro</dt>
                <dd className="text-on-surface tabular-nums">
                  {order.odometer_km.toLocaleString('pt-BR')} km
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Estado físico na entrada</dt>
                <dd className="text-on-surface whitespace-pre-line break-words">{order.bike_condition}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Descrição do serviço (interno)</dt>
                <dd className="text-on-surface whitespace-pre-line break-words">{order.service_description}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Orçamento estimado (não é pagamento)</dt>
                <dd className="text-on-surface tabular-nums">{formatBRL(order.budget_amount)}</dd>
              </div>
              {order.deadline_days !== null && (
                <div>
                  <dt className="text-xs text-muted">Prazo informado</dt>
                  <dd className="text-on-surface tabular-nums">
                    {order.deadline_days}{' '}
                    {order.deadline_days === 1 ? 'dia corrido' : 'dias corridos'} a partir da abertura
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-muted">Observações internas (ocultas no portal)</dt>
                <dd className="text-on-surface whitespace-pre-line break-words">
                  {order.internal_notes ?? 'Nenhuma observação interna'}
                </dd>
              </div>
            </dl>
          </Card>

          {/* Portal do cliente */}
          <Card className="p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-on-surface flex items-center gap-2">
                <Link2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Link privado do cliente</span>
              </h2>
              <p className="text-xs text-muted">
                Apenas o hash do token é salvo no banco. Validade padrão de 30 dias com renovação ou revogação pela equipe.
              </p>
            </div>

            {activeTokenMeta ? (
              <div className="space-y-2 text-xs">
                <Badge tone="success">Link ativo</Badge>
                <p className="text-muted tabular-nums">
                  Expira em {formatDateTimeBR(activeTokenMeta.expires_at)}
                </p>
                {activeTokenMeta.last_accessed_at && (
                  <p className="text-muted tabular-nums">
                    Último acesso: {formatDateTimeBR(activeTokenMeta.last_accessed_at)}
                  </p>
                )}
              </div>
            ) : latestTokenMeta ? (
              <div className="space-y-2 text-xs">
                <Badge tone="danger">
                  {latestTokenMeta.revoked_at ? 'Link revogado' : 'Link expirado'}
                </Badge>
                <p className="text-muted">
                  Gere um novo link para permitir que o cliente acompanhe esta OS.
                </p>
              </div>
            ) : (
              <Badge tone="neutral">Sem link emitido</Badge>
            )}

            {portalUrl ? (
              <div className="rounded-lg border border-primary/40 bg-surface-raised p-3 space-y-2">
                <p className="text-xs font-medium text-primary">
                  Link disponível nesta sessão (expira em {formatDateTimeBR(freshPortalExpiresAt)})
                </p>
                <p className="text-xs font-mono text-on-surface break-all select-all">
                  {portalUrl}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => void handleCopyPortalLink()}
                    icon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    Copiar link
                  </Button>
                  <a
                    href={portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] lg:min-h-[36px] px-3 py-1.5 rounded-lg border border-outline-strong bg-surface text-xs font-medium text-on-surface hover:bg-surface-hover inline-flex items-center gap-1.5"
                  >
                    <span>Visualizar portal</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ) : (
              activeTokenMeta && (
                <p className="text-xs text-muted">
                  Por segurança, o token completo só é exibido no momento da emissão. Clique em "Gerar novo link" se precisar copiá-lo novamente.
                </p>
              )
            )}

            {portalError && (
              <p role="alert" className="text-xs text-danger">
                {portalError}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                loading={issueTokenMutation.isPending}
                onClick={() => issueTokenMutation.mutate()}
                icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Gerar novo link
              </Button>
              {activeTokenMeta && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setRevokeConfirmOpen(true)}
                  icon={<ShieldOff className="h-3.5 w-3.5 text-danger" aria-hidden="true" />}
                >
                  Revogar link
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Coluna direita: Fotos, Peças e Histórico */}
        <div className="space-y-6 lg:col-span-2">
          {/* Fotos privadas */}
          <Card className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-on-surface">
                  Fotos de entrada ({photos.length}/{MAX_ENTRY_PHOTOS})
                </h2>
                <p className="text-xs text-muted">
                  Armazenamento privado com URLs temporárias; nunca exibidas no portal público.
                </p>
              </div>
              {photos.length < MAX_ENTRY_PHOTOS && (
                <label className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-lg border border-outline-strong bg-surface-raised hover:bg-surface-hover text-xs font-medium text-on-surface inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0">
                  <Camera className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>{uploadingPhoto ? 'Enviando...' : 'Adicionar foto'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={uploadingPhoto}
                    onChange={handleAddPhoto}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            {photoActionError && (
              <p role="alert" className="text-sm text-danger">
                {photoActionError}
              </p>
            )}

            <ul className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 gap-3">
              {photos.map((photo) => (
                <li
                  key={photo.id}
                  className="rounded-lg border border-outline bg-surface-raised p-2 space-y-2"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxPhoto(photo)}
                    className="block w-full aspect-[4/3] rounded overflow-hidden bg-background cursor-pointer"
                  >
                    {photo.signedUrl ? (
                      <img
                        src={photo.signedUrl}
                        alt={photo.file_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="h-full w-full flex items-center justify-center text-xs text-muted">
                        URL expirada
                      </span>
                    )}
                  </button>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted truncate" title={photo.file_name}>
                      {photo.file_name}
                    </span>
                    <button
                      type="button"
                      disabled={photos.length <= 1}
                      title={
                        photos.length <= 1
                          ? 'A OS exige pelo menos uma foto de entrada'
                          : 'Remover foto'
                      }
                      aria-label={`Remover foto ${photo.file_name}`}
                      onClick={() => {
                        setPhotoActionError(null);
                        setPhotoRemoveTarget(photo);
                      }}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded text-muted hover:text-danger disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          {/* Peças vinculadas */}
          <Card className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-on-surface">
                  Peças vinculadas à OS
                </h2>
                <p className="text-xs text-muted">
                  Saídas registradas no módulo de Peças e vinculadas a esta manutenção.
                </p>
              </div>
              <Link
                to="/pecas"
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-outline-strong bg-surface-raised text-xs font-medium text-on-surface hover:bg-surface-hover inline-flex items-center"
              >
                Ir para Peças
              </Link>
            </div>

            {linkedParts.length === 0 ? (
              <p className="text-sm text-muted">
                Nenhuma saída de peça vinculada a esta ordem de serviço.
              </p>
            ) : (
              <ul className="divide-y divide-outline">
                {linkedParts.map((mov) => (
                  <li key={mov.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <Link
                        to={`/pecas/${mov.part_id}`}
                        className="font-medium text-on-surface hover:text-primary"
                      >
                        {mov.part?.name ?? 'Peça'}
                      </Link>
                      <p className="text-xs text-muted">
                        <span className="font-mono">{mov.part?.sku}</span> ·{' '}
                        {formatDateTimeBR(mov.occurred_at)} por {getStaffName(mov.created_by)}
                      </p>
                      {mov.notes && <p className="text-xs text-muted">Obs.: {mov.notes}</p>}
                    </div>
                    <Badge tone="warning">
                      {formatQuantity(mov.quantity, mov.unit_of_measure_snapshot)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Linha do tempo de status */}
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-semibold text-on-surface">
              Linha do tempo de status
            </h2>
            <ol className="divide-y divide-outline">
              {statusEvents.map((ev) => (
                <li key={ev.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone={getServiceOrderStatusTone(ev.to_status)}>
                        {OS_STATUS_LABEL[ev.to_status]}
                      </Badge>
                      <span className="text-xs text-muted">
                        por {getStaffName(ev.actor_id)}
                      </span>
                    </div>
                    <span className="text-xs text-muted tabular-nums">
                      {formatDateTimeBR(ev.occurred_at)}
                    </span>
                  </div>
                  {ev.public_note && (
                    <p className="text-sm text-on-surface">
                      <span className="text-xs font-medium text-primary mr-1.5">
                        Visível ao cliente:
                      </span>
                      {ev.public_note}
                    </p>
                  )}
                  {ev.internal_note && (
                    <p className="text-xs text-muted">
                      <span className="font-medium text-on-surface mr-1.5">
                        Nota interna:
                      </span>
                      {ev.internal_note}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </Card>

          {/* Auditoria interna */}
          {auditLogs.length > 0 && (
            <Card className="p-5 space-y-3">
              <h2 className="text-base font-semibold text-on-surface">
                Auditoria interna de alterações
              </h2>
              <ul className="divide-y divide-outline text-xs">
                {auditLogs.map((log) => (
                  <li key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-on-surface">{log.summary}</span>
                    <span className="text-muted tabular-nums">
                      {formatDateTimeBR(log.occurred_at)} · {getStaffName(log.actor_id)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <EditServiceOrderDialog open={editOpen} onClose={() => setEditOpen(false)} order={order} />
      <StartAttendanceDialog open={startOpen} onClose={() => setStartOpen(false)} order={order} />
      <CompleteServiceOrderDialog
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        order={order}
        portalUrl={portalUrl}
        hasActivePortalToken={Boolean(activeTokenMeta)}
      />

      {/* Lightbox de foto */}
      <Dialog
        open={Boolean(lightboxPhoto)}
        onClose={() => setLightboxPhoto(null)}
        title={lightboxPhoto?.file_name ?? 'Foto de entrada'}
        size="lg"
      >
        {lightboxPhoto?.signedUrl ? (
          <img
            src={lightboxPhoto.signedUrl}
            alt={lightboxPhoto.file_name}
            className="w-full max-h-[70vh] object-contain rounded-lg bg-background"
          />
        ) : (
          <p className="text-sm text-muted">URL assinada indisponível. Recarregue a página.</p>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(photoRemoveTarget)}
        onClose={() => setPhotoRemoveTarget(null)}
        onConfirm={() => {
          if (photoRemoveTarget) removePhotoMutation.mutate(photoRemoveTarget.id);
        }}
        title="Remover foto de entrada"
        description={`Remover a foto "${photoRemoveTarget?.file_name ?? ''}" desta ordem de serviço? Esta ação fica registrada na auditoria interna.`}
        confirmLabel="Remover foto"
        variant="danger"
        loading={removePhotoMutation.isPending}
        error={photoActionError}
      />

      <ConfirmDialog
        open={revokeConfirmOpen}
        onClose={() => setRevokeConfirmOpen(false)}
        onConfirm={() => revokeTokenMutation.mutate()}
        title="Revogar link do portal"
        description="O link atual deixará de funcionar imediatamente para o cliente. Você poderá gerar um novo link quando quiser."
        confirmLabel="Revogar link"
        variant="danger"
        loading={revokeTokenMutation.isPending}
        error={portalError}
      />
    </div>
  );
}
