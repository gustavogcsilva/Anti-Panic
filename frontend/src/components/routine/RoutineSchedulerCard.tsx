import {
  AlarmClock,
  CheckCircle2,
  Clock,
  FastForward,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import type {
  RoutineCategory,
  RoutineConfirmationStatus,
  RoutineItem,
} from '../../types';
import { formatNodeDateTime, toSafeDisplayText } from '../neural/neuralGraphUtils';

const ROUTINE_CATEGORIES: Array<{ id: RoutineCategory; label: string }> = [
  { id: 'matinal', label: 'Rotina matinal' },
  { id: 'trabalho', label: 'Trabalho' },
  { id: 'pausa', label: 'Pausa / Respiração' },
  { id: 'exercicio', label: 'Exercício' },
  { id: 'estudo', label: 'Estudo' },
  { id: 'leitura', label: 'Leitura' },
  { id: 'retorno', label: 'Retorno para casa' },
  { id: 'outro', label: 'Outro' },
];

const WEEKDAYS = [
  { id: 0, label: 'Dom' },
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
];

interface RoutineSchedulerCardProps {
  onRoutineConfirmed?: () => void;
}

export function RoutineSchedulerCard({ onRoutineConfirmed }: RoutineSchedulerCardProps) {
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState<RoutineCategory>('matinal');
  const [horario, setHorario] = useState('08:00');
  const [janelaMinutos, setJanelaMinutos] = useState(30);
  const [diasSemana, setDiasSemana] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadRoutines = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.getRoutineItems();
      setRoutines(data.routines);
    } catch {
      // Silencioso se offline ou mockado em teste
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoutines();
    const onUpdated = () => void loadRoutines();
    window.addEventListener('respira:routines-updated', onUpdated);
    return () => window.removeEventListener('respira:routines-updated', onUpdated);
  }, [loadRoutines]);

  const toggleDay = (dayId: number) => {
    setDiasSemana((prev) =>
      prev.includes(dayId)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayId)
          : prev
        : [...prev, dayId].sort()
    );
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (titulo.trim().length < 2) {
      setError('Informe um título para a nova rotina (mín. 2 caracteres).');
      return;
    }

    setIsSaving(true);
    try {
      await api.createRoutineItem({
        titulo: titulo.trim(),
        categoria,
        horario,
        janelaMinutos,
        diasSemana,
      });
      setTitulo('');
      setIsFormOpen(false);
      setFeedback('Nova rotina salva no Neon e integrada ao verificador de horários!');
      window.dispatchEvent(new Event('respira:routines-updated'));
      await loadRoutines();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a rotina.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirm = async (
    routine: RoutineItem,
    status: RoutineConfirmationStatus
  ) => {
    setBusyId(routine.id);
    setError(null);
    try {
      const res = await api.confirmRoutineItem(routine.id, {
        status,
        snoozeMinutes: status === 'SNOOZED' ? 15 : undefined,
      });
      window.dispatchEvent(new Event('respira:routines-updated'));
      if (status === 'CONFIRMED') {
        window.dispatchEvent(
          new CustomEvent('respira:neural-updated', {
            detail: { focusNodeId: res.neuralNode?.id },
          })
        );
        onRoutineConfirmed?.();
      }
      await loadRoutines();
    } catch {
      setError('Não foi possível registrar a confirmação agora.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await api.deleteRoutineItem(id);
      window.dispatchEvent(new Event('respira:routines-updated'));
      await loadRoutines();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      data-testid="routine-scheduler-card"
      className="space-y-3 rounded-2xl border border-[#1A3360] bg-[#09162E] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
            <AlarmClock className="h-4 w-4" />
            Rotinas Programadas &amp; Confirmação na Hora
          </span>
          <p className="mt-0.5 text-xs text-slate-300">
            Cadastre novas rotinas com horário e dias. Quando chegar a hora, o Respira solicita sua
            confirmação e registra o nó na Rede Neural 3D.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsFormOpen((v) => !v);
            setError(null);
          }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-cyan-400"
        >
          <Plus className="h-4 w-4" />
          <span>{isFormOpen ? 'Fechar' : 'Nova rotina'}</span>
        </button>
      </div>

      {feedback && (
        <p className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-200">
          {feedback}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-200">
          {error}
        </p>
      )}

      {isFormOpen && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="space-y-3 rounded-xl border border-[#1C355E] bg-[#061022] p-3.5"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Título da rotina
              </label>
              <input
                type="text"
                maxLength={120}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex.: Caminhada, Leitura, Pausa do trabalho"
                className="w-full rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Categoria
              </label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as RoutineCategory)}
                className="w-full rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                {ROUTINE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Horário
              </label>
              <input
                type="time"
                value={horario}
                onChange={(e) => setHorario(e.target.value)}
                className="w-full rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Janela de aviso
              </label>
              <select
                value={janelaMinutos}
                onChange={(e) => setJanelaMinutos(Number(e.target.value))}
                className="w-full rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                <option value={15}>15 minutos</option>
                <option value={30}>30 minutos</option>
                <option value={60}>60 minutos</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-semibold text-slate-300">
              Frequência / Dias da semana
            </label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d) => {
                const selected = diasSemana.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDay(d.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      selected
                        ? 'bg-cyan-500 text-slate-950'
                        : 'border border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="rounded-xl border border-[#1C355E] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Salvar rotina
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="text-xs text-slate-400">Carregando rotinas programadas...</p>
      ) : routines.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#1E3A6E] bg-[#061022]/60 px-3 py-3 text-xs text-slate-400">
          Nenhuma rotina programada cadastrada ainda. Clique em <strong>Nova rotina</strong> para
          adicionar seus horários de rotina matinal, trabalho, pausas, exercício ou estudo.
        </p>
      ) : (
        <ul className="space-y-2">
          {routines.map((routine) => {
            const conf = routine.todayConfirmation;
            const isBusy = busyId === routine.id;
            return (
              <li
                key={routine.id}
                className={`rounded-xl border p-3 ${
                  routine.isDueNow
                    ? 'border-amber-400/60 bg-amber-950/25'
                    : 'border-[#172C52] bg-[#0C1D3A]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-cyan-500/20 px-2 py-0.5 text-[11px] font-bold text-cyan-200">
                        {routine.horario}
                      </span>
                      <p className="truncate text-xs font-bold text-white">
                        {toSafeDisplayText(routine.titulo)}
                      </p>
                      <span className="rounded-full border border-[#1E3A6E] bg-[#08152D] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        {routine.categoria}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {conf ? (
                        conf.status === 'CONFIRMED' ? (
                          <span className="font-semibold text-emerald-300">
                            Confirmada em {formatNodeDateTime(conf.confirmadoEm)}
                          </span>
                        ) : conf.status === 'SNOOZED' ? (
                          <span className="font-semibold text-amber-300">
                            Adiada em {formatNodeDateTime(conf.confirmadoEm)}
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            Pulada em {formatNodeDateTime(conf.confirmadoEm)}
                          </span>
                        )
                      ) : routine.isDueNow ? (
                        <span className="font-semibold text-amber-300">
                          Aguardando confirmação agora
                        </span>
                      ) : (
                        'Aguardando horário programado'
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleDelete(routine.id)}
                    aria-label={`Remover rotina ${routine.titulo}`}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-950/60 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleConfirm(routine, 'CONFIRMED')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Confirmar realização
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleConfirm(routine, 'SNOOZED')}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-950/40 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-900/50 disabled:opacity-50"
                  >
                    <Clock className="h-3 w-3" />
                    Adiar / Lembrar depois
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleConfirm(routine, 'SKIPPED')}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1E3A6E] bg-[#0B1730] px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:text-white disabled:opacity-50"
                  >
                    <FastForward className="h-3 w-3" />
                    Pular
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
