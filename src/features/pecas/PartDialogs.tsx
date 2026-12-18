import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input, Select, Textarea, type SelectOption } from '../../components/ui/FormFields';
import { useToast } from '../../components/ui/StatusFeedback';
import {
  getNowSaoPauloDateTimeInput,
  saoPauloDateTimeInputToIso,
} from '../../lib/format/datetime';
import { formatQuantity, parsePositiveQuantity } from '../../lib/format/quantity';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import { OS_STATUS_LABEL, type ServiceOrderStatus } from '../oficina/oficina.types';
import {
  createPart,
  linkPartMovementToOs,
  listServiceOrdersForLinking,
  registerPartEntry,
  registerPartExit,
  reversePartMovement,
  updatePart,
  type ServiceOrderOption,
} from './pecas.repository';
import type { Part, PartMovement } from './pecas.types';

function buildServiceOrderOptions(orders: ServiceOrderOption[]): SelectOption[] {
  return [
    { value: '', label: 'Sem vínculo com OS' },
    ...orders.map((os) => ({
      value: os.id,
      label: os.order_number,
      description: `${os.customer_name} · ${os.bike_model}`,
      badge: OS_STATUS_LABEL[os.status as ServiceOrderStatus] ?? os.status,
    })),
  ];
}

interface PartFormDialogProps {
  open: boolean;
  onClose: () => void;
  editingPart?: Part | null;
}

export function PartFormDialog({ open, onClose, editingPart = null }: PartFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={editingPart ? `Editar peça ${editingPart.sku}` : 'Cadastrar peça'}
      description={
        editingPart
          ? 'O SKU automático e a unidade fixa (UN) são preservados; o saldo varia apenas por movimentações.'
          : 'O SKU único é gerado automaticamente no salvamento com unidade de medida fixa em UN.'
      }
    >
      {open ? (
        <PartFormInner
          key={editingPart?.id ?? 'new-part'}
          onClose={onClose}
          editingPart={editingPart}
        />
      ) : null}
    </Dialog>
  );
}

