import { BellOff, Check, Clock, MessageCircleHeart, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  evaluatePendingBiaFollowUp,
  getBiaFollowUpPreference,
  markBiaFollowUpHandled,
  setBiaFollowUpPreference,
  type BiaFollowUpPreference,
  type PendingBiaFollowUp,
} from '../../utils/biaFollowUp';

interface BiaFollowUpOverlayProps {
  /** Permite injetar diretamente em testes unitários */
  forcedFollowUp?: PendingBiaFollowUp | null;
  forcedUserId?: string;
}

export function BiaFollowUpOverlay({
  forcedFollowUp = null,
  forcedUserId,
}: BiaFollowUpOverlayProps) {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const userId = forcedUserId ?? user?.id ?? '';
  const friendName = user?.preferences?.nomeAmigo?.trim() || 'Bia';

  const [followUp, setFollowUp] = useState<PendingBiaFollowUp | null>(forcedFollowUp);
  const [pref, setPref] = useState<BiaFollowUpPreference>(() =>
    userId ? getBiaFollowUpPreference(userId) : '2h'
  );

  useEffect(() => {
    if (forcedFollowUp) {
      setFollowUp(forcedFollowUp);
    }
  }, [forcedFollowUp]);

  useEffect(() => {
    if (forcedFollowUp || !isAuthenticated || !userId) return;

    const check = () => {
      setPref(getBiaFollowUpPreference(userId));
      const pending = evaluatePendingBiaFollowUp(userId, Date.now(), friendName);
      setFollowUp(pending);
    };

    check();
    const interval = window.setInterval(check, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [forcedFollowUp, isAuthenticated, userId, friendName]);

  const handleChangePref = (next: BiaFollowUpPreference) => {
    setPref(next);
    if (userId) {
      setBiaFollowUpPreference(userId, next);
    }
    if (next === 'paused') {
      setFollowUp(null);
    }
  };

  const handleDismiss = () => {
    if (userId) markBiaFollowUpHandled(userId);
    setFollowUp(null);
  };

  const handleReplyNow = () => {
    if (userId) markBiaFollowUpHandled(userId);
    setFollowUp(null);
    navigate('/chat');
  };

  if (!followUp) return null;

  return (
    <aside
      role="dialog"
      aria-label={`Retorno acolhedor da ${friendName}`}
      data-testid="bia-followup-card"
      className="fixed bottom-4 right-4 z-[65] w-[92vw] max-w-md rounded-3xl border border-cyan-400/45 bg-gradient-to-b from-[#0A1833] to-[#0D2144] p-4 text-white shadow-2xl shadow-cyan-950/50 backdrop-blur-md sm:p-5"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300">
            <MessageCircleHeart className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
              Acompanhamento Acolhedor • {friendName}
            </span>
            <p className="text-xs text-slate-300">
              Retorno gentil após {followUp.intervalLabel}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Fechar retorno da Bia"
          className="rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-100 sm:text-sm">
        {followUp.message}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleReplyNow}
          data-testid="bia-followup-reply-btn"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:brightness-105"
        >
          <MessageCircleHeart className="h-3.5 w-3.5" />
          <span>Responder para a {friendName}</span>
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          data-testid="bia-followup-ok-btn"
          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
        >
          <Check className="h-3.5 w-3.5" />
          <span>Estou bem agora</span>
        </button>
      </div>

      {/* Controle de frequência: 2h, 3h ou Pausar lembretes */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
          <Clock className="h-3 w-3" />
          Frequência do retorno:
        </span>
        <div className="flex items-center gap-1" role="group" aria-label="Frequência de retorno da Bia">
          {(['2h', '3h', 'paused'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              data-testid={`bia-pref-${opt}`}
              onClick={() => handleChangePref(opt)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                pref === opt
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/15'
              }`}
            >
              {opt === 'paused' && <BellOff className="h-2.5 w-2.5" />}
              <span>{opt === 'paused' ? 'Pausar' : opt}</span>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
