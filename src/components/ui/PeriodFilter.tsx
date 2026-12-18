import { Calendar } from 'lucide-react';
import { getDefaultPeriodDates, getTodaySaoPauloDateString } from '../../lib/format/datetime';
import { Button } from './Button';

export interface DateRangeValue {
  startDate: string;
  endDate: string;
}

interface PeriodFilterProps {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
}

export function PeriodFilter({ value, onChange }: PeriodFilterProps) {
  const today = getTodaySaoPauloDateString();
  const last7 = getDefaultPeriodDates(7);
  const last30 = getDefaultPeriodDates(30);
  const last90 = getDefaultPeriodDates(90);

  const isPreset = (range: DateRangeValue) =>
    value.startDate === range.startDate && value.endDate === range.endDate;

  return (
    <div className="rounded-xl border border-outline bg-surface p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          Período de análise (fuso de São Paulo)
        </span>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <Button
            size="sm"
            variant={isPreset({ startDate: today, endDate: today }) ? 'primary' : 'secondary'}
            onClick={() => onChange({ startDate: today, endDate: today })}
          >
            Hoje
          </Button>
          <Button
            size="sm"
            variant={isPreset(last7) ? 'primary' : 'secondary'}
            onClick={() => onChange(last7)}
          >
            7 dias
          </Button>
          <Button
            size="sm"
            variant={isPreset(last30) ? 'primary' : 'secondary'}
            onClick={() => onChange(last30)}
          >
            30 dias
          </Button>
          <Button
            size="sm"
            variant={isPreset(last90) ? 'primary' : 'secondary'}
            onClick={() => onChange(last90)}
          >
            90 dias
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto">
        <label className="flex flex-col gap-1 text-xs font-medium text-muted min-w-0">
          Data inicial
          <input
            type="date"
            value={value.startDate}
            max={value.endDate}
            onChange={(e) => {
              const nextStart = e.target.value;
              if (!nextStart) return;
              onChange({
                startDate: nextStart,
                endDate: nextStart > value.endDate ? nextStart : value.endDate,
              });
            }}
            className="w-full min-w-0 rounded-lg bg-surface-raised border border-outline-strong px-3 py-2 text-sm text-on-surface min-h-[44px] tabular-nums"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-muted min-w-0">
          Data final
          <input
            type="date"
            value={value.endDate}
            min={value.startDate}
            onChange={(e) => {
              const nextEnd = e.target.value;
              if (!nextEnd) return;
              onChange({
                startDate: nextEnd < value.startDate ? nextEnd : value.startDate,
                endDate: nextEnd,
              });
            }}
            className="w-full min-w-0 rounded-lg bg-surface-raised border border-outline-strong px-3 py-2 text-sm text-on-surface min-h-[44px] tabular-nums"
          />
        </label>
      </div>
    </div>
  );
}
