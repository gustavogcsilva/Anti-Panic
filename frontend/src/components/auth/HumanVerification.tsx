import { CheckCircle2, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../services/api';
import type { CaptchaChallenge } from '../../types';

interface HumanVerificationProps {
  /** Dispara sempre que o token assinado válido fica pronto ou volta a ficar inválido */
  onTokenChange: (captchaToken: string | null) => void;
  /** Incrementar este número força o recarregamento de um novo desafio após erro de envio */
  resetSignal?: number;
}

export function HumanVerification({
  onTokenChange,
  resetSignal = 0,
}: HumanVerificationProps) {
  const [challenge, setChallenge] = useState<CaptchaChallenge | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isChecking, setIsChecking] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const mountedAtRef = useRef<number>(Date.now());

  const loadChallenge = useCallback(async () => {
    setIsLoading(true);
    setIsChecking(false);
    setIsVerified(false);
    setErrorMessage(null);
    mountedAtRef.current = Date.now();
    onTokenChange(null);

    try {
      const nextChallenge = await api.getCaptcha();
      setChallenge(nextChallenge);
    } catch {
      setErrorMessage('Não foi possível carregar a verificação. Verifique sua conexão.');
    } finally {
      setIsLoading(false);
    }
  }, [onTokenChange]);

  useEffect(() => {
    void loadChallenge();
  }, [loadChallenge, resetSignal]);

  const handleToggleCheckbox = (checked: boolean) => {
    if (!checked) {
      setIsVerified(false);
      setIsChecking(false);
      onTokenChange(null);
      return;
    }

    // Honeypot anti-bot: se preenchido por script automatizado, bloqueia silenciosamente
    if (honeypot.trim().length > 0 || !challenge) {
      setIsVerified(false);
      onTokenChange(null);
      return;
    }

    setErrorMessage(null);
    setIsChecking(true);

    const interactionMs = Math.max(150, Date.now() - mountedAtRef.current);
    window.setTimeout(() => {
      setIsChecking(false);
      setIsVerified(true);
      onTokenChange(`${challenge.challengeToken}:human:${interactionMs}`);
    }, 180);
  };

  return (
    <div className="rounded-2xl border border-[#1E3A6E] bg-[#0B1730] p-4 shadow-sm">
      {/* Campo honeypot invisível para bloquear bots automatizados */}
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="sr-only"
      />

      <div className="flex items-center justify-between gap-3">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 select-none">
          <input
            type="checkbox"
            checked={isVerified || isChecking}
            disabled={isLoading || !challenge}
            onChange={(e) => handleToggleCheckbox(e.target.checked)}
            aria-label="Não sou um robô"
            className="h-5 w-5 rounded border-[#2A4E8F] bg-[#060D1F] accent-cyan-500 focus:ring-2 focus:ring-cyan-400"
          />
          <span className="text-sm font-semibold text-slate-100">
            Não sou um robô
          </span>
        </label>

        <div className="flex items-center gap-2 text-xs text-slate-300">
          {isChecking ? (
            <span className="inline-flex items-center gap-1 font-medium text-cyan-300">
              <Loader2 className="h-4 w-4 animate-spin" />
              Verificando...
            </span>
          ) : isVerified ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Verificado
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              Proteção Respira
            </span>
          )}

          <button
            type="button"
            onClick={() => void loadChallenge()}
            title="Renovar verificação"
            aria-label="Renovar verificação"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 transition hover:bg-[#132952] hover:text-cyan-300"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {errorMessage && (
        <p className="mt-2 text-xs font-medium text-rose-300">{errorMessage}</p>
      )}
    </div>
  );
}
