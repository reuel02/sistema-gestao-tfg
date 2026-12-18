import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink, MessageSquare } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { useToast } from '../../components/ui/StatusFeedback';
import { formatBRLInputValue, parseBRLInput } from '../../lib/format/currency';
import {
  buildWhatsAppCompletionMessage,
  buildWhatsAppUrl,
  formatBrazilianPhoneInput,
  normalizePhoneToE164,
} from '../../lib/format/phone';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import {
  transitionServiceOrderStatus,
  updateServiceOrder,
} from './oficina.repository';
import type { ServiceOrder, ServiceOrderPriority } from './oficina.types';

interface EditServiceOrderDialogProps {
  open: boolean;
  onClose: () => void;
  order: ServiceOrder;
}

export function EditServiceOrderDialog({ open, onClose, order }: EditServiceOrderDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Editar ${order.order_number}`}
      description="Alterações relevantes ficam registradas na auditoria interna da OS."
      size="lg"
    >
      {open ? <EditServiceOrderInner key={order.id} onClose={onClose} order={order} /> : null}
    </Dialog>
  );
}

function EditServiceOrderInner({ onClose, order }: { onClose: () => void; order: ServiceOrder }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [customerName, setCustomerName] = useState(order.customer_name);
  const [customerPhone, setCustomerPhone] = useState(order.customer_phone_raw);
  const [bikeCondition, setBikeCondition] = useState(order.bike_condition);
  const [bikeModel, setBikeModel] = useState(order.bike_model);
  const [bikeColor, setBikeColor] = useState(order.bike_color);
  const [odometerRaw, setOdometerRaw] = useState(String(order.odometer_km));
  const [serviceDescription, setServiceDescription] = useState(order.service_description);
  const [budgetRaw, setBudgetRaw] = useState(formatBRLInputValue(order.budget_amount));
  const [deadlineRaw, setDeadlineRaw] = useState(
    order.deadline_days !== null ? String(order.deadline_days) : '',
  );
  const [priority, setPriority] = useState<ServiceOrderPriority | ''>(order.priority ?? '');
  const [internalNotes, setInternalNotes] = useState(order.internal_notes ?? '');
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      const trimmedName = customerName.trim();
      if (!trimmedName) throw new Error('Nome do cliente é obrigatório.');

      const phoneNorm = normalizePhoneToE164(customerPhone);
      if (!phoneNorm.valid || !phoneNorm.e164) {
        throw new Error(phoneNorm.error ?? 'Telefone inválido.');
      }

      if (!bikeCondition.trim() || !bikeModel.trim() || !bikeColor.trim() || !serviceDescription.trim()) {
        throw new Error('Estado da moto, modelo, cor e descrição do serviço são obrigatórios.');
      }

      const odo = Number(odometerRaw);
      if (!Number.isInteger(odo) || odo < 0) {
        throw new Error('Odômetro deve ser um número inteiro zero ou positivo.');
      }

      const budget = parseBRLInput(budgetRaw);
      if (!budget.valid) {
        throw new Error('Orçamento inválido.');
      }

      let deadlineDays: number | null = null;
      if (deadlineRaw.trim() !== '') {
        const dNum = Number(deadlineRaw);
        if (!Number.isInteger(dNum) || dNum < 0) {
          throw new Error('Prazo em dias corridos deve ser inteiro zero ou positivo.');
        }
        deadlineDays = dNum;
      }

      return updateServiceOrder({
        serviceOrderId: order.id,
        customerName: trimmedName,
        customerPhoneRaw: customerPhone.trim(),
        customerPhoneE164: phoneNorm.e164,
        bikeCondition: bikeCondition.trim(),
        bikeModel: bikeModel.trim(),
        bikeColor: bikeColor.trim(),
        odometerKm: odo,
        serviceDescription: serviceDescription.trim(),
        budgetAmount: budget.value,
        deadlineDays,
        priority: priority || null,
        internalNotes: internalNotes.trim() || null,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['service-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail', order.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Ordem de serviço atualizada.');
      onClose();
    },
    onError: (err) => setFormError(getFriendlyErrorMessage(err)),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    mutation.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Nome do cliente"
          required
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
        />
        <Input
          label="Telefone / WhatsApp"
          required
          type="tel"
          value={customerPhone}
          onChange={(e) => setCustomerPhone(formatBrazilianPhoneInput(e.target.value))}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          label="Modelo"
          required
          value={bikeModel}
          onChange={(e) => setBikeModel(e.target.value)}
        />
        <Input
          label="Cor"
          required
          value={bikeColor}
          onChange={(e) => setBikeColor(e.target.value)}
        />
        <Input
          label="Odômetro (km)"
          required
          type="number"
          min={0}
          step={1}
          value={odometerRaw}
          onChange={(e) => setOdometerRaw(e.target.value)}
        />
      </div>

      <Textarea
        label="Estado da moto na entrada"
        required
        value={bikeCondition}
        onChange={(e) => setBikeCondition(e.target.value)}
      />

      <Textarea
        label="Descrição do serviço (interno)"
        required
        value={serviceDescription}
        onChange={(e) => setServiceDescription(e.target.value)}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Input
          label="Orçamento (BRL)"
          placeholder="Vazio = não informado"
          value={budgetRaw}
          onChange={(e) => setBudgetRaw(e.target.value)}
        />
        <Input
          label="Prazo (dias corridos)"
          type="number"
          min={0}
          step={1}
          placeholder="Opcional"
          value={deadlineRaw}
          onChange={(e) => setDeadlineRaw(e.target.value)}
        />
        <Select
          label="Prioridade"
          value={priority}
          onChange={(val) => setPriority(val as ServiceOrderPriority | '')}
          searchable={false}
          options={[
            { value: '', label: 'Sem prioridade' },
            { value: 'low', label: 'Baixa' },
            { value: 'medium', label: 'Média' },
            { value: 'high', label: 'Alta' },
            { value: 'urgent', label: 'Urgente' },
          ]}
        />
      </div>

      <Textarea
        label="Observações internas"
        hint="Nunca exibida no portal do cliente."
        value={internalNotes}
        onChange={(e) => setInternalNotes(e.target.value)}
      />

      {formError && (
        <div role="alert" className="rounded-lg border border-danger/40 bg-danger-surface px-3 py-2.5 text-sm text-danger">
          {formError}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={mutation.isPending}>
          Salvar alterações
        </Button>
      </div>
    </form>
  );
}

interface StartAttendanceDialogProps {
  open: boolean;
  onClose: () => void;
  order: ServiceOrder;
}

export function StartAttendanceDialog({ open, onClose, order }: StartAttendanceDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Iniciar atendimento - ${order.order_number}`}
      description="A OS passará de Novo para Em atendimento."
    >
      {open ? <StartAttendanceInner key={order.id} onClose={onClose} order={order} /> : null}
    </Dialog>
  );
}

