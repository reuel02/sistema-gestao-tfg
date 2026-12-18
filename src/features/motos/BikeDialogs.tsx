import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { useToast } from '../../components/ui/StatusFeedback';
import {
  getNowSaoPauloDateTimeInput,
  getTodaySaoPauloDateString,
  saoPauloDateTimeInputToIso,
} from '../../lib/format/datetime';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import {
  archiveBikeColor,
  archiveBikeModel,
  createBikeColor,
  createBikeModel,
  createBikeUnit,
  deleteBikeColor,
  deleteBikeModel,
  registerBikeSale,
  reverseBikeSale,
  updateBikeColor,
  updateBikeModel,
  updateBikeUnit,
} from './motos.repository';
import type { BikeColor, BikeModel, BikeSale, BikeUnitWithCatalog, SaleChannel } from './motos.types';

interface BikeFormDialogProps {
  open: boolean;
  onClose: () => void;
  models: BikeModel[];
  colors: BikeColor[];
  editingUnit?: BikeUnitWithCatalog | null;
  onSaved?: (unitId: string) => void;
}

export function BikeFormDialog(props: BikeFormDialogProps) {
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title={props.editingUnit ? `Editar moto ${props.editingUnit.internal_code}` : 'Cadastrar moto'}
      description={
        props.editingUnit
          ? 'Atualize os dados operacionais da unidade física.'
          : 'Cadastre uma unidade física individual no estoque da loja.'
      }
    >
      {props.open ? (
        <BikeFormInner
          key={props.editingUnit?.id ?? 'new-bike'}
          {...props}
        />
      ) : null}
    </Dialog>
  );
}

function BikeFormInner({
  onClose,
  models,
  colors,
  editingUnit = null,
  onSaved,
}: BikeFormDialogProps) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const activeModels = models.filter(
    (m) => !m.is_archived || m.id === editingUnit?.model_id,
  );
  const activeColors = colors.filter(
    (c) => !c.is_archived || c.id === editingUnit?.color_id,
  );

  const [internalCode, setInternalCode] = useState(editingUnit?.internal_code ?? '');
  const [modelId, setModelId] = useState(editingUnit?.model_id ?? activeModels[0]?.id ?? '');
  const [colorId, setColorId] = useState(editingUnit?.color_id ?? activeColors[0]?.id ?? '');
  const [entryDate, setEntryDate] = useState(editingUnit?.entry_date ?? getTodaySaoPauloDateString());
  const [chassisNumber, setChassisNumber] = useState(editingUnit?.chassis_number ?? '');
  const [notes, setNotes] = useState(editingUnit?.notes ?? '');
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!modelId) throw new Error('Selecione um modelo.');
      if (!colorId) throw new Error('Selecione uma cor.');
      if (!entryDate) throw new Error('Informe a data de entrada.');

      if (editingUnit) {
        if (!internalCode.trim()) throw new Error('Identificador interno é obrigatório.');
        return updateBikeUnit({
          bikeUnitId: editingUnit.id,
          internalCode: internalCode.trim(),
          modelId,
          colorId,
          entryDate,
          chassisNumber: chassisNumber.trim() || null,
          notes: notes.trim() || null,
        });
      }

      return createBikeUnit({
        modelId,
        colorId,
        entryDate,
        internalCode: internalCode.trim() || null,
        chassisNumber: chassisNumber.trim() || null,
        notes: notes.trim() || null,
      });
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ['bikes'] });
      void queryClient.invalidateQueries({ queryKey: ['bike-detail', saved.id] });
      void queryClient.invalidateQueries({ queryKey: ['bike-metrics'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify(editingUnit ? 'Cadastro da moto atualizado.' : 'Moto cadastrada no estoque.');
      onSaved?.(saved.id);
      onClose();
    },
    onError: (err) => setFormError(getFriendlyErrorMessage(err)),
  });

  const isSold = editingUnit?.status === 'sold';

  if (activeModels.length === 0 || activeColors.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-warning">
          Cadastre pelo menos um modelo e uma cor ativos em "Gerenciar catálogo" antes de incluir motos.
        </p>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Fechar
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        setFormError(null);
        mutation.mutate();
      }}
      className="space-y-4"
      noValidate
    >
      <Input
        label="Identificador interno"
        required={Boolean(editingUnit)}
        placeholder="Ex: TFG-M-0001 (deixe vazio para gerar automático)"
        hint={
          editingUnit
            ? 'Código único da unidade na loja.'
            : 'Se deixar em branco, o sistema gera o próximo código sequencial automaticamente.'
        }
        value={internalCode}
        onChange={(e) => setInternalCode(e.target.value)}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          label="Modelo"
          required
          disabled={isSold}
          hint={isSold ? 'Modelo bloqueado enquanto houver venda ativa.' : undefined}
          value={modelId}
          onChange={setModelId}
          searchable
          searchPlaceholder="Buscar modelo..."
          options={activeModels.map((m) => ({
            value: m.id,
            label: m.name,
            badge: m.is_archived ? 'Arquivado' : undefined,
          }))}
        />

        <Select
          label="Cor"
          required
          disabled={isSold}
          hint={isSold ? 'Cor bloqueada enquanto houver venda ativa.' : undefined}
          value={colorId}
          onChange={setColorId}
          searchable
          searchPlaceholder="Buscar cor..."
          options={activeColors.map((c) => ({
            value: c.id,
            label: c.name,
            badge: c.is_archived ? 'Arquivada' : undefined,
          }))}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Data de entrada"
          type="date"
          required
          value={entryDate}
          onChange={(e) => setEntryDate(e.target.value)}
        />

        <Input
          label="Número de série / chassi"
          placeholder="Opcional"
          hint="Normalizado automaticamente; não obrigatório."
          value={chassisNumber}
          onChange={(e) => setChassisNumber(e.target.value)}
        />
      </div>

      <Textarea
        label="Observações"
        placeholder="Detalhes de chegada, conferência ou lote..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      {formError && (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger-surface px-3 py-2.5 text-sm text-danger"
        >
          {formError}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={mutation.isPending}>
          {editingUnit ? 'Salvar alterações' : 'Cadastrar moto'}
        </Button>
      </div>
    </form>
  );
}