function PartFormInner({
  onClose,
  editingPart = null,
}: {
  onClose: () => void;
  editingPart?: Part | null;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [name, setName] = useState(editingPart?.name ?? '');
  const [compatibleModelsText, setCompatibleModelsText] = useState(
    editingPart?.compatible_models.join(', ') ?? '',
  );
  const [description, setDescription] = useState(editingPart?.description ?? '');
  const [initialQtyRaw, setInitialQtyRaw] = useState('');
  const [initialDateLocal, setInitialDateLocal] = useState(() => getNowSaoPauloDateTimeInput());
  const [initialNotes, setInitialNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error('Nome da peça é obrigatório.');

      const compatibleModels = compatibleModelsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingPart) {
        return updatePart({
          partId: editingPart.id,
          name: name.trim(),
          description: description.trim() || null,
          compatibleModels,
        });
      }

      let initialQuantity: number | null = null;
      if (initialQtyRaw.trim() !== '') {
        const parsed = parsePositiveQuantity(initialQtyRaw);
        if (!parsed.valid || parsed.value === null) {
          throw new Error('Saldo inicial deve ser um número positivo (ou deixe vazio).');
        }
        initialQuantity = parsed.value;
      }

      return createPart({
        name: name.trim(),
        description: description.trim() || null,
        compatibleModels,
        initialQuantity,
        initialDateIso: initialQuantity ? saoPauloDateTimeInputToIso(initialDateLocal) : null,
        initialNotes: initialNotes.trim() || null,
      });
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['parts'] });
      void queryClient.invalidateQueries({ queryKey: ['part-detail', saved.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify(editingPart ? 'Cadastro da peça atualizado.' : `Peça cadastrada com SKU ${saved.sku}.`);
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
      <div className="rounded-xl border border-outline bg-surface-raised p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <p className="text-xs text-muted">SKU único</p>
          {editingPart ? (
            <p className="mt-0.5 text-sm font-mono font-semibold text-primary">
              {editingPart.sku}
            </p>
          ) : (
            <p className="mt-0.5 text-sm font-medium text-on-surface">
              Gerado automaticamente <span className="font-mono text-xs text-muted">(ex.: TFG-P-0001)</span>
            </p>
          )}
        </div>
        <div>
          <p className="text-xs text-muted">Unidade de medida</p>
          <p className="mt-0.5 text-sm font-mono font-semibold text-on-surface">
            {editingPart ? editingPart.unit_of_measure : 'UN (fixa)'}
          </p>
        </div>
      </div>

      <Input
        label="Nome da peça"
        required
        placeholder="Ex: Pastilha de freio dianteira"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <Input
        label="Modelos compatíveis"
        placeholder="Separe por vírgula. Ex: TFG City 2000W, TFG Sport 3000W"
        value={compatibleModelsText}
        onChange={(e) => setCompatibleModelsText(e.target.value)}
      />

      <Textarea
        label="Descrição técnica"
        placeholder="Especificações, medidas ou observações"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      {!editingPart && (
        <div className="rounded-xl border border-outline bg-surface-raised p-4 space-y-3">
          <p className="text-sm font-medium text-on-surface">
            Saldo inicial opcional (registrado como movimentação de entrada)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Quantidade inicial (UN)"
              hideOptionalLabel
              inputMode="decimal"
              placeholder="Deixe vazio para começar em 0"
              value={initialQtyRaw}
              onChange={(e) => setInitialQtyRaw(e.target.value)}
            />
            <Input
              label="Data do saldo inicial"
              hideOptionalLabel
              type="datetime-local"
              value={initialDateLocal}
              onChange={(e) => setInitialDateLocal(e.target.value)}
            />
          </div>
          <Input
            label="Observação do saldo inicial"
            hideOptionalLabel
            placeholder="Ex: Contagem inicial de inventário"
            value={initialNotes}
            onChange={(e) => setInitialNotes(e.target.value)}
          />
        </div>
      )}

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
          {editingPart ? 'Salvar alterações' : 'Cadastrar peça'}
        </Button>
      </div>
    </form>
  );
}

interface PartEntryDialogProps {
  open: boolean;
  onClose: () => void;
  part: Part | null;
}

export function PartEntryDialog({ open, onClose, part }: PartEntryDialogProps) {
  if (!part) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Registrar entrada - ${part.name}`}
      description={`SKU ${part.sku} · Saldo atual: ${formatQuantity(part.current_balance, part.unit_of_measure)}`}
      size="sm"
    >
      {open ? <PartEntryInner key={part.id} onClose={onClose} part={part} /> : null}
    </Dialog>
  );
}

function PartEntryInner({ onClose, part }: { onClose: () => void; part: Part }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [qtyRaw, setQtyRaw] = useState('1');
  const [occurredAtLocal, setOccurredAtLocal] = useState(() => getNowSaoPauloDateTimeInput());
  const [notes, setNotes] = useState('');
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = parsePositiveQuantity(qtyRaw);
      if (!parsed.valid || parsed.value === null) {
        throw new Error('Informe uma quantidade positiva.');
      }
      return registerPartEntry({
        partId: part.id,
        quantity: parsed.value,
        occurredAtIso: saoPauloDateTimeInputToIso(occurredAtLocal),
        notes: notes.trim() || null,
        idempotencyKey,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['parts'] });
      void queryClient.invalidateQueries({ queryKey: ['part-detail', part.id] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Entrada de peça registrada no estoque.');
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
      noValidate
    >
      <Input
        label={`Quantidade (${part.unit_of_measure})`}
        required
        inputMode="decimal"
        value={qtyRaw}
        onChange={(e) => setQtyRaw(e.target.value)}
      />

      <Input
        label="Data e hora da entrada (São Paulo)"
        type="datetime-local"
        required
        value={occurredAtLocal}
        onChange={(e) => setOccurredAtLocal(e.target.value)}
      />

      <Textarea
        label="Observação"
        placeholder="Ex: Reposição lote importação"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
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
          Registrar entrada
        </Button>
      </div>
    </form>
  );
}

interface PartExitDialogProps {
  open: boolean;
  onClose: () => void;
  part: Part | null;
}

export function PartExitDialog({ open, onClose, part }: PartExitDialogProps) {
  if (!part) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Registrar saída - ${part.name}`}
      description={`SKU ${part.sku} · Disponível agora: ${formatQuantity(part.current_balance, part.unit_of_measure)}`}
    >
      {open ? <PartExitInner key={part.id} onClose={onClose} part={part} /> : null}
    </Dialog>
  );
}

