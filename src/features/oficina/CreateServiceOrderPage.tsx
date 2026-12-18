import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Camera, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { useToast } from '../../components/ui/StatusFeedback';
import { Card } from '../../components/ui/Surface';
import { parseBRLInput } from '../../lib/format/currency';
import { formatBrazilianPhoneInput, normalizePhoneToE164 } from '../../lib/format/phone';
import { getFriendlyErrorMessage } from '../../lib/supabase/errors';
import { useAuth } from '../auth/AuthContext';
import { listBikeColors, listBikeModels } from '../motos/motos.repository';
import {
  createServiceOrder,
  removeStoragePaths,
  uploadStagingPhoto,
  validatePhotoFile,
  type UploadedPhotoMeta,
} from './oficina.repository';
import {
  MAX_ENTRY_PHOTOS,
  type ServiceOrderPriority,
} from './oficina.types';

interface StagedPhotoItem {
  localId: string;
  file: File;
  previewUrl: string;
  status: 'pending' | 'uploading' | 'uploaded' | 'error';
  errorMessage?: string;
  uploadedMeta?: UploadedPhotoMeta;
}

export function CreateServiceOrderPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { staff } = useAuth();
  const batchIdRef = useRef(crypto.randomUUID());

  const modelsQuery = useQuery({
    queryKey: ['bike-models'],
    queryFn: () => listBikeModels(false),
  });
  const colorsQuery = useQuery({
    queryKey: ['bike-colors'],
    queryFn: () => listBikeColors(false),
  });

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [bikeCondition, setBikeCondition] = useState('');
  const [bikeModel, setBikeModel] = useState('');
  const [bikeColor, setBikeColor] = useState('');
  const [odometerRaw, setOdometerRaw] = useState('');
  const [serviceDescription, setServiceDescription] = useState('');
  const [budgetRaw, setBudgetRaw] = useState('');
  const [deadlineRaw, setDeadlineRaw] = useState('');
  const [priority, setPriority] = useState<ServiceOrderPriority | ''>('');
  const [internalNotes, setInternalNotes] = useState('');

  const [photos, setPhotos] = useState<StagedPhotoItem[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const photosRef = useRef<StagedPhotoItem[]>([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      for (const item of photosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  function handleSelectPhotos(e: ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_ENTRY_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setPhotoError(`Limite de ${MAX_ENTRY_PHOTOS} fotos por ordem de serviço atingido.`);
      return;
    }

    const accepted: StagedPhotoItem[] = [];
    const messages: string[] = [];

    for (const file of files.slice(0, remainingSlots)) {
      const err = validatePhotoFile(file);
      if (err) {
        messages.push(err);
      } else {
        accepted.push({
          localId: crypto.randomUUID(),
          file,
          previewUrl: URL.createObjectURL(file),
          status: 'pending',
        });
      }
    }

    if (files.length > remainingSlots) {
      messages.push(`Apenas ${remainingSlots} foto(s) adicionada(s) para respeitar o máximo de ${MAX_ENTRY_PHOTOS}.`);
    }

    if (messages.length > 0) {
      setPhotoError(messages.join(' '));
    }

    if (accepted.length > 0) {
      setPhotos((prev) => [...prev, ...accepted]);
    }
  }

  async function handleRemovePhoto(localId: string) {
    const target = photos.find((p) => p.localId === localId);
    if (!target) return;
    URL.revokeObjectURL(target.previewUrl);
    setPhotos((prev) => prev.filter((p) => p.localId !== localId));
    if (target.uploadedMeta) {
      await removeStoragePaths([target.uploadedMeta.storage_path]);
    }
  }

  async function uploadSinglePhoto(item: StagedPhotoItem): Promise<UploadedPhotoMeta | null> {
    if (!staff) return null;
    if (item.status === 'uploaded' && item.uploadedMeta) {
      return item.uploadedMeta;
    }

    setPhotos((prev) =>
      prev.map((p) =>
        p.localId === item.localId
          ? { ...p, status: 'uploading', errorMessage: undefined }
          : p,
      ),
    );

    try {
      const meta = await uploadStagingPhoto(item.file, staff.user_id, batchIdRef.current);
      setPhotos((prev) =>
        prev.map((p) =>
          p.localId === item.localId
            ? { ...p, status: 'uploaded', uploadedMeta: meta, errorMessage: undefined }
            : p,
        ),
      );
      return meta;
    } catch (err) {
      const msg = getFriendlyErrorMessage(err, `Falha no envio de "${item.file.name}".`);
      setPhotos((prev) =>
        prev.map((p) =>
          p.localId === item.localId ? { ...p, status: 'error', errorMessage: msg } : p,
        ),
      );
      return null;
    }
  }

  async function handleCancelAndCleanup() {
    const uploadedPaths = photos
      .map((p) => p.uploadedMeta?.storage_path)
      .filter((p): p is string => Boolean(p));
    await removeStoragePaths(uploadedPaths);
    void navigate('/oficina');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setPhotoError(null);

    const nextErrors: Record<string, string> = {};
    const trimmedCustomer = customerName.trim();
    if (!trimmedCustomer) {
      nextErrors.customerName = 'Nome do cliente é obrigatório.';
    }

    const phoneResult = normalizePhoneToE164(customerPhone);
    if (!phoneResult.valid || !phoneResult.e164) {
      nextErrors.customerPhone = phoneResult.error ?? 'Telefone inválido.';
    }

    if (!bikeCondition.trim()) {
      nextErrors.bikeCondition = 'Descreva o estado físico da moto na entrada.';
    }
    if (!bikeModel.trim()) {
      nextErrors.bikeModel = 'Modelo da moto é obrigatório.';
    }
    if (!bikeColor.trim()) {
      nextErrors.bikeColor = 'Cor da moto é obrigatória.';
    }

    const odometerVal = odometerRaw.trim() === '' ? NaN : Number(odometerRaw);
    if (!Number.isInteger(odometerVal) || odometerVal < 0) {
      nextErrors.odometerKm = 'Informe um odômetro inteiro maior ou igual a zero.';
    }

    if (!serviceDescription.trim()) {
      nextErrors.serviceDescription = 'Descrição do serviço é obrigatória.';
    }

    const budgetParsed = parseBRLInput(budgetRaw);
    if (!budgetParsed.valid) {
      nextErrors.budgetAmount = 'Orçamento inválido. Use valor não negativo ou deixe vazio.';
    }

    let deadlineDays: number | null = null;
    if (deadlineRaw.trim() !== '') {
      const dNum = Number(deadlineRaw);
      if (!Number.isInteger(dNum) || dNum < 0) {
        nextErrors.deadlineDays = 'Prazo deve ser um número inteiro de dias (0 ou maior).';
      } else {
        deadlineDays = dNum;
      }
    }

    if (photos.length === 0) {
      setPhotoError('Adicione pelo menos uma foto de entrada antes de abrir a OS.');
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || photos.length === 0) {
      return;
    }

    if (!staff) {
      setSubmitError('Sessão interna não identificada.');
      return;
    }

    setSubmitting(true);
    try {
      const uploadedMetas: UploadedPhotoMeta[] = [];
      let failedCount = 0;

      for (const item of photos) {
        const meta = await uploadSinglePhoto(item);
        if (meta) {
          uploadedMetas.push(meta);
        } else {
          failedCount += 1;
        }
      }

      if (failedCount > 0 || uploadedMetas.length !== photos.length) {
        setSubmitError(
          'Uma ou mais fotos falharam no envio. Reenvie ou remova os arquivos marcados em vermelho antes de concluir a abertura da OS.',
        );
        return;
      }

      const result = await createServiceOrder({
        customerName: trimmedCustomer,
        customerPhoneRaw: customerPhone.trim(),
        customerPhoneE164: phoneResult.e164!,
        bikeCondition: bikeCondition.trim(),
        bikeModel: bikeModel.trim(),
        bikeColor: bikeColor.trim(),
        odometerKm: odometerVal,
        serviceDescription: serviceDescription.trim(),
        budgetAmount: budgetParsed.value,
        deadlineDays,
        priority: priority || null,
        internalNotes: internalNotes.trim() || null,
        photos: uploadedMetas,
      });

      void queryClient.invalidateQueries({ queryKey: ['service-orders'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-snapshot'] });
      notify(`Ordem de serviço ${result.order_number} aberta.`);
      void navigate(`/oficina/${result.service_order_id}`, {
        state: {
          freshPortalToken: result.initial_portal_token,
          freshPortalExpiresAt: result.portal_expires_at,
        },
      });
    } catch (err) {
      setSubmitError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-2">
        <Link
          to="/oficina"
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para oficina
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-on-surface">
          Abrir ordem de serviço
        </h1>
        <p className="text-sm text-muted">
          Registre os dados de entrada, estado físico da moto e pelo menos uma foto privada antes de iniciar o atendimento.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {/* Cliente */}
        <Card className="p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-semibold text-on-surface">Dados do cliente</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Nome do cliente"
              required
              placeholder="Ex: Carlos Eduardo Mendes"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              error={fieldErrors.customerName}
            />
            <Input
              label="Telefone / WhatsApp"
              required
              type="tel"
              placeholder="(11) 98765-4321 ou +55..."
              hint="Aceita máscara brasileira ou formato internacional com +."
              value={customerPhone}
              onChange={(e) => setCustomerPhone(formatBrazilianPhoneInput(e.target.value))}
              error={fieldErrors.customerPhone}
            />
          </div>
        </Card>

        {/* Moto e entrada */}
        <Card className="p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-semibold text-on-surface">Moto e avaliação de entrada</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input
              label="Modelo da moto"
              required
              list="tfg-os-models"
              placeholder="Aceita motos fora do catálogo"
              value={bikeModel}
              onChange={(e) => setBikeModel(e.target.value)}
              error={fieldErrors.bikeModel}
            />
            <datalist id="tfg-os-models">
              {(modelsQuery.data ?? []).map((m) => (
                <option key={m.id} value={m.name} />
              ))}
            </datalist>

            <Input
              label="Cor"
              required
              list="tfg-os-colors"
              placeholder="Ex: Preto Fosco"
              value={bikeColor}
              onChange={(e) => setBikeColor(e.target.value)}
              error={fieldErrors.bikeColor}
            />
            <datalist id="tfg-os-colors">
              {(colorsQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>

            <div className="sm:col-span-2 lg:col-span-1">
              <Input
                label="Odômetro (km)"
                required
                type="number"
                min={0}
                step={1}
                placeholder="0"
                value={odometerRaw}
                onChange={(e) => setOdometerRaw(e.target.value)}
                error={fieldErrors.odometerKm}
              />
            </div>
          </div>

          <Textarea
            label="Estado físico da moto na entrada"
            required
            placeholder="Ex: Risco leve na carenagem esquerda, carregador entregue junto, bateria em 40%."
            hint="Condição física observada no recebimento (não confundir com status da OS)."
            value={bikeCondition}
            onChange={(e) => setBikeCondition(e.target.value)}
            error={fieldErrors.bikeCondition}
          />

          <Textarea
            label="Descrição do serviço (interno)"
            required
            placeholder="Relato do cliente e serviços previstos pela oficina"
            hint="Texto interno da oficina; não é publicado automaticamente no portal do cliente."
            value={serviceDescription}
            onChange={(e) => setServiceDescription(e.target.value)}
            error={fieldErrors.serviceDescription}
          />
        </Card>

        {/* Campos opcionais */}
        <Card className="p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-semibold text-on-surface">
            Estimativas, prioridade e notas internas (opcionais)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input
              label="Orçamento / valor estimado (BRL)"
              hideOptionalLabel
              placeholder="Deixe vazio se não informado"
              hint="Informativo; vazio difere de R$ 0,00."
              value={budgetRaw}
              onChange={(e) => setBudgetRaw(e.target.value)}
              error={fieldErrors.budgetAmount}
            />

            <Input
              label="Prazo em dias corridos"
              hideOptionalLabel
              type="number"
              min={0}
              step={1}
              placeholder="Ex: 3"
              hint="Dias corridos contados a partir da abertura."
              value={deadlineRaw}
              onChange={(e) => setDeadlineRaw(e.target.value)}
              error={fieldErrors.deadlineDays}
            />

            <div className="sm:col-span-2 lg:col-span-1">
              <Select
                label="Prioridade"
                hideOptionalLabel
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
          </div>

          <Textarea
            label="Observações internas"
            hideOptionalLabel
            placeholder="Notas técnicas ou comerciais restritas à equipe..."
            hint="Visível apenas para a equipe TFG. Nunca aparece no portal do cliente."
            value={internalNotes}
            onChange={(e) => setInternalNotes(e.target.value)}
          />
        </Card>

        {/* Fotos de entrada (Storage privado) */}
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-on-surface">
                Fotos de entrada <span className="text-primary">*</span>
              </h2>
              <p className="text-xs text-muted">
                Obrigatório enviar de 1 a {MAX_ENTRY_PHOTOS} fotos em JPEG, PNG ou WebP (até 8 MB cada), armazenadas em bucket privado.
              </p>
            </div>

            <label className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-lg bg-surface-raised border border-outline-strong hover:bg-surface-hover text-sm font-medium text-on-surface inline-flex items-center justify-center gap-2 cursor-pointer shrink-0">
              <Camera className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Selecionar ou capturar fotos ({photos.length}/{MAX_ENTRY_PHOTOS})</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleSelectPhotos}
                className="sr-only"
              />
            </label>
          </div>

          {photoError && (
            <p role="alert" className="text-sm text-danger">
              {photoError}
            </p>
          )}

          {photos.length === 0 ? (
            <div className="border-t border-outline pt-5 pb-2 text-center text-sm text-muted flex flex-col items-center gap-2">
              <UploadCloud className="h-6 w-6 text-muted" aria-hidden="true" />
              <span>Nenhuma foto selecionada. Selecione pelo menos uma foto para abrir a OS.</span>
            </div>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {photos.map((item) => (
                <li
                  key={item.localId}
                  className={`rounded-lg border p-2.5 space-y-2 bg-surface-raised ${
                    item.status === 'error' ? 'border-danger' : 'border-outline'
                  }`}
                >
                  <div className="aspect-[4/3] rounded-md overflow-hidden bg-background">
                    <img
                      src={item.previewUrl}
                      alt={`Prévia de ${item.file.name}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-on-surface truncate" title={item.file.name}>
                      {item.file.name}
                    </p>
                    <p className="text-xs text-muted tabular-nums">
                      {(item.file.size / (1024 * 1024)).toFixed(2)} MB ·{' '}
                      {item.status === 'uploaded'
                        ? 'Enviada'
                        : item.status === 'uploading'
                          ? 'Enviando...'
                          : item.status === 'error'
                            ? 'Falha no envio'
                            : 'Aguardando envio'}
                    </p>
                    {item.errorMessage && (
                      <p className="text-xs text-danger">{item.errorMessage}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {item.status === 'error' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void uploadSinglePhoto(item)}
                        icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                      >
                        Reenviar
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={submitting}
                      onClick={() => void handleRemovePhoto(item.localId)}
                      icon={<Trash2 className="h-3.5 w-3.5 text-danger" aria-hidden="true" />}
                    >
                      Remover
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-danger/40 bg-danger-surface p-4 text-sm text-danger"
          >
            {submitError}
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
          <Button
            variant="secondary"
            disabled={submitting}
            onClick={() => void handleCancelAndCleanup()}
          >
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            Abrir ordem de serviço
          </Button>
        </div>
      </form>
    </div>
  );
}