function StartAttendanceInner({ onClose, order }: { onClose: () => void; order: ServiceOrder }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [publicNote, setPublicNote] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      transitionServiceOrderStatus({
        serviceOrderId: order.id,
        targetStatus: 'in_progress',
        publicNote: publicNote.trim() || null,
        internalNote: internalNote.trim() || null,
        idempotencyKey,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['service-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail', order.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('OS atualizada para Em atendimento.');
      onClose();
    },
    onError: (err) => setFormError(getFriendlyErrorMessage(err)),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setFormError(null);
        mutation.mutate();
      }}
      className="space-y-4"
    >
      <Textarea
        label="Observação visível ao cliente"
        placeholder="Ex: Moto em bancada para diagnóstico do controlador."
        hint="Quem pode ler: o cliente no portal de acompanhamento (exibido como texto simples)."
        value={publicNote}
        onChange={(e) => setPublicNote(e.target.value)}
      />

      <Textarea
        label="Observação interna"
        placeholder="Anotação técnica apenas para a oficina..."
        hint="Quem pode ler: somente a equipe interna da TFG Imports."
        value={internalNote}
        onChange={(e) => setInternalNote(e.target.value)}
      />

      {formError && (
        <div role="alert" className="rounded-lg border border-danger/40 bg-danger-surface px-3 py-2.5 text-sm text-danger">
          {formError}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={mutation.isPending}>
          Iniciar atendimento
        </Button>
      </div>
    </form>
  );
}

interface CompleteServiceOrderDialogProps {
  open: boolean;
  onClose: () => void;
  order: ServiceOrder;
  portalUrl: string | null;
  hasActivePortalToken: boolean;
}

export function CompleteServiceOrderDialog(props: CompleteServiceOrderDialogProps) {
  const [savedOrder, setSavedOrder] = useState<ServiceOrder | null>(null);

  const handleClose = () => {
    setSavedOrder(null);
    props.onClose();
  };

  return (
    <Dialog
      open={props.open}
      onClose={handleClose}
      title={
        savedOrder
          ? `OS ${props.order.order_number} finalizada`
          : `Finalizar ordem de serviço - ${props.order.order_number}`
      }
      description={
        savedOrder
          ? 'A finalização foi gravada. Use o botão abaixo para abrir o WhatsApp com o cliente se desejar.'
          : 'A finalização será gravada no banco antes de liberar o link do WhatsApp. Nenhuma baixa automática de peça será feita.'
      }
      size="lg"
    >
      {props.open ? (
        <CompleteServiceOrderInner
          key={props.order.id}
          {...props}
          savedOrder={savedOrder}
          onSavedOrder={setSavedOrder}
          onClose={handleClose}
        />
      ) : null}
    </Dialog>
  );
}

function CompleteServiceOrderInner({
  onClose,
  order,
  portalUrl,
  hasActivePortalToken,
  savedOrder,
  onSavedOrder,
}: CompleteServiceOrderDialogProps & {
  savedOrder: ServiceOrder | null;
  onSavedOrder: (os: ServiceOrder) => void;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [publicNote, setPublicNote] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [includePortalLink, setIncludePortalLink] = useState(false);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [formError, setFormError] = useState<string | null>(null);

  const canIncludeLink = Boolean(hasActivePortalToken && portalUrl);

  const previewMessage = buildWhatsAppCompletionMessage({
    customerName: (savedOrder ?? order).customer_name,
    orderNumber: (savedOrder ?? order).order_number,
    portalUrl: canIncludeLink ? portalUrl : null,
    includePortalLink: canIncludeLink && includePortalLink,
  });

  const targetPhone = (savedOrder ?? order).customer_phone_e164;
  const whatsappUrl = buildWhatsAppUrl(targetPhone, previewMessage);

  const mutation = useMutation({
    mutationFn: () =>
      transitionServiceOrderStatus({
        serviceOrderId: order.id,
        targetStatus: 'completed',
        publicNote: publicNote.trim() || null,
        internalNote: internalNote.trim() || null,
        idempotencyKey,
      }),
    onSuccess: (updated) => {
      onSavedOrder(updated);
      void queryClient.invalidateQueries({ queryKey: ['service-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail', order.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Ordem de serviço finalizada e registrada.');
    },
    onError: (err) => setFormError(getFriendlyErrorMessage(err)),
  });

  async function handleCopyMessage() {
    await navigator.clipboard.writeText(previewMessage);
    notify('Texto da mensagem copiado.', 'info');
  }

  if (savedOrder) {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-success/40 bg-success-surface p-3.5 text-sm text-on-surface">
          Finalização registrada com sucesso. O envio pelo WhatsApp é manual e nunca automático.
        </div>

        <div className="rounded-lg border border-outline bg-surface-raised p-4 space-y-2">
          <p className="text-xs font-medium text-muted">Mensagem pronta para o cliente</p>
          <p className="text-sm text-on-surface whitespace-pre-line">{previewMessage}</p>
        </div>

        {!whatsappUrl ? (
          <div role="alert" className="rounded-lg border border-warning/40 bg-warning-surface p-3.5 text-sm text-warning">
            O telefone cadastrado ({targetPhone}) está inválido para WhatsApp. A OS permanece finalizada; corrija o telefone nos detalhes para abrir o WhatsApp.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2">
            <a
              href={whatsappUrl}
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
              onClick={() => void handleCopyMessage()}
              icon={<Copy className="h-4 w-4" aria-hidden="true" />}
            >
              Copiar mensagem
            </Button>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <Button variant="secondary" onClick={onClose}>
            Concluir
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setFormError(null);
        mutation.mutate();
      }}
      className="space-y-4"
    >
      <Textarea
        label="Observação visível ao cliente"
        placeholder="Ex: Revisão concluída e teste de carga aprovado."
        hint="Quem pode ler: o cliente no portal (texto simples, sem HTML)."
        value={publicNote}
        onChange={(e) => setPublicNote(e.target.value)}
      />

      <Textarea
        label="Observação interna de encerramento"
        placeholder="Notas internas da oficina (nunca enviadas ao cliente)..."
        hint="Quem pode ler: apenas equipe TFG."
        value={internalNote}
        onChange={(e) => setInternalNote(e.target.value)}
      />

      <div className="rounded-xl border border-outline bg-surface-raised p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-on-surface">
            Prévia da mensagem do WhatsApp
          </span>
        </div>

        {canIncludeLink ? (
          <label className="flex items-start gap-2.5 text-sm text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={includePortalLink}
              onChange={(e) => setIncludePortalLink(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-outline-strong accent-primary"
            />
            <span>
              Compartilhar link de acompanhamento ativo na mensagem do WhatsApp
            </span>
          </label>
        ) : (
          <p className="text-xs text-muted">
            {hasActivePortalToken
              ? 'Para incluir o link nesta mensagem, gere um novo link no bloco "Portal do cliente" antes de finalizar (o token completo só é exibido na emissão).'
              : 'Nenhum link ativo do portal disponível nesta sessão; a mensagem será enviada sem link.'}
          </p>
        )}

        <p className="rounded-lg border border-outline bg-surface p-3 text-sm text-on-surface whitespace-pre-line">
          {previewMessage}
        </p>
      </div>

      {formError && (
        <div role="alert" className="rounded-lg border border-danger/40 bg-danger-surface px-3 py-2.5 text-sm text-danger">
          {formError}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={mutation.isPending}>
          Finalizar ordem de serviço
        </Button>
      </div>
    </form>
  );
}
