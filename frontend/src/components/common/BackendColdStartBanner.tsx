import { AlertTriangle, Loader2, RefreshCw, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { API_BASE_URL, subscribeColdStart } from '../../services/api';

const COLD_START_TIMEOUT_MS = 50000;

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
  const [hasTimedOut, setHasTimedOut] = useState(false);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    if (forcedActive) {
      setIsColdStarting(true);
      setIsDismissed(false);
      setHasTimedOut(false);
    }
  }, [forcedActive]);

  useEffect(() => {
    const unsubscribe = subscribeColdStart((active) => {
      setIsColdStarting(active);
      if (active) {
        setIsDismissed(false);
        setHasTimedOut(false);
        setMessageIndex(0);
      } else {
        setHasTimedOut(false);
      }
    });
    return unsubscribe;
  }, []);

  const isVisible = (forcedActive || isColdStarting) && !isDismissed;

  useEffect(() => {
    if (!isVisible) return;
    const msgTimer = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % CALM_WAKEUP_MESSAGES.length);
    }, 4500);
    const timeoutTimer = window.setTimeout(() => {
      setHasTimedOut(true);
    }, COLD_START_TIMEOUT_MS);
    return () => {
      window.clearInterval(msgTimer);
      window.clearTimeout(timeoutTimer);
    };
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
      <div
        className={`flex items-start gap-3 rounded-3xl border p-4 shadow-xl backdrop-blur ${
          hasTimedOut
            ? 'border-amber-300 bg-amber-50/95 shadow-amber-950/15 dark:border-amber-700/70 dark:bg-[#1E1608]/95'
            : 'border-sky-200 bg-white/95 shadow-sky-950/15 dark:border-sky-800/70 dark:bg-[#0B1730]/95'
        }`}
      >
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${
            hasTimedOut
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
              : 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
          }`}
        >
          {hasTimedOut ? (
            <AlertTriangle className="h-5 w-5" />
          ) : (
            <Loader2 className="h-5 w-5 animate-spin" />
          )}
        </div>

        <div className="flex-1 pr-1">
          {hasTimedOut ? (
            <>
              <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Conexão demorou além do esperado (timeout / rede)
              </div>
              <p className="mt-1 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                Não houve resposta de <span className="font-semibold">{API_BASE_URL}</span> após 50s. Verifique sua conexão ou tente novamente.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-500"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Tentar novamente
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <span>{current.title}</span>
                <Sparkles className="h-3.5 w-3.5 text-teal-500" />
              </div>

              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {current.body}
              </p>
            </>
          )}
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
