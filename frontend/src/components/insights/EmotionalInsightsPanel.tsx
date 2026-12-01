import {
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  analyzeEmotionalInsights,
  PREFIX_META,
  type EmotionalPrefix,
} from '../../services/emotionalInsights';
import type { ChatMessage } from '../../types';

interface EmotionalInsightsPanelProps {
  messages: ChatMessage[];
  isLoading?: boolean;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function EmotionalInsightsPanel({
  messages,
  isLoading = false,
}: EmotionalInsightsPanelProps) {
  const todayIso = useMemo(() => getTodayIso(), []);
  const now = useMemo(() => new Date(), []);

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0..11

  const insights = useMemo(() => analyzeEmotionalInsights(messages), [messages]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ day: number | null; isoDate: string | null }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ day: null, isoDate: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const isoDate = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
        d
      ).padStart(2, '0')}`;
      cells.push({ day: d, isoDate });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const legendOrder: EmotionalPrefix[] = [
    'PANIC',
    'ANS',
    'TENSAO',
    'TRIST',
    'SONO',
    'CALMA',
  ];

  return (
    <section className="w-full space-y-4 text-left">
      {/* 1. MINI DASHBOARD DE PICOS DE INTENSIDADE EMOCIONAL */}
      <div className="rounded-3xl border border-calm-200 bg-white/95 p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                Picos de Intensidade Emocional
              </h2>
              <p className="text-[11px] text-slate-500">
                Dias com maior intensidade de ansiedade ou pânico e possíveis causas
              </p>
            </div>
          </div>
          <span className="rounded-full bg-calm-50 px-2.5 py-1 text-[11px] font-semibold text-calm-700">
            {insights.peakDays.length} pico(s)
          </span>
        </div>

        {isLoading ? (
          <p className="mt-4 text-center text-xs text-slate-500">
            Analisando seu histórico emocional...
          </p>
        ) : insights.peakDays.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-calm-200 bg-calm-50/40 p-4 text-center">
            <Sparkles className="mx-auto mb-1.5 h-5 w-5 text-calm-600" />
            <p className="text-xs font-semibold text-slate-700">
              Nenhum pico de intensidade alta registrado ainda
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Quando você conversar sobre ansiedade ou acionar o Modo Crise, os dias de maior
              intensidade e suas possíveis causas aparecerão automaticamente aqui.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {insights.peakDays.map((peak) => {
              const barColor =
                peak.intensityLevel === 'critica'
                  ? 'bg-rose-500'
                  : peak.intensityLevel === 'alta'
                    ? 'bg-amber-500'
                    : 'bg-calm-500';

              return (
                <div
                  key={peak.isoDate}
                  className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3 transition hover:border-calm-200"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Flame
                        className={`h-4 w-4 shrink-0 ${
                          peak.intensityLevel === 'critica'
                            ? 'text-rose-500'
                            : 'text-amber-500'
                        }`}
                      />
                      <span className="text-xs font-bold text-slate-800">
                        Dia {peak.shortDate} — {peak.intensityLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <Clock className="h-3 w-3" />
                        {peak.peakTime}
                      </span>
                    </div>
                  </div>

                  {/* Barra visual de intensidade */}
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${peak.intensityScore}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-slate-600">
                      {peak.intensityScore}%
                    </span>
                  </div>

                  {/* Prefixos do dia */}
                  <div className="mt-2 flex flex-wrap gap-1">
                    {peak.prefixes.map((prefix) => (
                      <span
                        key={prefix}
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${PREFIX_META[prefix].badgeClass}`}
                      >
                        {PREFIX_META[prefix].label}
                      </span>
                    ))}
                  </div>

                  {/* Possíveis causas identificadas */}
                  <div className="mt-2 text-[11px] leading-relaxed text-slate-600">
                    <span className="font-semibold text-slate-700">Possíveis causas: </span>
                    {peak.possibleCauses.join(' • ')}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. MINI CALENDÁRIO INTERATIVO COM PREFIXOS (ANS, PANIC, ETC.) */}
      <div className="rounded-3xl border border-calm-200 bg-white/95 p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-calm-100 text-calm-700">
              <CalendarDays className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">
                Mini Calendário Emocional
              </h2>
              <p className="text-[11px] text-slate-500">
                Visão mensal dos dias com prefixos emocionais
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Mês anterior"
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-calm-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[112px] text-center text-xs font-bold text-slate-700">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Próximo mês"
              className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-calm-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Cabeçalho dos dias da semana */}
        <div className="mt-4 grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400"
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Grade do mês */}
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.isoDate) {
              return <div key={`empty-${idx}`} className="h-12 rounded-xl" />;
            }

            const summary = insights.daysByIso[cell.isoDate];
            const isToday = cell.isoDate === todayIso;
            const primaryMeta = summary ? PREFIX_META[summary.primaryPrefix] : null;

            return (
              <div
                key={cell.isoDate}
                className={`flex h-12 flex-col items-center justify-between rounded-xl border p-1 ${
                  summary
                    ? 'border-slate-200 bg-white'
                    : 'border-transparent bg-slate-50/60 text-slate-500'
                }`}
              >
                <span
                  className={`text-[11px] font-bold leading-none ${
                    isToday
                      ? 'rounded-full bg-calm-600 px-1.5 py-0.5 text-white'
                      : 'text-slate-700'
                  }`}
                >
                  {cell.day}
                </span>

                {primaryMeta ? (
                  <span
                    className={`w-full truncate rounded px-0.5 text-center text-[8px] font-extrabold leading-tight border ${primaryMeta.badgeClass}`}
                  >
                    {primaryMeta.label}
                  </span>
                ) : (
                  <span className="h-3" />
                )}
              </div>
            );
          })}
        </div>

        {/* Legenda dos prefixos */}
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {legendOrder.map((code) => {
            const meta = PREFIX_META[code];
            return (
              <span
                key={code}
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                {meta.label}: {meta.description}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
