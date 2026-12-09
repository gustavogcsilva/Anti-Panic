import { CheckCircle2, MapPin, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

interface DemoNode {
  id: string;
  x: number;
  y: number;
  label: string;
  time: string;
  tone: 'cyan' | 'teal';
  appearAtStep: number;
}

const DEMO_NODES: DemoNode[] = [
  {
    id: 'n1',
    x: 58,
    y: 118,
    label: 'Casa',
    time: '08:05',
    tone: 'cyan',
    appearAtStep: 0,
  },
  {
    id: 'n2',
    x: 168,
    y: 58,
    label: 'Trabalho',
    time: '17:30',
    tone: 'cyan',
    appearAtStep: 0,
  },
  {
    id: 'n3',
    x: 286,
    y: 114,
    label: 'Respiração 4-7-8',
    time: '18:10',
    tone: 'teal',
    appearAtStep: 2,
  },
  {
    id: 'n4',
    x: 386,
    y: 56,
    label: 'Insight gerado',
    time: '18:12',
    tone: 'teal',
    appearAtStep: 3,
  },
];

const DEMO_STEPS = [
  {
    badge: 'Local detectado • Trabalho • 17:30',
    caption: 'Saída detectada automaticamente',
  },
  {
    badge: 'Check-in rápido • 17:32',
    caption: 'Você responde em poucas palavras',
  },
  {
    badge: 'Respiração 4-7-8 • 18:10',
    caption: 'Agente acolhe e cria novo nó',
  },
  {
    badge: 'Insight gerado • 18:12',
    caption: 'Rede Neural conectada em tempo real',
  },
] as const;

const USER_TYPED_REPLY = 'Dia corrido no trabalho, mente acelerada.';

/**
 * Demonstração visual animada estilo GIF em loop contínuo (60fps, leve, SVG + CSS):
 * - Em cima: Rede Neural viva em movimento com nós pulsando em azul-ciano e turquesa;
 * - Em baixo: Conversa ao vivo com o Agente (efeito typewriter realista) acendendo novos nós.
 * Respeita automaticamente `prefers-reduced-motion`.
 */
export function LiveProductDemo() {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [step, setStep] = useState(3);
  const [typedChars, setTypedChars] = useState(USER_TYPED_REPLY.length);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) {
        setStep(3);
        setTypedChars(USER_TYPED_REPLY.length);
      }
    };
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);

  // Loop contínuo estilo GIF quando reducedMotion está desativado
  useEffect(() => {
    if (reducedMotion) return;
    setStep(0);
    const interval = window.setInterval(() => {
      setStep((prev) => (prev + 1) % DEMO_STEPS.length);
    }, 2900);
    return () => window.clearInterval(interval);
  }, [reducedMotion]);

  // Efeito typewriter suave no passo 1
  useEffect(() => {
    if (reducedMotion) {
      setTypedChars(USER_TYPED_REPLY.length);
      return;
    }
    if (step === 0) {
      setTypedChars(0);
      return;
    }
    if (step >= 2) {
      setTypedChars(USER_TYPED_REPLY.length);
      return;
    }
    setTypedChars(0);
    let current = 0;
    const timer = window.setInterval(() => {
      current += 2;
      if (current >= USER_TYPED_REPLY.length) {
        setTypedChars(USER_TYPED_REPLY.length);
        window.clearInterval(timer);
      } else {
        setTypedChars(current);
      }
    }, 45);
    return () => window.clearInterval(timer);
  }, [step, reducedMotion]);

  const activeMeta = DEMO_STEPS[step];

  return (
    <div
      data-testid="live-product-demo"
      aria-label="Demonstração animada da Rede Neural e conversa ao vivo do Respira"
      className="relative overflow-hidden rounded-[28px] border border-[#38BDF8]/30 bg-gradient-to-br from-[#0B1733] via-[#0F234B] to-[#0C2D59] p-4 text-white shadow-2xl shadow-[#0EA5E9]/20 sm:p-5"
    >
      {/* Brilhos ambientes suaves */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-[#38BDF8]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-[#2DD4BF]/20 blur-3xl"
      />

      {/* Barra de status ao vivo */}
      <div className="relative flex items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2 w-2 rounded-full bg-[#2DD4BF] shadow-[0_0_10px_#2dd4bf]" />
          <span className="text-[11px] font-bold tracking-wide text-[#E0F2FE]">
            {activeMeta.badge}
          </span>
        </div>
        <span className="rounded-full border border-[#38BDF8]/30 bg-[#0EA5E9]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#7DD3FC]">
          Ao vivo
        </span>
      </div>

      {/* 1. REDE NEURAL EM MOVIMENTO */}
      <div className="relative mt-3 rounded-2xl border border-white/10 bg-[#071229]/75 p-3">
        <svg
          viewBox="0 0 440 154"
          className="h-auto w-full"
          role="img"
          aria-label="Rede neural animada conectando Casa, Trabalho, Respiração 4-7-8 e Insight gerado"
        >
          <defs>
            <linearGradient id="demo-line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="55%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#2DD4BF" />
            </linearGradient>
            <radialGradient id="demo-glow-cyan" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="demo-glow-teal" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Sinapses de fundo */}
          <g stroke="#38BDF8" strokeOpacity="0.16" strokeWidth="1.2" strokeDasharray="3 4">
            <line x1="58" y1="118" x2="286" y2="114" />
            <line x1="168" y1="58" x2="386" y2="56" />
          </g>

          {/* Conexão 1 -> 2 (sempre ativa) */}
          <path
            d="M 58 118 C 102 108, 126 66, 168 58"
            fill="none"
            stroke="url(#demo-line-grad)"
            strokeWidth="2.8"
            strokeLinecap="round"
            className="transition-opacity duration-500"
            style={{ opacity: 0.95 }}
          />

          {/* Conexão 2 -> 3 (acende no passo 2) */}
          <path
            d="M 168 58 C 216 56, 240 112, 286 114"
            fill="none"
            stroke="url(#demo-line-grad)"
            strokeWidth="2.8"
            strokeLinecap="round"
            className="transition-opacity duration-500"
            style={{ opacity: step >= 2 ? 0.98 : 0.16 }}
          />

          {/* Conexão 3 -> 4 (acende no passo 3) */}
          <path
            d="M 286 114 C 330 112, 348 64, 386 56"
            fill="none"
            stroke="#2DD4BF"
            strokeWidth="3"
            strokeLinecap="round"
            className="transition-opacity duration-500"
            style={{ opacity: step >= 3 ? 1 : 0.14 }}
          />

          {/* Nós luminosos */}
          {DEMO_NODES.map((node) => {
            const isActive = step >= node.appearAtStep;
            const isCurrent =
              (step === 0 && node.id === 'n2') ||
              (step === 1 && node.id === 'n2') ||
              (step === 2 && node.id === 'n3') ||
              (step === 3 && node.id === 'n4');
            const fill = node.tone === 'teal' ? '#2DD4BF' : '#38BDF8';
            const glow = node.tone === 'teal' ? 'url(#demo-glow-teal)' : 'url(#demo-glow-cyan)';

            return (
              <g
                key={node.id}
                className="transition-opacity duration-500"
                style={{ opacity: isActive ? 1 : 0.28 }}
              >
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isCurrent ? 25 : 18}
                  fill={glow}
                  className={isCurrent ? 'respira-node-pulse' : ''}
                />
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isCurrent ? 8.5 : 6.8}
                  fill={fill}
                  stroke="#FFFFFF"
                  strokeWidth={isCurrent ? '2.2' : '1.5'}
                />
                <text
                  x={node.x}
                  y={node.y > 90 ? node.y + 24 : node.y - 16}
                  textAnchor="middle"
                  fontFamily="system-ui, sans-serif"
                  fontSize="10"
                  fontWeight="700"
                  fill={isActive ? '#F0F9FF' : '#94A3B8'}
                >
                  {node.label}
                </text>
                <text
                  x={node.x}
                  y={node.y > 90 ? node.y + 35 : node.y - 5}
                  textAnchor="middle"
                  fontFamily="system-ui, sans-serif"
                  fontSize="8.8"
                  fontWeight="600"
                  fill={node.tone === 'teal' ? '#5EEAD4' : '#7DD3FC'}
                >
                  {node.time}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* 2. CONVERSA AO VIVO COM O AGENTE */}
      <div className="relative mt-3 space-y-2 rounded-2xl border border-white/10 bg-[#081632]/85 p-3.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#7DD3FC]">
          <MapPin className="h-3 w-3 text-[#2DD4BF]" />
          <span>Agente Respira • Contexto Trabalho (17:30)</span>
        </div>

        {/* Mensagem do Agente */}
        <div className="max-w-[92%] rounded-2xl rounded-tl-md border border-[#38BDF8]/25 bg-[#0F2752] px-3 py-2 text-xs leading-relaxed text-[#E0F2FE]">
          Notei que você saiu do Trabalho agora. Como está sua energia?
        </div>

        {/* Resposta do Usuário (typewriter ao vivo) */}
        <div
          className={`ml-auto max-w-[88%] rounded-2xl rounded-tr-md bg-gradient-to-r from-[#0EA5E9] to-[#14B8A6] px-3 py-2 text-xs font-medium text-white shadow-sm transition-all duration-300 ${
            step >= 1 ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'
          }`}
        >
          {USER_TYPED_REPLY.slice(0, typedChars) || '...'}
          {step === 1 && typedChars < USER_TYPED_REPLY.length && (
            <span className="ml-0.5 inline-block h-3 w-0.5 animate-pulse bg-white align-middle" />
          )}
        </div>

        {/* Resposta + Insight Minimalista do Agente */}
        <div
          className={`rounded-2xl rounded-tl-md border border-[#2DD4BF]/35 bg-[#0B2C47] px-3 py-2 text-xs leading-relaxed text-[#ECFEFF] transition-all duration-500 ${
            step >= 2 ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'
          }`}
        >
          <p>
            Vamos desacelerar com 2 min de <strong>Respiração 4-7-8</strong>.
          </p>
          <div
            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#2DD4BF]/40 bg-[#14B8A6]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#99F6E4] transition-opacity duration-500 ${
              step >= 3 ? 'opacity-100' : 'opacity-60'
            }`}
          >
            {step >= 3 ? (
              <CheckCircle2 className="h-3 w-3 text-[#2DD4BF]" />
            ) : (
              <Sparkles className="h-3 w-3 text-[#7DD3FC]" />
            )}
            <span>
              {step >= 3
                ? 'Novo nó aceso • Insight: pausas pós-trabalho reduzem tensão'
                : 'Acendendo nó na Rede Neural 3D...'}
            </span>
          </div>
        </div>
      </div>

      {/* Indicadores interativos sutis do ciclo */}
      <div className="relative mt-3 flex items-center justify-between gap-2 px-1">
        <span className="text-[11px] font-medium text-[#BAE6FD]">{activeMeta.caption}</span>
        <div className="flex items-center gap-1.5" role="group" aria-label="Etapas da demonstração">
          {DEMO_STEPS.map((s, idx) => (
            <button
              key={s.badge}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Ver etapa ${idx + 1}: ${s.caption}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === step
                  ? 'w-6 bg-gradient-to-r from-[#38BDF8] to-[#2DD4BF]'
                  : 'w-2 bg-white/25 hover:bg-white/45'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
