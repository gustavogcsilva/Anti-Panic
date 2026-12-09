import { ArrowRight, Brain, Compass, MessageCircleHeart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { RespiraLogo } from '../components/brand/RespiraLogo';
import { LiveProductDemo } from '../components/landing/LiveProductDemo';

const PILLARS = [
  {
    icon: Compass,
    accentBg: 'bg-[#E0F2FE] text-[#0284C7]',
    accentBorder: 'hover:border-[#38BDF8]/70',
    title: 'Contexto por Localização',
    description:
      'Reconhece seus lugares e deslocamentos para registrar, com leveza, como cada ambiente impacta seu equilíbrio.',
  },
  {
    icon: Brain,
    accentBg: 'bg-[#DBEAFE] text-[#1E3A8A]',
    accentBorder: 'hover:border-[#60A5FA]/70',
    title: 'Rede Neural & Linha do Tempo',
    description:
      'Conecta reflexões, horários e percursos em um mapa 3D vivo, com data, hora e confirmação da sua linha do tempo.',
  },
  {
    icon: MessageCircleHeart,
    accentBg: 'bg-[#CCFBF1] text-[#0F766E]',
    accentBorder: 'hover:border-[#2DD4BF]/70',
    title: 'Agente Acolhedor & Rotinas',
    description:
      'Conversas que geram insights minimalistas e confirmações gentis no horário das suas rotinas diárias.',
  },
];

export function Landing() {
  return (
    <div
      data-testid="respira-landing-page"
      className="min-h-screen bg-gradient-to-b from-[#F0F9FF] via-[#F8FCFF] to-[#ECFEFF] text-[#0F172A]"
    >
      {/* 1. Navbar Limpa */}
      <header className="sticky top-0 z-30 border-b border-[#BAE6FD]/60 bg-[#F8FCFF]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <RespiraLogo size={38} />
            <span className="text-lg font-extrabold tracking-tight text-[#0F172A]">
              Respira
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              data-testid="landing-nav-login"
              className="rounded-xl border border-[#BAE6FD] bg-[#FFFFFF] px-3.5 py-2 text-xs font-bold text-[#1E3A8A] transition hover:border-[#0EA5E9] hover:bg-[#F0F9FF] sm:px-4 sm:text-sm"
            >
              Entrar
            </Link>
            <Link
              to="/register"
              data-testid="landing-nav-register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] via-[#0284C7] to-[#1E3A8A] px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-[#0EA5E9]/25 transition hover:brightness-110 sm:px-4 sm:text-sm"
            >
              <span>Criar conta</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* 2. Hero Section de Alto Impacto (2 colunas no desktop, empilhado no mobile) */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#38BDF8]/25 via-[#2DD4BF]/20 to-[#1E3A8A]/15 blur-3xl"
          />

          <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:pb-20 lg:pt-16">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Esquerda: Headline magnética + 2 linhas + CTAs */}
              <div className="lg:col-span-6">
                <div className="inline-flex items-center gap-2.5 rounded-full border border-[#BAE6FD] bg-[#FFFFFF]/90 py-1.5 pl-2 pr-4 shadow-sm backdrop-blur">
                  <RespiraLogo size={24} animated showHalo />
                  <span className="text-xs font-bold text-[#0369A1]">
                    Autoconhecimento e calma em tempo real
                  </span>
                </div>

                <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-[#0F172A] sm:text-5xl">
                  Sua mente mapeada com calma,{' '}
                  <span className="bg-gradient-to-r from-[#0EA5E9] via-[#1E3A8A] to-[#14B8A6] bg-clip-text text-transparent">
                    lugar por lugar
                  </span>
                  .
                </h1>

                <p className="mt-5 max-w-lg text-base leading-relaxed text-[#334155] sm:text-lg">
                  O Respira transforma seus lugares, rotinas e conversas acolhedoras em uma rede
                  neural viva — para entender padrões e prevenir crises com clareza.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <Link
                    to="/register"
                    data-testid="landing-hero-register"
                    className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0EA5E9] via-[#0284C7] to-[#14B8A6] px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-[#0EA5E9]/30 transition hover:-translate-y-0.5 hover:brightness-105"
                  >
                    <span>Começar agora</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    data-testid="landing-hero-login"
                    className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border border-[#BAE6FD] bg-[#FFFFFF] px-6 py-3.5 text-sm font-bold text-[#1E3A8A] shadow-sm transition hover:border-[#0EA5E9] hover:bg-[#F0F9FF]"
                  >
                    <span>Já tenho conta</span>
                  </Link>
                </div>
              </div>

              {/* Direita: Demonstração Visual Animada tipo GIF (Rede Neural + Chat ao Vivo) */}
              <div className="lg:col-span-6">
                <LiveProductDemo />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Três Pilares Visuais Rápidos */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="grid gap-5 md:grid-cols-3">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.title}
                  className={`group rounded-3xl border border-[#BAE6FD]/70 bg-[#FFFFFF]/85 p-6 shadow-sm backdrop-blur transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-[#0EA5E9]/10 ${pillar.accentBorder}`}
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl transition group-hover:scale-105 ${pillar.accentBg}`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h2 className="mt-4 text-base font-extrabold text-[#0F172A]">
                    {pillar.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                    {pillar.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. Chamada Final Serena */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:px-6">
          <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#0EA5E9] p-7 text-white shadow-xl shadow-[#1E3A8A]/20 sm:p-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#2DD4BF]/25 blur-3xl"
            />
            <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-xl">
                <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Comece sua rede de clareza hoje.
                </h2>
                <p className="mt-2 text-sm text-[#E0F2FE]/90">
                  Gratuito, privado e pronto para acompanhar você no celular ou no computador.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/register"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#FFFFFF] px-5 py-3 text-sm font-extrabold text-[#0F172A] shadow-md transition hover:bg-[#F0F9FF]"
                >
                  <span>Criar conta</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20"
                >
                  <span>Entrar</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé Minimalista */}
      <footer className="border-t border-[#BAE6FD]/50 py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-[#475569] sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <RespiraLogo size={22} />
            <span className="font-bold text-[#0F172A]">Respira</span>
          </div>
          <p>Apoio emocional gratuito 24h no Brasil: CVV — ligue 188.</p>
        </div>
      </footer>
    </div>
  );
}