function PartExitInner({ onClose, part }: { onClose: () => void; part: Part }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [reason, setReason] = useState<'maintenance' | 'sale'>('maintenance');
  const [qtyRaw, setQtyRaw] = useState('1');
  const [occurredAtLocal, setOccurredAtLocal] = useState(() => getNowSaoPauloDateTimeInput());
  const [serviceOrderId, setServiceOrderId] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [formError, setFormError] = useState<string | null>(null);

  const osOptionsQuery = useQuery({
    queryKey: ['service-orders-for-linking'],
    enabled: reason === 'maintenance',
    queryFn: listServiceOrdersForLinking,
  });

  const serviceOrderOptions = useMemo(
    () => buildServiceOrderOptions(osOptionsQuery.data ?? []),
    [osOptionsQuery.data],
  );

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = parsePositiveQuantity(qtyRaw);
      if (!parsed.valid || parsed.value === null) {
        throw new Error('Informe uma quantidade positiva.');
      }
      return registerPartExit({
        partId: part.id,
        quantity: parsed.value,
        reason,
        occurredAtIso: saoPauloDateTimeInputToIso(occurredAtLocal),
        serviceOrderId: reason === 'maintenance' && serviceOrderId ? serviceOrderId : null,
        notes: notes.trim() || null,
        idempotencyKey,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['parts'] });
      void queryClient.invalidateQueries({ queryKey: ['part-detail', part.id] });
      void queryClient.invalidateQueries({ queryKey: ['part-metrics'] });
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Saída registrada e saldo atualizado.');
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
      noValidate
    >
      <div className="space-y-2">
        <span className="text-sm font-medium text-on-surface block">
          Motivo da saída <span className="text-primary">*</span>
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(
            [
              { value: 'maintenance', label: 'Manutenção' },
              { value: 'sale', label: 'Venda' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={reason === opt.value}
              onClick={() => {
                setReason(opt.value);
                if (opt.value === 'sale') setServiceOrderId('');
              }}
              className={`min-h-[44px] rounded-lg border px-4 py-2 text-sm font-medium text-left transition-colors cursor-pointer ${
                reason === opt.value
                  ? 'bg-primary/15 border-primary text-primary'
                  : 'bg-surface-raised border-outline-strong text-on-surface hover:bg-surface-hover'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label={`Quantidade (${part.unit_of_measure})`}
          required
          inputMode="decimal"
          value={qtyRaw}
          onChange={(e) => setQtyRaw(e.target.value)}
        />
        <Input
          label="Data e hora da saída (São Paulo)"
          type="datetime-local"
          required
          value={occurredAtLocal}
          onChange={(e) => setOccurredAtLocal(e.target.value)}
        />
      </div>

      {reason === 'maintenance' && (
        <Select
          label="Vincular à Ordem de Serviço"
          hint="Opcional: vincula esta baixa diretamente aos registros da OS."
          value={serviceOrderId}
          onChange={setServiceOrderId}
          searchable
          searchPlaceholder="Buscar por OS, cliente ou moto..."
          options={serviceOrderOptions}
        />
      )}

      <Textarea
        label="Observação"
        placeholder="Opcional"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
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
          Registrar saída
        </Button>
      </div>
    </form>
  );
}

interface ReverseMovementDialogProps {
  open: boolean;
  onClose: () => void;
  movement: PartMovement | null;
  partName: string;
}

export function ReverseMovementDialog({
  open,
  onClose,
  movement,
  partName,
}: ReverseMovementDialogProps) {
  if (!movement) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Reverter movimentação"
      description={`${partName} · ${movement.direction === 'entry' ? 'Entrada' : 'Saída'} de ${formatQuantity(movement.quantity, movement.unit_of_measure_snapshot)}`}
      size="sm"
    >
      {open ? <ReverseMovementInner key={movement.id} onClose={onClose} movement={movement} /> : null}
    </Dialog>
  );
}

function ReverseMovementInner({
  onClose,
  movement,
}: {
  onClose: () => void;
  movement: PartMovement;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (reason.trim().length < 3) {
        throw new Error('Informe o motivo da reversão (mínimo de 3 caracteres).');
      }
      return reversePartMovement(movement.id, reason.trim());
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['parts'] });
      void queryClient.invalidateQueries({ queryKey: ['part-detail', movement.part_id] });
      void queryClient.invalidateQueries({ queryKey: ['part-metrics'] });
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Movimentação revertida e saldo recalculado.');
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
      noValidate
    >
      <Textarea
        label="Motivo da reversão"
        required
        placeholder="Ex: Lançamento em quantidade incorreta"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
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
        <Button type="submit" variant="danger" loading={mutation.isPending}>
          Confirmar reversão
        </Button>
      </div>
    </form>
  );
}

interface LinkOsDialogProps {
  open: boolean;
  onClose: () => void;
  movement: PartMovement | null;
}

export function LinkOsDialog({ open, onClose, movement }: LinkOsDialogProps) {
  if (!movement) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Vincular saída à Ordem de Serviço"
      description="Vincular uma movimentação existente apenas associa o registro à OS, sem gerar outra baixa no estoque."
      size="sm"
    >
      {open ? <LinkOsInner key={movement.id} onClose={onClose} movement={movement} /> : null}
    </Dialog>
  );
}

function LinkOsInner({ onClose, movement }: { onClose: () => void; movement: PartMovement }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [selectedOsId, setSelectedOsId] = useState(movement.service_order_id ?? '');
  const [formError, setFormError] = useState<string | null>(null);

  const osOptionsQuery = useQuery({
    queryKey: ['service-orders-for-linking'],
    queryFn: listServiceOrdersForLinking,
  });

  const serviceOrderOptions = useMemo(
    () => buildServiceOrderOptions(osOptionsQuery.data ?? []),
    [osOptionsQuery.data],
  );

  const mutation = useMutation({
    mutationFn: () => linkPartMovementToOs(movement.id, selectedOsId || null),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['part-detail', movement.part_id] });
      void queryClient.invalidateQueries({ queryKey: ['service-order-detail'] });
      notify('Vínculo com ordem de serviço atualizado sem gerar nova baixa.');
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
      <Select
        label="Ordem de serviço"
        value={selectedOsId}
        onChange={setSelectedOsId}
        searchable
        searchPlaceholder="Buscar por OS, cliente ou moto..."
        options={serviceOrderOptions}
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
          Salvar vínculo
        </Button>
      </div>
    </form>
  );
}
