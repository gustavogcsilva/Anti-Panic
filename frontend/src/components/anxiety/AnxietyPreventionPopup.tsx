import {
  CheckCircle2,
  Droplets,
  HeartHandshake,
  MessageCircleHeart,
  ShieldAlert,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import type { AnxietyIndexAssessment } from '../../utils/anxietyIndex';

const SESSION_DISMISS_KEY = 'respira_anxiety_popup_dismissed_at';
const DISMISS_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutos

const BREATH_PHASES = [
  { label: 'Inspire devagar pelo nariz', seconds: 4, tone: 'text-sky-200' },
  { label: 'Segure o ar com suavidade', seconds: 7, tone: 'text-cyan-200' },
  { label: 'Solte bem devagar pela boca', seconds: 8, tone: 'text-emerald-200' },
] as const;

interface AnxietyPreventionPopupProps {
  /** Permite controlar diretamente em testes ou acionamento manual */
  forcedAssessment?: AnxietyIndexAssessment | null;
  onDismiss?: () => void;
}

export function AnxietyPreventionPopup({
  forcedAssessment = null,
  onDismiss,
}: AnxietyPreventionPopupProps) {
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState<AnxietyIndexAssessment | null>(
    forcedAssessment
  );
  const [isBreathingActive, setIsBreathingActive] = useState(false);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [isSavingInsight, setIsSavingInsight] = useState(false);
  const [savedInsightMessage, setSavedInsightMessage] = useState<string | null>(null);

  useEffect(() => {
    if (forcedAssessment) {
      setAssessment(forcedAssessment);
    }
  }, [forcedAssessment]);

  // Escuta evento global `respira:anxiety-alert` disparado por chat ou Rede Neural
  useEffect(() => {
    const onAlert = (event: Event) => {
      const custom = event as CustomEvent<AnxietyIndexAssessment>;
      const detail = custom.detail;
      if (!detail || !detail.shouldTriggerPopup) return;

      try {
        const lastDismiss = Number(window.sessionStorage.getItem(SESSION_DISMISS_KEY) || '0');
        if (lastDismiss && Date.now() - lastDismiss < DISMISS_COOLDOWN_MS) {
          return;
        }
      } catch {
        // Ignora sessionStorage indisponível
      }

      setAssessment(detail);
      setSavedInsightMessage(null);
    };

    window.addEventListener('respira:anxiety-alert', onAlert);
    return () => window.removeEventListener('respira:anxiety-alert', onAlert);
  }, []);

  // Ciclo visual suave de respiração 4-7-8 quando o usuário ativa dentro do popup
  useEffect(() => {
    if (!isBreathingActive) return;
    const currentPhase = BREATH_PHASES[phaseIndex];
    const timer = window.setTimeout(() => {
      setPhaseIndex((prev) => (prev + 1) % BREATH_PHASES.length);
    }, currentPhase.seconds * 1000);
    return () => window.clearTimeout(timer);
  }, [isBreathingActive, phaseIndex]);

  const handleClose = () => {
    setAssessment(null);
    setIsBreathingActive(false);
    try {
      window.sessionStorage.setItem(SESSION_DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignora
    }
    onDismiss?.();
  };

  const handleSavePreventiveInsight = async () => {
    if (!assessment || isSavingInsight) return;
    setIsSavingInsight(true);
    try {
      await api.submitLocationCheckin({
        locationName: 'Pausa Preventiva de Ansiedade',
        locationCategory: 'bem-estar',
        triggerType: 'MANUAL',
        text: `Alerta preventivo (índice ${assessment.score}/100): ${assessment.preventiveInsight}`,
      });
      setSavedInsightMessage('Insight preventivo salvo na sua Rede Neural 3D!');
      window.dispatchEvent(new Event('respira:neural-updated'));
    } catch {
      setSavedInsightMessage('Pausa registrada localmente. Respire no seu tempo.');
    } finally {
      setIsSavingInsight(false);
    }
  };

  if (!assessment) return null;

  const activeBreath = BREATH_PHASES[phaseIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Acolhimento preventivo para índice alto de ansiedade"
      data-testid="anxiety-prevention-popup"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060D1F]/75 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-amber-400/45 bg-gradient-to-b from-[#0A1833] via-[#0D2144] to-[#091830] p-5 text-white shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                Índice de ansiedade alto • {assessment.score}/100
              </span>
              <h2 className="mt-1 text-lg font-extrabold text-white">
                Vamos desacelerar juntos antes que vire crise
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar aviso preventivo"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {assessment.signals.length > 0 && (
          <ul className="mt-3 space-y-1 rounded-2xl border border-amber-400/25 bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-100">
            {assessment.signals.map((sig) => (
              <li key={sig} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />
                <span>{sig}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Ação 1: Respiração Guiada Inline */}
        <div className="mt-4 rounded-2xl border border-cyan-400/35 bg-[#08223C] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-cyan-200">
              <Wind className="h-4 w-4 text-teal-300" />
              <span>Respiração Guiada Rápida (4-7-8)</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPhaseIndex(0);
                setIsBreathingActive((prev) => !prev);
              }}
              className="rounded-xl bg-cyan-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-cyan-400"
            >
              {isBreathingActive ? 'Pausar guia' : 'Iniciar agora'}
            </button>
          </div>

          {isBreathingActive ? (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-teal-400/30 bg-[#06182C] p-3">
              <div className="respira-logo-breathe flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-sky-500 to-teal-400 text-sm font-extrabold text-slate-950">
                {activeBreath.seconds}s
              </div>
              <div>
                <p className={`text-sm font-bold ${activeBreath.tone}`}>{activeBreath.label}</p>
                <p className="text-[11px] text-slate-300">
                  Acompanhe o ritmo sem pressa — 3 ciclos já acalmam o sistema nervoso.
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-slate-300">
              Inspire por 4s, segure por 7s e solte devagar por 8s para baixar os batimentos.
            </p>
          )}
        </div>

        {/* Ação 2: Micro-pausa */}
        <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-3 text-xs text-slate-200">
          <Droplets className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
          <p>
            <strong>Micro-pausa de 60s:</strong> beba um copo de água, solte os ombros, olhe para
            longe da tela e mude brevemente de ambiente.
          </p>
        </div>

        {/* Insight preventivo */}
        <div className="mt-3 rounded-2xl border border-teal-400/25 bg-teal-950/30 px-3.5 py-2.5 text-xs text-teal-100">
          <span className="inline-flex items-center gap-1 font-bold text-teal-300">
            <Sparkles className="h-3.5 w-3.5" />
            Insight preventivo:
          </span>{' '}
          {assessment.preventiveInsight}
        </div>

        {savedInsightMessage && (
          <p
            role="status"
            className="mt-3 flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{savedInsightMessage}</span>
          </p>
        )}

        {/* Botões de ação */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              handleClose();
              navigate('/chat');
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-teal-400 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:brightness-105"
          >
            <MessageCircleHeart className="h-4 w-4" />
            <span>Conversar com a Bia</span>
          </button>

          <button
            type="button"
            disabled={isSavingInsight}
            onClick={() => void handleSavePreventiveInsight()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-950/50 px-3.5 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-900/60 disabled:opacity-50"
          >
            <HeartHandshake className="h-4 w-4" />
            <span>{isSavingInsight ? 'Salvando...' : 'Salvar insight preventivo'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