interface RegisterSaleDialogProps {
  open: boolean;
  onClose: () => void;
  unit: BikeUnitWithCatalog | null;
}

export function RegisterSaleDialog({ open, onClose, unit }: RegisterSaleDialogProps) {
  if (!unit) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Registrar venda - ${unit.internal_code}`}
      description={`${unit.model?.name ?? '-'} · ${unit.color?.name ?? '-'}`}
    >
      {open ? <RegisterSaleInner key={unit.id} onClose={onClose} unit={unit} /> : null}
    </Dialog>
  );
}

function RegisterSaleInner({
  onClose,
  unit,
}: {
  onClose: () => void;
  unit: BikeUnitWithCatalog;
}) {
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const [channel, setChannel] = useState<SaleChannel>('mercado_livre');
  const [soldAtLocal, setSoldAtLocal] = useState(() => getNowSaoPauloDateTimeInput());
  const [externalReference, setExternalReference] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!soldAtLocal) throw new Error('Informe a data e hora da venda.');
      const soldAtIso = saoPauloDateTimeInputToIso(soldAtLocal);
      return registerBikeSale({
        bikeUnitId: unit.id,
        channel,
        soldAtIso,
        externalReference: externalReference.trim() || null,
        customerName: customerName.trim() || null,
        notes: notes.trim() || null,
        idempotencyKey,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bikes'] });
      void queryClient.invalidateQueries({ queryKey: ['bike-detail', unit.id] });
      void queryClient.invalidateQueries({ queryKey: ['bike-metrics'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Venda registrada e unidade baixada do estoque disponível.');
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
          Canal da venda <span className="text-primary">*</span>
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(
            [
              { value: 'mercado_livre', label: 'Mercado Livre' },
              { value: 'direct', label: 'Venda direta' },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={channel === option.value}
              onClick={() => setChannel(option.value)}
              className={`min-h-[44px] rounded-lg border px-4 py-2.5 text-sm font-medium text-left transition-colors cursor-pointer ${
                channel === option.value
                  ? 'bg-primary/15 border-primary text-primary'
                  : 'bg-surface-raised border-outline-strong text-on-surface hover:bg-surface-hover'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <Input
        label="Data e hora da venda (São Paulo)"
        type="datetime-local"
        required
        value={soldAtLocal}
        onChange={(e) => setSoldAtLocal(e.target.value)}
      />

      <Input
        label="Referência externa / nº do pedido"
        placeholder={channel === 'mercado_livre' ? 'Ex: MLB-2026-48120' : 'Ex: Pedido balcão 104'}
        hint="Útil para localizar o pedido no Mercado Livre ou controle interno."
        value={externalReference}
        onChange={(e) => setExternalReference(e.target.value)}
      />

      <Input
        label="Nome do cliente"
        placeholder="Opcional"
        value={customerName}
        onChange={(e) => setCustomerName(e.target.value)}
      />

      <Textarea
        label="Observações da venda"
        placeholder="Opcional"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      {formError && (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger-surface px-3 py-2.5 text-sm text-danger"
        >
          {formError}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={mutation.isPending}>
          Confirmar venda
        </Button>
      </div>
    </form>
  );
}

interface ReverseSaleDialogProps {
  open: boolean;
  onClose: () => void;
  sale: BikeSale | null;
  internalCode: string;
}

export function ReverseSaleDialog({ open, onClose, sale, internalCode }: ReverseSaleDialogProps) {
  if (!sale) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Estornar venda - ${internalCode}`}
      description="O registro original da venda será preservado no histórico como estornado e a unidade retornará à disponibilidade."
      size="sm"
    >
      {open ? <ReverseSaleInner key={sale.id} onClose={onClose} sale={sale} /> : null}
    </Dialog>
  );
}

function ReverseSaleInner({ onClose, sale }: { onClose: () => void; sale: BikeSale }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      if (reason.trim().length < 3) {
        throw new Error('Informe o motivo do estorno (mínimo de 3 caracteres).');
      }
      return reverseBikeSale(sale.id, reason.trim());
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bikes'] });
      void queryClient.invalidateQueries({ queryKey: ['bike-detail', sale.bike_unit_id] });
      void queryClient.invalidateQueries({ queryKey: ['bike-metrics'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify('Venda estornada e moto devolvida ao estoque disponível.');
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
        label="Motivo do estorno"
        required
        placeholder="Ex: Venda lançada em unidade incorreta / desistência do comprador"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />

      {formError && (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger-surface px-3 py-2.5 text-sm text-danger"
        >
          {formError}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" loading={mutation.isPending}>
          Confirmar estorno
        </Button>
      </div>
    </form>
  );
}

interface CatalogManagerDialogProps {
  open: boolean;
  onClose: () => void;
  models: BikeModel[];
  colors: BikeColor[];
}

export function CatalogManagerDialog({ open, onClose, models, colors }: CatalogManagerDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Gerenciar catálogo de modelos e cores"
      description="Edições no catálogo não alteram vendas históricas já registradas."
      size="lg"
    >
      {open ? <CatalogManagerInner models={models} colors={colors} /> : null}
    </Dialog>
  );
}

function CatalogManagerInner({ models, colors }: { models: BikeModel[]; colors: BikeColor[] }) {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [tab, setTab] = useState<'models' | 'colors'>('models');
  const [newModelName, setNewModelName] = useState('');
  const [newModelDesc, setNewModelDesc] = useState('');
  const [newColorName, setNewColorName] = useState('');
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [editingModelName, setEditingModelName] = useState('');
  const [editingColorId, setEditingColorId] = useState<string | null>(null);
  const [editingColorName, setEditingColorName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const invalidateCatalog = () => {
    void queryClient.invalidateQueries({ queryKey: ['bike-models'] });
    void queryClient.invalidateQueries({ queryKey: ['bike-colors'] });
    void queryClient.invalidateQueries({ queryKey: ['bikes'] });
  };

  async function handleAddModel(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createBikeModel(newModelName, newModelDesc || null);
      setNewModelName('');
      setNewModelDesc('');
      invalidateCatalog();
      notify('Modelo adicionado ao catálogo.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  }

  async function handleAddColor(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createBikeColor(newColorName);
      setNewColorName('');
      invalidateCatalog();
      notify('Cor adicionada ao catálogo.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  }

  async function handleSaveModel(id: string) {
    setError(null);
    try {
      await updateBikeModel(id, editingModelName, null);
      setEditingModelId(null);
      invalidateCatalog();
      notify('Modelo atualizado.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  }

  async function handleToggleArchiveModel(m: BikeModel) {
    setError(null);
    try {
      await archiveBikeModel(m.id, !m.is_archived);
      invalidateCatalog();
      notify(m.is_archived ? 'Modelo reativado.' : 'Modelo arquivado.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  }

  async function handleDeleteModel(id: string) {
    setError(null);
    try {
      await deleteBikeModel(id);
      invalidateCatalog();
      notify('Modelo removido do catálogo.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  }

  async function handleSaveColor(id: string) {
    setError(null);
    try {
      await updateBikeColor(id, editingColorName);
      setEditingColorId(null);
      invalidateCatalog();
      notify('Cor atualizada.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  }

  async function handleToggleArchiveColor(c: BikeColor) {
    setError(null);
    try {
      await archiveBikeColor(c.id, !c.is_archived);
      invalidateCatalog();
      notify(c.is_archived ? 'Cor reativada.' : 'Cor arquivada.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  }

  async function handleDeleteColor(id: string) {
    setError(null);
    try {
      await deleteBikeColor(id);
      invalidateCatalog();
      notify('Cor removida do catálogo.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2 border-b border-outline pb-3">
        <Button
          size="sm"
          variant={tab === 'models' ? 'primary' : 'secondary'}
          onClick={() => setTab('models')}
        >
          Modelos ({models.length})
        </Button>
        <Button
          size="sm"
          variant={tab === 'colors' ? 'primary' : 'secondary'}
          onClick={() => setTab('colors')}
        >
          Cores ({colors.length})
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-danger/40 bg-danger-surface px-3 py-2.5 text-sm text-danger">
          {error}
        </div>
      )}

      {tab === 'models' ? (
        <div className="space-y-4">
          <form onSubmit={handleAddModel} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <Input
              label="Novo modelo"
              required
              placeholder="Ex: TFG City 2000W"
              value={newModelName}
              onChange={(e) => setNewModelName(e.target.value)}
            />
            <Input
              label="Descrição"
              placeholder="Opcional"
              value={newModelDesc}
              onChange={(e) => setNewModelDesc(e.target.value)}
            />
            <Button type="submit" variant="primary" icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              Adicionar modelo
            </Button>
          </form>

          <ul className="divide-y divide-outline border border-outline rounded-xl overflow-hidden">
            {models.length === 0 ? (
              <li className="p-4 text-sm text-muted text-center">Nenhum modelo cadastrado.</li>
            ) : (
              models.map((m) => (
                <li key={m.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface-raised">
                  {editingModelId === m.id ? (
                    <div className="flex flex-wrap flex-1 items-center gap-2">
                      <input
                        type="text"
                        value={editingModelName}
                        onChange={(e) => setEditingModelName(e.target.value)}
                        aria-label="Nome do modelo"
                        className="min-w-[140px] flex-1 rounded-lg bg-surface border border-outline-strong px-3 py-1.5 text-sm text-on-surface min-h-[40px]"
                      />
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="primary" onClick={() => void handleSaveModel(m.id)}>
                          Salvar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingModelId(null)}>
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className={`text-sm font-medium break-words ${m.is_archived ? 'text-muted line-through' : 'text-on-surface'}`}>
                          {m.name}
                        </p>
                        {m.description && <p className="text-xs text-muted break-words">{m.description}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Editar modelo ${m.name}`}
                          onClick={() => {
                            setEditingModelId(m.id);
                            setEditingModelName(m.name);
                          }}
                          icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleToggleArchiveModel(m)}
                          icon={
                            m.is_archived ? (
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            )
                          }
                        >
                          {m.is_archived ? 'Reativar' : 'Arquivar'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Excluir modelo ${m.name}`}
                          onClick={() => void handleDeleteModel(m.id)}
                          icon={<Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />}
                        >
                          Excluir
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={handleAddColor} className="flex flex-col sm:flex-row gap-3 sm:items-end">
            <div className="flex-1">
              <Input
                label="Nova cor"
                required
                placeholder="Ex: Preto Fosco"
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" icon={<Plus className="h-4 w-4" aria-hidden="true" />}>
              Adicionar cor
            </Button>
          </form>

          <ul className="divide-y divide-outline border border-outline rounded-xl overflow-hidden">
            {colors.length === 0 ? (
              <li className="p-4 text-sm text-muted text-center">Nenhuma cor cadastrada.</li>
            ) : (
              colors.map((c) => (
                <li key={c.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-surface-raised">
                  {editingColorId === c.id ? (
                    <div className="flex flex-wrap flex-1 items-center gap-2">
                      <input
                        type="text"
                        value={editingColorName}
                        onChange={(e) => setEditingColorName(e.target.value)}
                        aria-label="Nome da cor"
                        className="min-w-[140px] flex-1 rounded-lg bg-surface border border-outline-strong px-3 py-1.5 text-sm text-on-surface min-h-[40px]"
                      />
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="primary" onClick={() => void handleSaveColor(c.id)}>
                          Salvar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingColorId(null)}>
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className={`text-sm font-medium break-words ${c.is_archived ? 'text-muted line-through' : 'text-on-surface'}`}>
                        {c.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingColorId(c.id);
                            setEditingColorName(c.name);
                          }}
                          icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleToggleArchiveColor(c)}
                          icon={
                            c.is_archived ? (
                              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            )
                          }
                        >
                          {c.is_archived ? 'Reativar' : 'Arquivar'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleDeleteColor(c.id)}
                          icon={<Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />}
                        >
                          Excluir
                        </Button>
                      </div>
                    </>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
