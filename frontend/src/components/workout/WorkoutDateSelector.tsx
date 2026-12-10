import { Calendar } from 'lucide-react';

export type WorkoutDatePreset = 'today' | 'yesterday' | 'custom';

export function formatLocalDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Converte a escolha de data de referência do treino (Hoje, Ontem / 1 dia antes ou Outra data)
 * em um timestamp ISO coerente para salvar no PostgreSQL/Neon e posicionar corretamente na Rede Neural.
 */
export function resolveWorkoutReferenceIso(
  preset: WorkoutDatePreset,
  customDate?: string,
  referenceNow = new Date()
): string {
  if (preset === 'today') {
    return referenceNow.toISOString();
  }

  if (preset === 'yesterday') {
    const yesterday = new Date(referenceNow.getTime() - 24 * 60 * 60 * 1000);
    return yesterday.toISOString();
  }

  if (customDate && /^\d{4}-\d{2}-\d{2}$/.test(customDate)) {
    const [year, month, day] = customDate.split('-').map(Number);
    const chosen = new Date(
      year,
      month - 1,
      day,
      referenceNow.getHours(),
      referenceNow.getMinutes(),
      0,
      0
    );
    if (!Number.isNaN(chosen.getTime())) {
      return chosen.toISOString();
    }
  }

  return referenceNow.toISOString();
}

interface WorkoutDateSelectorProps {
  preset: WorkoutDatePreset;
  customDate: string;
  onChangePreset: (next: WorkoutDatePreset) => void;
  onChangeCustomDate: (next: string) => void;
}

export function WorkoutDateSelector({
  preset,
  customDate,
  onChangePreset,
  onChangeCustomDate,
}: WorkoutDateSelectorProps) {
  const todayIso = formatLocalDateIso(new Date());

  return (
    <div
      data-testid="workout-date-selector"
      className="space-y-2 rounded-2xl border border-[#1E3A6E] bg-[#071329]/90 p-3 text-left"
    >
      <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-200">
        <Calendar className="h-3.5 w-3.5 text-cyan-400" />
        <span>A qual data este treino se refere?</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Data de referência do treino">
        <button
          type="button"
          data-testid="workout-date-today"
          aria-pressed={preset === 'today'}
          onClick={() => onChangePreset('today')}
          className={`min-h-[38px] rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
            preset === 'today'
              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
              : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
          }`}
        >
          Hoje (Dia atual)
        </button>

        <button
          type="button"
          data-testid="workout-date-yesterday"
          aria-pressed={preset === 'yesterday'}
          onClick={() => onChangePreset('yesterday')}
          className={`min-h-[38px] rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
            preset === 'yesterday'
              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
              : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
          }`}
        >
          Ontem (1 dia antes)
        </button>

        <button
          type="button"
          data-testid="workout-date-custom"
          aria-pressed={preset === 'custom'}
          onClick={() => onChangePreset('custom')}
          className={`min-h-[38px] rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
            preset === 'custom'
              ? 'border-sky-400 bg-sky-500/20 text-sky-100'
              : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
          }`}
        >
          Outra data
        </button>
      </div>

      {preset === 'custom' && (
        <input
          type="date"
          max={todayIso}
          value={customDate}
          onChange={(e) => onChangeCustomDate(e.target.value)}
          data-testid="workout-date-custom-input"
          aria-label="Selecionar outra data do treino"
          className="mt-1 w-full rounded-xl border border-[#1E3A6E] bg-[#0B1730] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
        />
      )}
    </div>
  );
}
