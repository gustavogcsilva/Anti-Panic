import {
  AlertCircle,
  ArrowRight,
  Brain,
  Check,
  Compass,
  Copy,
  FileText,
  Home as HomeIcon,
  LogIn,
  Mail,
  MessageCircleHeart,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Wind,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RespiraLogo } from '../components/brand/RespiraLogo';
import { FeatureShowcase } from '../components/landing/FeatureShowcase';
import { LiveProductDemo } from '../components/landing/LiveProductDemo';
import { WorkoutDemoShowcase } from '../components/landing/WorkoutDemoShowcase';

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
  const [activeSection, setActiveSection] = useState<'top' | 'como-funciona' | 'contato'>('top');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const SUPPORT_EMAIL = 'gustavogeraldo14@gmail.com';

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(SUPPORT_EMAIL);
      }
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      setCopiedEmail(true);
    }
  };

  const scrollToContact = () => {
    setActiveSection('contato');
    const el = document.getElementById('contato');
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const howEl = document.getElementById('como-funciona');
      if (!howEl) return;
      const rect = howEl.getBoundingClientRect();
      setActiveSection(rect.top <= 160 ? 'como-funciona' : 'top');
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    setActiveSection('top');
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const scrollToHowItWorks = () => {
    setActiveSection('como-funciona');
    const el = document.getElementById('como-funciona');
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div
      id="top"
      data-testid="respira-landing-page"
      className="min-h-screen overflow-x-hidden bg-gradient-to-b from-[#F0F9FF] via-[#F8FCFF] to-[#ECFEFF] text-[#0F172A]"
    >
      {/* 1. Navbar Fixa no Topo com Home, Como funciona, Entrar e Criar conta */}
      <header
        data-testid="landing-sticky-navbar"
        className="sticky top-0 z-40 border-b border-[#BAE6FD]/70 bg-[#F8FCFF]/92 shadow-sm backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-3 sm:px-6">
          <button
            type="button"
            onClick={scrollToTop}
            className="flex items-center gap-2.5 text-left"
          >
            <RespiraLogo size={36} />
            <span className="text-base font-extrabold tracking-tight text-[#0F172A] sm:text-lg">
              Respira
            </span>
          </button>

          <nav
            aria-label="Navegação da Landing Page"
            className="flex items-center gap-1 sm:gap-2"
          >
            <button
              type="button"
              onClick={scrollToTop}
              data-testid="landing-nav-home"
              aria-current={activeSection === 'top' ? 'page' : undefined}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:px-3.5 sm:text-sm ${
                activeSection === 'top'
                  ? 'bg-[#E0F2FE] text-[#0369A1] shadow-sm'
                  : 'text-[#334155] hover:bg-[#F0F9FF] hover:text-[#0F172A]'
              }`}
            >
              <HomeIcon className="h-4 w-4 shrink-0" />
              <span className="hidden xs:inline sm:inline">Home</span>
            </button>

            <button
              type="button"
              onClick={scrollToHowItWorks}
              data-testid="landing-nav-how-it-works"
              aria-current={activeSection === 'como-funciona' ? 'page' : undefined}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:px-3.5 sm:text-sm ${
                activeSection === 'como-funciona'
                  ? 'bg-[#E0F2FE] text-[#0369A1] shadow-sm'
                  : 'text-[#334155] hover:bg-[#F0F9FF] hover:text-[#0F172A]'
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span className="hidden md:inline">Como funciona</span>
              <span className="md:hidden">Sobre</span>
            </button>

            <button
              type="button"
              onClick={scrollToContact}
              data-testid="landing-nav-contact"
              aria-current={activeSection === 'contato' ? 'page' : undefined}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition sm:px-3.5 sm:text-sm ${
                activeSection === 'contato'
                  ? 'bg-[#E0F2FE] text-[#0369A1] shadow-sm'
                  : 'text-[#334155] hover:bg-[#F0F9FF] hover:text-[#0F172A]'
              }`}
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Contato</span>
            </button>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <Link
              to="/login"
              data-testid="landing-nav-login"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-[#FFFFFF] px-3 py-2 text-xs font-bold text-[#1E3A8A] transition hover:border-[#0EA5E9] hover:bg-[#F0F9FF] sm:px-4 sm:text-sm"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              <span>Entrar</span>
            </Link>
            <Link
              to="/register"
              data-testid="landing-nav-register"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] via-[#0284C7] to-[#1E3A8A] px-3 py-2 text-xs font-bold text-white shadow-md shadow-[#0EA5E9]/25 transition hover:brightness-110 sm:px-4 sm:text-sm"
            >
              <UserPlus className="h-3.5 w-3.5 shrink-0" />
              <span>Criar conta</span>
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

          <div className="relative mx-auto max-w-6xl px-4 pb-12 pt-10 sm:px-6 sm:pt-14 lg:pb-16 lg:pt-16">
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

        {/* 3. Acento Pontual e Sóbrio: O Problema Resolvido (Urgência Consciente) */}
        <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
          <div
            data-testid="problem-highlight-banner"
            className="flex flex-col justify-between gap-4 rounded-3xl border border-[#FDBA74]/60 bg-gradient-to-r from-[#FFF7ED] via-[#FFFFFF] to-[#F0F9FF] p-5 shadow-sm sm:flex-row sm:items-center sm:p-6"
          >
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFEDD5] text-[#C2410C]">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-[#C2410C]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Quando o cansaço acumulado passa despercebido
                </span>
                <p className="mt-1 text-sm font-bold text-[#0F172A] sm:text-base">
                  Crises de ansiedade raramente surgem do nada — mas na hora do pico você precisa
                  de apoio em segundos.
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#475569] sm:text-sm">
                  O Respira combina o <strong>Botão Antipânico imediato</strong> (com áudio
                  offline e respiração guiada) com o mapeamento contínuo dos seus lugares e
                  rotinas para agir antes que a sobrecarga tome conta.
                </p>
              </div>
            </div>

            <a
              href="#vitrine"
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-[#FDBA74] bg-[#FFFFFF] px-4 py-2.5 text-xs font-extrabold text-[#9A3412] transition hover:bg-[#FFF7ED] sm:self-center"
            >
              <span>Ver Botão Antipânico</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>

        {/* 4. Caixa Dedicada: Respiração Guiada + Relatórios em PDF */}
        <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <div
            data-testid="breathing-pdf-box"
            className="grid gap-5 rounded-3xl border border-[#BAE6FD]/80 bg-[#FFFFFF]/90 p-5 shadow-lg shadow-[#0EA5E9]/8 backdrop-blur sm:p-7 md:grid-cols-2"
          >
            {/* Lado A: Exercícios de Respiração Guiada */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#99F6E4]/70 bg-gradient-to-br from-[#F0FDFA] to-[#F0F9FF] p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#CCFBF1] text-[#0F766E]">
                    <Wind className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-[#FFFFFF] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#0F766E] shadow-sm">
                    Ritmo Visual Calmo
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-[#0F172A]">
                  Exercícios de Respiração Guiada
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                  Desacelere em momentos de ansiedade ou tensão com um guia visual sereno que
                  conduz cada ciclo no seu ritmo, mesmo sem internet.
                </p>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                {[
                  { phase: 'Inspirar', time: '4 seg', tone: 'bg-[#E0F2FE] text-[#0369A1]' },
                  { phase: 'Segurar', time: '7 seg', tone: 'bg-[#DBEAFE] text-[#1E3A8A]' },
                  { phase: 'Soltar', time: '8 seg', tone: 'bg-[#CCFBF1] text-[#0F766E]' },
                ].map((step) => (
                  <div key={step.phase} className={`rounded-xl px-2.5 py-2 ${step.tone}`}>
                    <p className="text-xs font-extrabold">{step.phase}</p>
                    <p className="text-[11px] font-semibold opacity-85">{step.time}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Lado B: Relatórios em PDF */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#BFDBFE]/80 bg-gradient-to-br from-[#EFF6FF] to-[#F8FAFC] p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#DBEAFE] text-[#1E3A8A]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-[#FFFFFF] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#1E3A8A] shadow-sm">
                    Exportação Estruturada
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-[#0F172A]">
                  Relatórios em PDF Prontos para Compartilhar
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                  Gere documentos claros com resumos, rotinas confirmadas, reflexões e histórico
                  por data para acompanhar sua evolução ou levar ao acompanhamento profissional.
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#1E3A8A]">
                <span className="rounded-lg border border-[#BFDBFE] bg-[#FFFFFF] px-2.5 py-1.5">
                  Filtro por período
                </span>
                <span className="rounded-lg border border-[#BFDBFE] bg-[#FFFFFF] px-2.5 py-1.5">
                  Resumo + Observações
                </span>
                <span className="rounded-lg border border-[#BFDBFE] bg-[#FFFFFF] px-2.5 py-1.5">
                  Histórico de rotinas
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Vitrine Dinâmica Interativa (Hover no Desktop + Clique/Toque no Mobile + Modal) */}
        <FeatureShowcase
          ctaSlot={
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0EA5E9] to-[#1E3A8A] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:brightness-110"
            >
              <span>Experimentar gratuitamente</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />

        {/* 5.5 Exemplo de Ficha de Exercícios Anexada + Animação GIF do Treino do Dia */}
        <WorkoutDemoShowcase />

        {/* Nota Clara de Privacidade da Localização */}
        <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
          <div
            data-testid="landing-location-privacy-notice"
            className="flex items-start gap-3 rounded-2xl border border-[#BAE6FD]/80 bg-[#FFFFFF]/90 px-4 py-3.5 text-xs text-[#334155] shadow-sm"
          >
            <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
            <p className="leading-relaxed">
              <strong className="text-[#0F172A]">Privacidade em primeiro lugar:</strong> sua
              localização é usada <strong>apenas para contexto de rotina e bem-estar</strong>. Você
              pode <strong>pausar ou apagar seus dados de localização a qualquer momento</strong>{' '}
              nas preferências do aplicativo.
            </p>
          </div>
        </section>

        {/* 6. Como Funciona / O que é o Respira (Três Pilares Visuais Rápidos) */}
        <section
          id="como-funciona"
          data-testid="landing-how-it-works-section"
          className="scroll-mt-24 mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 sm:pb-16"
        >
          <div className="mb-6 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#0284C7]">
                O que é o Respira • Como funciona
              </span>
              <h2 className="text-xl font-extrabold text-[#0F172A] sm:text-2xl">
                Prevenção de ansiedade em 3 passos simples
              </h2>
            </div>
          </div>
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

        {/* 7. Chamada Final Serena */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-2 sm:px-6">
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
        {/* 8. Seção de Contato, Suporte e Autoria */}
        <section
          id="contato"
          data-testid="landing-contact-section"
          className="scroll-mt-24 mx-auto max-w-6xl px-4 pb-12 sm:px-6"
        >
          <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#BAE6FD]/80 bg-[#FFFFFF]/95 p-6 shadow-sm sm:flex-row sm:items-center">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                <Mail className="h-3.5 w-3.5" />
                Contato &amp; Suporte
              </span>
              <h2 className="text-lg font-extrabold text-[#0F172A]">
                Dúvidas, sugestões ou encontrou algum problema?
              </h2>
              <p className="text-xs text-[#475569]">
                Fale diretamente por e-mail para suporte técnico ou feedback sobre o Respira.
              </p>
              <p
                data-testid="landing-author-credit"
                className="pt-1 text-xs font-bold text-[#1E3A8A]"
              >
                Autor: Gustavo Geraldo
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                data-testid="landing-contact-email"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#E0F2FE] px-4 py-2 text-xs font-extrabold text-[#0369A1] transition hover:bg-[#BAE6FD]"
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>{SUPPORT_EMAIL}</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyEmail()}
                data-testid="landing-copy-email-button"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-[#FFFFFF] px-3.5 py-2 text-xs font-bold text-[#1E3A8A] transition hover:bg-[#F0F9FF]"
              >
                {copiedEmail ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar e-mail</span>
                  </>
                )}
              </button>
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
            <span className="text-[#64748B]">• Autor: Gustavo Geraldo</span>
          </div>
          <p>Apoio emocional gratuito 24h no Brasil: CVV — ligue 188.</p>
        </div>
      </footer>
    </div>
  );
}
