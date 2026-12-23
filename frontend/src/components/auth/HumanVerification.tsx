import { CheckCircle2, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { API_BASE_URL, ApiError, api } from '../../services/api';
import type { CaptchaChallenge } from '../../types';

function formatConnectionError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 408) {
      return 'Tempo limite esgotado aguardando o servidor (timeout). Toque em "Tentar novamente".';
    }
    if (err.status === 502 || err.status === 503 || err.status === 504) {
      return `Servidor temporariamente indisponível (HTTP ${err.status}). Pode estar iniciando na Render — toque em "Tentar novamente".`;
    }
    if (err.status >= 400) {
      return `Erro HTTP ${err.status}: ${err.message}`;
    }
    return `Falha de rede ou CORS ao conectar com o servidor (${API_BASE_URL}). Verifique sua internet e toque em "Tentar novamente".`;
  }
  return 'Falha inesperada ao conectar com o servidor. Toque em "Tentar novamente".';
}

interface HumanVerificationProps {
  /** Dispara sempre que o token assinado válido fica pronto ou volta a ficar inválido */
  onTokenChange: (captchaToken: string | null) => void;
  /** Incrementar este número força o recarregamento de um novo desafio após erro de envio */
  resetSignal?: number;
}

function parseMathQuestion(question: string): number | null {
  const match = question.match(/(\d+)\s*\+\s*(\d+)/);
  if (!match) return null;
  const a = Number(match[1]);
  const b = Number(match[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return a + b;
}

function createLocalFallbackQuestion(): { question: string; expectedAnswer: number } {
  const a = Math.floor(Math.random() * 8) + 2; // 2..9
  const b = Math.floor(Math.random() * 9) + 1; // 1..9
  return {
    question: `Quanto é ${a} + ${b}?`,
    expectedAnswer: a + b,
  };
}

export function HumanVerification({
  onTokenChange,
  resetSignal = 0,
}: HumanVerificationProps) {
  const [challenge, setChallenge] = useState<CaptchaChallenge | null>(null);
  const [localFallback, setLocalFallback] = useState<{
    question: string;
    expectedAnswer: number;
  }>(() => createLocalFallbackQuestion());
  const [answer, setAnswer] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const mountedAtRef = useRef<number>(Date.now());

  const loadChallenge = useCallback(
    async (focusInput = false) => {
      setIsLoading(true);
      setIsConfirming(false);
      setIsVerified(false);
      setAnswer('');
      setErrorMessage(null);
      mountedAtRef.current = Date.now();
      onTokenChange(null);

      try {
        const nextChallenge = await api.getCaptcha();
        setChallenge(nextChallenge);
      } catch {
        setChallenge(null);
        setLocalFallback(createLocalFallbackQuestion());
      } finally {
        setIsLoading(false);
        if (focusInput) {
          window.setTimeout(() => inputRef.current?.focus(), 30);
        }
      }
    },
    [onTokenChange]
  );

  useEffect(() => {
    void loadChallenge(false);
  }, [loadChallenge, resetSignal]);

  const activeQuestion =
    challenge && parseMathQuestion(challenge.question) !== null
      ? challenge.question
      : localFallback.question;

  const activeExpectedAnswer =
    challenge && parseMathQuestion(challenge.question) !== null
      ? parseMathQuestion(challenge.question)
      : localFallback.expectedAnswer;

  const handleConfirm = async () => {
    const normalized = String(answer).trim();
    if (!normalized) {
      setErrorMessage('Digite o resultado da soma para confirmar que você não é um robô.');
      inputRef.current?.focus();
      return;
    }

    const numericAnswer = Number(normalized);
    if (!Number.isInteger(numericAnswer)) {
      setErrorMessage('Informe apenas números inteiros (ex: 7).');
      inputRef.current?.focus();
      return;
    }

    if (activeExpectedAnswer !== null && numericAnswer !== activeExpectedAnswer) {
      setIsVerified(false);
      onTokenChange(null);
      setAnswer('');
      setErrorMessage('Resposta incorreta. Tente o novo desafio abaixo.');
      setLocalFallback(createLocalFallbackQuestion());
      try {
        const refreshed = await api.getCaptcha();
        setChallenge(refreshed);
      } catch {
        setChallenge(null);
      }
      window.setTimeout(() => inputRef.current?.focus(), 30);
      return;
    }

    setErrorMessage(null);
    setIsConfirming(true);

    try {
      let activeChallenge = challenge;

      // Caso o servidor estivesse acordando quando o componente montou, tenta sincronizar o token agora
      if (!activeChallenge) {
        try {
          const fresh = await api.getCaptcha();
          setChallenge(fresh);
          activeChallenge = fresh;
          const freshExpected = parseMathQuestion(fresh.question);
          if (freshExpected !== null && freshExpected !== numericAnswer) {
            setIsConfirming(false);
            setAnswer('');
            setErrorMessage('Conexão restaurada! Responda ao novo desafio acima para confirmar.');
            window.setTimeout(() => inputRef.current?.focus(), 30);
            return;
          }
        } catch (err) {
          setIsConfirming(false);
          setErrorMessage(formatConnectionError(err));
          return;
        }
      }

      const interactionMs = Math.max(150, Date.now() - mountedAtRef.current);
      const isCheckboxBackend =
        activeChallenge.mode === 'checkbox' ||
        parseMathQuestion(activeChallenge.question) === null;

      const signedToken = isCheckboxBackend
        ? `${activeChallenge.challengeToken}:human:${interactionMs}`
        : `${activeChallenge.challengeToken}:${normalized}`;

      setIsVerified(true);
      onTokenChange(signedToken);
    } finally {
      setIsConfirming(false);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleConfirm();
    }
  };

  return (
    <div
      className="relative z-10 rounded-2xl border border-[#1E3A6E] bg-[#0B1730] p-4 text-left shadow-sm"
      data-testid="human-verification-card"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-cyan-200">
            Verificação humana — Não sou um robô
          </span>
        </div>

        <button
          type="button"
          onClick={() => void loadChallenge(true)}
          title="Gerar novo desafio"
          aria-label="Gerar novo desafio"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-slate-300 transition hover:bg-[#132952] hover:text-cyan-300"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="mt-3">
        <label
          htmlFor="human-verification-answer"
          className="mb-2 block text-sm font-semibold text-slate-100"
        >
          {activeQuestion}
        </label>

        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <input
            ref={inputRef}
            id="human-verification-answer"
            type="number"
            inputMode="numeric"
            disabled={false}
            readOnly={false}
            autoComplete="off"
            value={answer}
            onChange={(e) => {
              setAnswer(e.target.value);
              if (errorMessage) setErrorMessage(null);
              if (isVerified) {
                setIsVerified(false);
                onTokenChange(null);
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="Digite o resultado"
            aria-label="Resposta da verificação humana"
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#2A4E8F] bg-[#060D1F] px-3.5 py-2.5 text-sm font-semibold text-slate-100 placeholder:text-slate-400 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/30"
          />

          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={isConfirming}
            className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              isVerified
                ? 'border border-emerald-400/50 bg-emerald-600/25 text-emerald-200'
                : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 disabled:opacity-60'
            }`}
          >
            {isConfirming ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Validando...
              </>
            ) : isVerified ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Verificado
              </>
            ) : (
              'Confirmar'
            )}
          </button>
        </div>
      </div>

      {isVerified && (
        <p
          role="status"
          className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Verificação concluída! Você já pode continuar.
        </p>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/30 bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-200"
        >
          <span className="flex-1">{errorMessage}</span>
          <button
            type="button"
            onClick={() => void loadChallenge(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/25 px-2.5 py-1 text-[11px] font-bold text-rose-100 transition hover:bg-rose-500/40"
          >
            <RefreshCw className="h-3 w-3" />
            Tentar novamente
          </button>
        </div>
      )}
    </div>
  );
}
