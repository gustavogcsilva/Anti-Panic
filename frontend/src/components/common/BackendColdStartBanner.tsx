import { Loader2, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { subscribeColdStart } from '../../services/api';

const CALM_WAKEUP_MESSAGES = [
  {
    title: 'Preparando sua rede neural...',
    body: 'O servidor está despertando na hospedagem gratuita. Fique tranquilo: suas músicas salvas, respiração guiada e o chat continuam disponíveis!',
  },
  {
    title: 'Conectando seus registros com calma...',
    body: 'Estamos sincronizando sua linha do tempo e rotinas com segurança. Você pode continuar navegando sem travamentos.',
  },
  {
    title: 'Quase pronto por aqui...',
    body: 'A primeira resposta após inatividade pode levar alguns segundos. Enquanto isso, aproveite para respirar devagar.',
  },
] as const;

interface BackendColdStartBannerProps {
  /** Permite forçar exibição em testes unitários */
  forcedActive?: boolean;
}

export function BackendColdStartBanner({ forcedActive = false }: BackendColdStartBannerProps) {
  const [isColdStarting, setIsColdStarting] = useState(forcedActive);
  const [isDismissed, setIsDismissed] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    if (forcedActive) {
      setIsColdStarting(true);
      setIsDismissed(false);
    }
  }, [forcedActive]);

  useEffect(() => {
    const unsubscribe = subscribeColdStart((active) => {
      setIsColdStarting(active);
      if (active) {
        setIsDismissed(false);
        setMessageIndex(0);
      }
    });
    return unsubscribe;
  }, []);

  const isVisible = (forcedActive || isColdStarting) && !isDismissed;

  useEffect(() => {
    if (!isVisible) return;
    const timer = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % CALM_WAKEUP_MESSAGES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isVisible]);

  if (!isVisible) {
    return null;
  }

  const current = CALM_WAKEUP_MESSAGES[messageIndex];

  return (
    <aside
      aria-live="polite"
      data-testid="backend-cold-start-banner"
      className="fixed bottom-4 left-1/2 z-[75] w-[94%] max-w-lg -translate-x-1/2 animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="flex items-start gap-3 rounded-3xl border border-sky-200 bg-white/95 p-4 shadow-xl shadow-sky-950/15 backdrop-blur dark:border-sky-800/70 dark:bg-[#0B1730]/95">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>

        <div className="flex-1 pr-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <span>{current.title}</span>
            <Sparkles className="h-3.5 w-3.5 text-teal-500" />
          </div>

          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {current.body}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          title="Fechar aviso"
          aria-label="Dispensar aviso de inicialização do servidor"
          className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}
