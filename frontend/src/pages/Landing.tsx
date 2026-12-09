import {
  ArrowRight,
  Brain,
  CalendarCheck2,
  CheckCheck,
  Compass,
  HeartHandshake,
  MapPin,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
  Wind,
} from 'lucide-react';
import { Link } from 'react-router-dom';

function RespiraLogoMark() {
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="respira-blue-grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="12" fill="url(#respira-blue-grad)" />
      <path
        d="M8 20.5C11.2 15.5 14.8 15.5 18 20.5C21.2 25.5 24.8 25.5 28 20.5"
        stroke="#E0F2FE"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M11 14.5C13.4 11.2 16 11.2 18 14.5C20 17.8 22.6 17.8 25 14.5"
        stroke="#7DD3FC"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="18" cy="9.5" r="2" fill="#FFFFFF" />
    </svg>
  );
}

function NeuralNetworkPreviewIllustration() {
  return (
    <div
      aria-label="Prévia visual da Rede Neural 3D e Linha do Tempo do Respira"
      className="relative overflow-hidden rounded-3xl border border-sky-200/80 bg-gradient-to-br from-[#071A38] via-[#0B254B] to-[#0E3161] p-5 text-white shadow-2xl shadow-sky-900/20 sm:p-6"
    >
      {/* Brilho suave azul */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-sky-400/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -left-10 h-44 w-44 rounded-full bg-blue-500/20 blur-3xl"
      />

      {/* Cabeçalho do preview */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/20 pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
          <span className="text-xs font-bold tracking-wide text-sky-100">
            Rede Neural 3D • Linha do Tempo Ativa
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
          <CheckCheck className="h-3 w-3" />
          Linha do tempo confirmada
        </span>
      </div>

      {/* Ilustração SVG personalizada da Rede Neural 3D */}
      <div className="relative mt-4">
        <svg
          viewBox="0 0 460 220"
          className="h-auto w-full"
          role="img"
          aria-label="Ilustração da Rede Neural 3D conectando casa, trabalho, pausa e respiração guiada"
        >
          <defs>
            <linearGradient id="spline-blue" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="50%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
            <radialGradient id="node-glow-sky" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="node-glow-mint" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#6EE7B7" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#059669" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Grade sutil de profundidade */}
          <g stroke="#38BDF8" strokeOpacity="0.12" strokeWidth="1">
            <line x1="20" y1="185" x2="440" y2="185" />
            <line x1="40" y1="145" x2="420" y2="145" />
            <line x1="65" y1="105" x2="395" y2="105" />
            <line x1="90" y1="65" x2="370" y2="65" />
          </g>

          {/* Sinapses secundárias */}
          <g stroke="#7DD3FC" strokeOpacity="0.28" strokeWidth="1.4" strokeDasharray="4 4">
            <line x1="72" y1="138" x2="178" y2="68" />
            <line x1="178" y1="68" x2="305" y2="132" />
            <line x1="196" y1="146" x2="305" y2="62" />
            <line x1="305" y1="62" x2="394" y2="108" />
          </g>

          {/* Trilha cronológica principal */}
          <path
            d="M 72 138 C 122 108, 144 152, 196 146 C 248 140, 260 66, 305 62 C 348 58, 360 112, 394 108"
            fill="none"
            stroke="url(#spline-blue)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          {/* Halos e Nós */}
          <circle cx="72" cy="138" r="24" fill="url(#node-glow-sky)" />
          <circle cx="72" cy="138" r="9" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2" />

          <circle cx="178" cy="68" r="18" fill="url(#node-glow-sky)" />
          <circle cx="178" cy="68" r="7" fill="#60A5FA" stroke="#DBEAFE" strokeWidth="2" />

          <circle cx="196" cy="146" r="22" fill="url(#node-glow-sky)" />
          <circle cx="196" cy="146" r="8.5" fill="#0EA5E9" stroke="#E0F2FE" strokeWidth="2" />

          <circle cx="305" cy="62" r="26" fill="url(#node-glow-mint)" />
          <circle cx="305" cy="62" r="10" fill="#34D399" stroke="#ECFDF5" strokeWidth="2.2" />

          <circle cx="394" cy="108" r="24" fill="url(#node-glow-sky)" />
          <circle cx="394" cy="108" r="9.5" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2.2" />

          {/* Rótulos dos nós */}
          <g fontFamily="system-ui, sans-serif" fontSize="10.5" fontWeight="600">
            <text x="44" y="170" fill="#BAE6FD">08:05 • Casa</text>
            <text x="150" y="178" fill="#BAE6FD">09:15 • Trabalho</text>
            <text x="255" y="34" fill="#A7F3D0">14:30 • Respiração 4-7-8</text>
            <text x="342" y="140" fill="#E0F2FE">18:40 • Retorno</text>
          </g>
        </svg>

        {/* Tooltip flutuante estilizado */}
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-2xl border border-sky-400/30 bg-[#071630]/90 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
              09/12/2026 • 14:30
            </p>
            <p className="mt-1 text-xs font-bold text-white">Pausa Guiada no Trabalho</p>
            <p className="mt-0.5 text-[11px] text-sky-100/80">
              Insight: pausas curtas reduzem picos de tensão no fim da tarde.
            </p>
          </div>
          <div className="rounded-2xl border border-sky-400/25 bg-[#081C3E]/90 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Percurso Sincronizado
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-white">
              <MapPin className="h-3.5 w-3.5 text-sky-300" />
              Casa → Trabalho → Parque
            </p>
            <p className="mt-0.5 text-[11px] text-sky-100/80">
              Pronto para abrir a rota completa no mapa nativo do celular.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    icon: Compass,
    title: 'Geolocalização Inteligente & Contexto',
    description:
      'O Respira reconhece seus locais cadastrados e deslocamentos enquanto o app está ativo, abrindo um check-in leve para registrar como você se sentiu em cada lugar.',
    highlight: 'Popup contextual na saída e chegada de locais',
  },
  {
    step: '02',
    icon: Brain,
    title: 'Rede Neural 3D & Linha do Tempo',
    description:
      'Cada reflexão, rotina confirmada e conversa com o assistente vira um nó conectado em ordem cronológica com data, hora, descrição minimalista e insights práticos.',
    highlight: 'Visualização 3D interativa + revisão e confirmação',
  },
  {
    step: '03',
    icon: Wind,
    title: 'Rotinas, Respiração Guiada & Apoio Imediato',
    description:
      'Receba confirmações no horário das suas rotinas, pratique respiração guiada com áudio relaxante e tenha sua rede de apoio sempre a um toque.',
    highlight: 'Prevenção contínua e acolhimento sem atrito',
  },
];

export function Landing() {
  return (
    <div
      data-testid="respira-landing-page"
      className="min-h-screen bg-gradient-to-b from-[#EDF6FF] via-[#F8FBFF] to-[#E6F2FF] text-slate-900"
    >
      {/* Barra de Navegação */}
      <header className="sticky top-0 z-30 border-b border-sky-100/90 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <RespiraLogoMark />
            <div>
              <span className="block text-base font-extrabold tracking-tight text-[#0B254B]">
                Respira
              </span>
              <span className="block text-[11px] font-medium text-sky-700">
                Bem-estar emocional inteligente
              </span>
            </div>
          </Link>

          <nav
            aria-label="Navegação da página inicial"
            className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex"
          >
            <a href="#como-funciona" className="transition hover:text-sky-700">
              Como funciona
            </a>
            <a href="#recursos" className="transition hover:text-sky-700">
              Rede Neural 3D
            </a>
            <a href="#seguranca" className="transition hover:text-sky-700">
              Privacidade
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              data-testid="landing-nav-login"
              className="rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-bold text-[#0B254B] transition hover:border-sky-400 hover:bg-sky-50 sm:px-4 sm:text-sm"
            >
              Entrar
            </Link>
            <Link
              to="/register"
              data-testid="landing-nav-register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#1D4ED8] px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-sky-600/20 transition hover:brightness-110 sm:px-4 sm:text-sm"
            >
              <span>Criar conta</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:pb-24 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-sky-800 shadow-sm">
                <Sparkles className="h-3.5 w-3.5 text-sky-600" />
                <span>Autoconhecimento, prevenção de crises e calma diária</span>
              </div>

              <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-[#071A38] sm:text-5xl">
                Cuide da sua mente no ritmo dos seus{' '}
                <span className="bg-gradient-to-r from-[#0284C7] to-[#1D4ED8] bg-clip-text text-transparent">
                  lugares e rotinas
                </span>
                .
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                O <strong className="font-semibold text-[#0B254B]">Respira</strong> conecta sua
                linha do tempo emocional, seus locais do dia a dia e conversas acolhedoras com
                inteligência artificial em uma <strong>Rede Neural 3D</strong> clara e serena —
                para você reconhecer gatilhos antes que virem crises.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/register"
                  data-testid="landing-hero-register"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0284C7] to-[#1D4ED8] px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-sky-600/25 transition hover:translate-y-[-1px] hover:brightness-110"
                >
                  <span>Criar conta</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  data-testid="landing-hero-login"
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-sky-200 bg-white px-6 py-3.5 text-sm font-bold text-[#0B254B] shadow-sm transition hover:border-sky-400 hover:bg-sky-50"
                >
                  <span>Entrar</span>
                </Link>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-3 border-t border-sky-100 pt-6">
                <div>
                  <p className="text-lg font-extrabold text-[#0B254B]">3D</p>
                  <p className="text-xs text-slate-500">Rede Neural interativa</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-[#0B254B]">100% PWA</p>
                  <p className="text-xs text-slate-500">Celular e desktop</p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-[#0B254B]">Privado</p>
                  <p className="text-xs text-slate-500">Dados isolados por conta</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <NeuralNetworkPreviewIllustration />
            </div>
          </div>
        </section>

        {/* Como o Sistema Funciona */}
        <section
          id="como-funciona"
          className="border-y border-sky-100 bg-white/80 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600">
                Passo a passo visual
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#071A38] sm:text-3xl">
                Como o Respira acompanha sua jornada emocional
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Três pilares integrados para transformar rotinas, deslocamentos e reflexões em
                clareza prática no seu dia.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.step}
                    className="group relative flex flex-col justify-between rounded-3xl border border-sky-100 bg-gradient-to-b from-white to-[#F4F9FF] p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-700 transition group-hover:bg-sky-600 group-hover:text-white">
                          <Icon className="h-6 w-6" />
                        </div>
                        <span className="text-xs font-extrabold tracking-widest text-sky-400">
                          PASSO {item.step}
                        </span>
                      </div>

                      <h3 className="mt-5 text-lg font-bold text-[#071A38]">{item.title}</h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-5 rounded-xl border border-sky-100 bg-sky-50/80 px-3 py-2 text-xs font-semibold text-sky-800">
                      {item.highlight}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Preview dos Cards do Sistema */}
        <section id="recursos" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-widest text-sky-600">
                Recursos integrados
              </span>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#071A38] sm:text-3xl">
                Tudo o que você precisa em um espaço calmo
              </h2>
            </div>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-700 hover:text-sky-900"
            >
              <span>Começar gratuitamente</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {/* Card 1: Rotinas */}
            <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2.5 text-sky-700">
                <CalendarCheck2 className="h-5 w-5" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Rotinas com Confirmação
                </span>
              </div>
              <p className="mt-3 text-sm font-bold text-[#071A38]">
                Lembretes gentis na hora certa
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Crie suas próprias rotinas e confirme, adie ou pule com um toque — fortalecendo
                hábitos protetores diretamente na Rede Neural.
              </p>
              <div className="mt-4 rounded-2xl border border-sky-100 bg-[#F4F9FF] p-3">
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#0B254B]">
                  <span>Pausa de Respiração • 15:00</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    Confirmar
                  </span>
                </div>
              </div>
            </div>

            {/* Card 2: Assistente + Insights */}
            <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2.5 text-sky-700">
                <MessageCircleHeart className="h-5 w-5" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Assistente Acolhedor
                </span>
              </div>
              <p className="mt-3 text-sm font-bold text-[#071A38]">
                Conversas que geram clareza
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Converse por texto ou áudio com memória contínua. Cada conversa relevante cria um
                nó minimalista com insights práticos para seu equilíbrio.
              </p>
              <div className="mt-4 rounded-2xl border border-sky-100 bg-[#F4F9FF] p-3 text-[11px] text-slate-700">
                <span className="font-bold text-sky-800">Insight extraído:</span> respirar 4-7-8
                após reuniões reduziu sua tensão em minutos.
              </div>
            </div>

            {/* Card 3: Mapa & Rede de Apoio */}
            <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-2.5 text-sky-700">
                <HeartHandshake className="h-5 w-5" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Percurso &amp; Apoio Rápido
                </span>
              </div>
              <p className="mt-3 text-sm font-bold text-[#071A38]">
                Trajeto no mapa e contatos de confiança
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Abra seu percurso no Google Maps ou Apple Maps, importe trajetos JSON/KML e
                mantenha seus contatos de confiança sempre acessíveis.
              </p>
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-sky-100 bg-[#F4F9FF] p-3 text-[11px] font-semibold text-sky-900">
                <MapPin className="h-3.5 w-3.5 text-sky-600" />
                <span>Abrir rota completa no mapa do celular</span>
              </div>
            </div>
          </div>
        </section>

        {/* Banner Final / Segurança */}
        <section id="seguranca" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-[#071A38] via-[#0B2C5E] to-[#0284C7] p-8 text-white shadow-xl sm:p-10">
            <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-sky-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Seu espaço seguro e privado</span>
                </div>
                <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Pronto para respirar com mais clareza todos os dias?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-sky-100/90">
                  Crie sua conta em menos de 1 minuto ou entre para continuar sua Rede Neural 3D e
                  sua linha do tempo emocional.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/register"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-[#071A38] shadow-md transition hover:bg-sky-50"
                >
                  <span>Criar conta</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border border-sky-200/50 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
                >
                  <span>Entrar</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-sky-100 bg-white/70 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p className="font-semibold text-[#0B254B]">
            Respira — Acompanhamento Emocional &amp; Prevenção de Crises
          </p>
          <p>
            Em situações de emergência emocional no Brasil, ligue gratuitamente para o CVV (188).
          </p>
        </div>
      </footer>
    </div>
  );
}
