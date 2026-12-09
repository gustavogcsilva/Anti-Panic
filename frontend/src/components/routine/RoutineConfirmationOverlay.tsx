import { AlarmClock, CheckCircle2, Clock, FastForward } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import type { RoutineConfirmationStatus, RoutineItem } from '../../types';

export function RoutineConfirmationOverlay() {
  const { isAuthenticated } = useAuth();
  const [dueRoutines, setDueRoutines] = useState<RoutineItem[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const checkDue = useCallback(async () => {
    if (!isAuthenticated || !navigator.onLine) return;
    try {
      const { dueRoutines: due } = await api.getRoutineItems();
      setDueRoutines(due);
    } catch {
      // Silencioso se offline ou em cold start
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setDueRoutines([]);
      return;
    }
    void checkDue();
    const interval = window.setInterval(() => void checkDue(), 45_000);
    const onUpdated = () => void checkDue();
    window.addEventListener('respira:routines-updated', onUpdated);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('respira:routines-updated', onUpdated);
    };
  }, [isAuthenticated, checkDue]);

  const handleAction = async (
    routine: RoutineItem,
    status: RoutineConfirmationStatus
  ) => {
    if (busyId) return;
    setBusyId(routine.id);
    try {
      const res = await api.confirmRoutineItem(routine.id, {
        status,
        snoozeMinutes: status === 'SNOOZED' ? 15 : undefined,
      });
      setDueRoutines((prev) => prev.filter((r) => r.id !== routine.id));
      window.dispatchEvent(new Event('respira:routines-updated'));
      if (status === 'CONFIRMED') {
        window.dispatchEvent(
          new CustomEvent('respira:neural-updated', {
            detail: { focusNodeId: res.neuralNode?.id },
          })
        );
        setToast(`Rotina "${routine.titulo}" confirmada e registrada na Rede Neural 3D!`);
      } else if (status === 'SNOOZED') {
        setToast(`Rotina "${routine.titulo}" adiada por 15 minutos.`);
      } else {
        setToast(`Rotina "${routine.titulo}" pulada por hoje.`);
      }
      window.setTimeout(() => setToast(null), 3500);
    } finally {
      setBusyId(null);
    }
  };

  if (!isAuthenticated || (dueRoutines.length === 0 && !toast)) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-3 right-3 z-50 mx-auto max-w-md space-y-2 sm:left-5 sm:right-auto sm:top-20 sm:bottom-auto">
      {toast && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-400/50 bg-[#072624]/95 px-4 py-2.5 text-xs font-semibold text-emerald-200 shadow-xl backdrop-blur-md"
        >
          {toast}
        </div>
      )}

      {dueRoutines.map((routine) => {
        const isBusy = busyId === routine.id;
        return (
          <div
            key={routine.id}
            role="alertdialog"
            aria-label={`Confirmação de rotina: ${routine.titulo}`}
            data-testid="routine-confirmation-banner"
            className="rounded-2xl border border-amber-400/50 bg-gradient-to-r from-[#0A1833] via-[#0E2042] to-[#0A1833] p-4 text-left text-white shadow-2xl shadow-navy-950/80 backdrop-blur-md"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
                <AlarmClock className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  Hora da rotina • {routine.horario}
                </p>
                <p className="mt-0.5 text-sm font-extrabold text-white">
                  {routine.titulo}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  Categoria: <strong className="text-cyan-200">{routine.categoria}</strong>.
                  Você conseguiu realizar agora?
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(routine, 'CONFIRMED')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Confirmar realização
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(routine, 'SNOOZED')}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-950/50 px-2.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-900/60 disabled:opacity-50"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Adiar / Lembrar depois
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(routine, 'SKIPPED')}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#1E3A6E] bg-[#0B1936] px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:text-white disabled:opacity-50"
                  >
                    <FastForward className="h-3.5 w-3.5" />
                    Pular
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
