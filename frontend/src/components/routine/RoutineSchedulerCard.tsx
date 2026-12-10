import {
  AlarmClock,
  Camera,
  CheckCircle2,
  Clock,
  FastForward,
  Loader2,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../../services/api';
import type {
  RoutineCategory,
  RoutineConfirmationStatus,
  RoutineFrequency,
  RoutineItem,
  VisionMode,
} from '../../types';
import { formatNodeDateTime, toSafeDisplayText } from '../neural/neuralGraphUtils';
import { PhotoAnalyzerModal } from '../vision/PhotoAnalyzerModal';

const ROUTINE_CATEGORIES: Array<{ id: RoutineCategory; label: string }> = [
  { id: 'matinal', label: 'Rotina matinal' },
  { id: 'exercicio', label: 'Academia / Exercício' },
  { id: 'leitura', label: 'Leitura' },
  { id: 'trabalho', label: 'Trabalho' },
  { id: 'pausa', label: 'Pausa / Respiração' },
  { id: 'estudo', label: 'Estudo' },
  { id: 'retorno', label: 'Retorno para casa' },
  { id: 'outro', label: 'Outro' },
];

const FREQUENCY_OPTIONS: Array<{ id: RoutineFrequency; label: string; hint: string }> = [
  { id: 'daily', label: 'Diária', hint: 'Todos os dias' },
  { id: 'weekly', label: 'Semanal', hint: 'Dias da semana' },
  { id: 'monthly', label: 'Mensal', hint: 'Dia(s) do mês' },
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

const QUICK_MONTH_DAYS = [1, 5, 10, 15, 20, 25, 28];

function formatRecurrenceBadge(routine: RoutineItem): string {
  const freq: RoutineFrequency =
    routine.frequencia === 'weekly' || routine.frequencia === 'monthly'
      ? routine.frequencia
      : 'daily';
  if (freq === 'daily') return 'Diária';
  if (freq === 'monthly') {
    const days = routine.diasMes && routine.diasMes.length > 0 ? routine.diasMes : [1];
    return `Mensal (dia ${days.join(', ')})`;
  }
  const labels = (routine.diasSemana ?? [])
    .map((d) => WEEKDAYS.find((w) => w.id === d)?.label)
    .filter(Boolean);
  return labels.length > 0 ? `Semanal (${labels.join(', ')})` : 'Semanal';
}

interface RoutineSchedulerCardProps {
  onRoutineConfirmed?: () => void;
}

export function RoutineSchedulerCard({ onRoutineConfirmed }: RoutineSchedulerCardProps) {
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState<RoutineCategory>('matinal');
  const [frequencia, setFrequencia] = useState<RoutineFrequency>('daily');
  const [horario, setHorario] = useState('08:00');
  const [janelaMinutos, setJanelaMinutos] = useState(30);
  const [diasSemana, setDiasSemana] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [diasMes, setDiasMes] = useState<number[]>([1]);
  const [ativa, setAtiva] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [photoModalState, setPhotoModalState] = useState<{
    open: boolean;
    mode: VisionMode;
    routineId?: string;
  }>({ open: false, mode: 'workout' });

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

  const resetForm = () => {
    setEditingId(null);
    setTitulo('');
    setCategoria('matinal');
    setFrequencia('daily');
    setHorario('08:00');
    setJanelaMinutos(30);
    setDiasSemana([0, 1, 2, 3, 4, 5, 6]);
    setDiasMes([1]);
    setAtiva(true);
    setError(null);
  };

  const openCreateForm = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const openEditForm = (routine: RoutineItem) => {
    setEditingId(routine.id);
    setTitulo(routine.titulo);
    setCategoria((routine.categoria as RoutineCategory) || 'outro');
    setFrequencia(
      routine.frequencia === 'weekly' || routine.frequencia === 'monthly'
        ? routine.frequencia
        : 'daily'
    );
    setHorario(routine.horario);
    setJanelaMinutos(routine.janelaMinutos || 30);
    setDiasSemana(
      routine.diasSemana && routine.diasSemana.length > 0
        ? routine.diasSemana
        : [1, 3, 5]
    );
    setDiasMes(
      routine.diasMes && routine.diasMes.length > 0 ? routine.diasMes : [1]
    );
    setAtiva(routine.ativa);
    setError(null);
    setFeedback(null);
    setIsFormOpen(true);
  };

  const toggleDay = (dayId: number) => {
    setDiasSemana((prev) =>
      prev.includes(dayId)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayId)
          : prev
        : [...prev, dayId].sort((a, b) => a - b)
    );
  };

  const toggleMonthDay = (day: number) => {
    setDiasMes((prev) =>
      prev.includes(day)
        ? prev.length > 1
          ? prev.filter((d) => d !== day)
          : prev
        : [...prev, day].sort((a, b) => a - b)
    );
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (titulo.trim().length < 2) {
      setError('Informe um título para a rotina (mín. 2 caracteres).');
      return;
    }

    const payload = {
      titulo: titulo.trim(),
      categoria,
      frequencia,
      horario,
      janelaMinutos,
      diasSemana: frequencia === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : diasSemana,
      diasMes: frequencia === 'monthly' ? diasMes : [],
      ativa,
    };

    setIsSaving(true);
    try {
      if (editingId) {
        await api.updateRoutineItem(editingId, payload);
        setFeedback('Rotina atualizada e salva no Neon!');
      } else {
        await api.createRoutineItem(payload);
        setFeedback('Nova rotina salva no Neon e integrada ao verificador de horários!');
      }
      resetForm();
      setIsFormOpen(false);
      window.dispatchEvent(new Event('respira:routines-updated'));
      await loadRoutines();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a rotina.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (routine: RoutineItem) => {
    setBusyId(routine.id);
    setError(null);
    try {
      await api.toggleRoutineItem(routine.id, !routine.ativa);
      window.dispatchEvent(new Event('respira:routines-updated'));
      await loadRoutines();
    } catch {
      setError('Não foi possível alterar o status da rotina.');
    } finally {
      setBusyId(null);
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
            Rotinas Diárias, Semanais e Mensais
          </span>
          <p className="mt-0.5 text-xs text-slate-300">
            Crie e edite rotinas com recorrência diária, semanal ou mensal. Confirme na hora ou
            anexe a foto do treino/livro para registrar na Rede Neural.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPhotoModalState({ open: true, mode: 'workout' })}
            className="inline-flex min-h-[40px] touch-manipulation items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            <Camera className="h-4 w-4" />
            <span>Foto Treino / Livro</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isFormOpen) {
                setIsFormOpen(false);
                resetForm();
              } else {
                openCreateForm();
              }
            }}
            className="inline-flex min-h-[40px] touch-manipulation items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            <span>{isFormOpen ? 'Fechar' : 'Nova rotina'}</span>
          </button>
        </div>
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
          onSubmit={(e) => void handleSave(e)}
          className="space-y-3 rounded-xl border border-[#1C355E] bg-[#061022] p-3.5"
        >
          <p className="text-xs font-bold text-cyan-200">
            {editingId ? 'Alterar rotina existente' : 'Criar nova rotina'}
          </p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="routine-title-input"
                className="mb-1 block text-[11px] font-semibold text-slate-300"
              >
                Título da rotina
              </label>
              <input
                id="routine-title-input"
                type="text"
                maxLength={120}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex.: Academia, Leitura noturna, Revisão mensal"
                className="w-full rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="routine-category-select"
                className="mb-1 block text-[11px] font-semibold text-slate-300"
              >
                Categoria
              </label>
              <select
                id="routine-category-select"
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

          {/* Seletor de Frequência: Diária | Semanal | Mensal */}
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-300">
              Recorrência
            </span>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Recorrência da rotina">
              {FREQUENCY_OPTIONS.map((opt) => {
                const active = frequencia === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFrequencia(opt.id)}
                    className={`min-h-[40px] rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                        : 'border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="routine-time-input"
                className="mb-1 block text-[11px] font-semibold text-slate-300"
              >
                Horário
              </label>
              <input
                id="routine-time-input"
                type="time"
                value={horario}
                onChange={(e) => setHorario(e.target.value)}
                className="w-full rounded-xl border border-[#1C355E] bg-[#0B1730] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="routine-window-select"
                className="mb-1 block text-[11px] font-semibold text-slate-300"
              >
                Janela de aviso
              </label>
              <select
                id="routine-window-select"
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

          {frequencia === 'weekly' && (
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-slate-300">
                Dias da semana
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((d) => {
                  const selected = diasSemana.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleDay(d.id)}
                      className={`min-h-[34px] rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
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
          )}

          {frequencia === 'monthly' && (
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-slate-300">
                Dia(s) do mês
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_MONTH_DAYS.map((day) => {
                  const selected = diasMes.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleMonthDay(day)}
                      className={`min-h-[34px] rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                        selected
                          ? 'bg-cyan-500 text-slate-950'
                          : 'border border-[#1C355E] bg-[#0B1730] text-slate-300 hover:text-white'
                      }`}
                    >
                      Dia {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={ativa}
                onChange={(e) => setAtiva(e.target.checked)}
                className="h-4 w-4 rounded accent-cyan-500"
              />
              Rotina ativa
            </label>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsFormOpen(false);
                  resetForm();
                }}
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
                {editingId ? 'Salvar alterações' : 'Salvar rotina'}
              </button>
            </div>
          </div>
        </form>
      )}

      {isLoading ? (
        <p className="text-xs text-slate-400">Carregando rotinas programadas...</p>
      ) : routines.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#1E3A6E] bg-[#061022]/60 px-3 py-3 text-xs text-slate-400">
          Nenhuma rotina programada cadastrada ainda. Clique em <strong>Nova rotina</strong> para
          adicionar seus horários diários, semanais ou mensais.
        </p>
      ) : (
        <ul className="space-y-2">
          {routines.map((routine) => {
            const conf = routine.todayConfirmation;
            const isBusy = busyId === routine.id;
            const suggestedPhotoMode: VisionMode =
              routine.categoria === 'leitura' || /livr|leitur/i.test(routine.titulo)
                ? 'book'
                : 'workout';
            return (
              <li
                key={routine.id}
                className={`rounded-xl border p-3 ${
                  !routine.ativa
                    ? 'border-[#162747] bg-[#071124] opacity-75'
                    : routine.isDueNow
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
                      <span className="rounded-full border border-cyan-500/35 bg-cyan-950/40 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                        {formatRecurrenceBadge(routine)}
                      </span>
                      <span className="rounded-full border border-[#1E3A6E] bg-[#08152D] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                        {routine.categoria}
                      </span>
                      {!routine.ativa && (
                        <span className="rounded-full bg-slate-700/70 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                          Pausada
                        </span>
                      )}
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

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditForm(routine)}
                      aria-label={`Editar rotina ${routine.titulo}`}
                      title="Editar rotina"
                      className="rounded-lg p-1.5 text-slate-300 transition hover:bg-[#132952] hover:text-cyan-300"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleActive(routine)}
                      aria-label={
                        routine.ativa
                          ? `Pausar rotina ${routine.titulo}`
                          : `Ativar rotina ${routine.titulo}`
                      }
                      title={routine.ativa ? 'Pausar rotina' : 'Ativar rotina'}
                      className="rounded-lg p-1.5 text-slate-300 transition hover:bg-[#132952] hover:text-amber-300"
                    >
                      {routine.ativa ? (
                        <PauseCircle className="h-3.5 w-3.5" />
                      ) : (
                        <PlayCircle className="h-3.5 w-3.5 text-emerald-400" />
                      )}
                    </button>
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
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleConfirm(routine, 'CONFIRMED')}
                    className="inline-flex min-h-[34px] touch-manipulation items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Confirmar realização
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      setPhotoModalState({
                        open: true,
                        mode: suggestedPhotoMode,
                        routineId: routine.id,
                      })
                    }
                    className="inline-flex min-h-[34px] touch-manipulation items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-950/40 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-900/50"
                  >
                    <Camera className="h-3 w-3" />
                    Anexar foto
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleConfirm(routine, 'SNOOZED')}
                    className="inline-flex min-h-[34px] touch-manipulation items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-950/40 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-900/50 disabled:opacity-50"
                  >
                    <Clock className="h-3 w-3" />
                    Adiar
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleConfirm(routine, 'SKIPPED')}
                    className="inline-flex min-h-[34px] touch-manipulation items-center gap-1 rounded-lg border border-[#1E3A6E] bg-[#0B1730] px-2.5 py-1 text-[11px] font-semibold text-slate-300 transition hover:text-white disabled:opacity-50"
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

      <PhotoAnalyzerModal
        isOpen={photoModalState.open}
        initialMode={photoModalState.mode}
        targetRoutineId={photoModalState.routineId}
        onClose={() => setPhotoModalState((prev) => ({ ...prev, open: false }))}
        onAnalyzed={() => {
          void loadRoutines();
          onRoutineConfirmed?.();
        }}
      />
    </div>
  );
}
