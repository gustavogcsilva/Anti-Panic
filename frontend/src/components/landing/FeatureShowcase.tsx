import {
  AlertTriangle,
  Brain,
  CheckCheck,
  FileText,
  MapPin,
  Maximize2,
  Navigation,
  PhoneCall,
  ShieldAlert,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

export type ShowcaseViewId = 'neural' | 'antipanic' | 'pdf' | 'timeline';

interface ShowcaseItem {
  id: ShowcaseViewId;
  title: string;
  shortSubtitle: string;
  tag: string;
  accent: 'cyan' | 'coral' | 'indigo' | 'teal';
  description: string;
  highlights: string[];
  icon: typeof Brain;
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: 'neural',
    title: 'Rede Neural 3D',
    shortSubtitle: 'Nós, conexões, data/hora e insights',
    tag: 'Mapa Emocional Vivo',
    accent: 'cyan',
    description:
      'Visualize como hábitos, lugares e conversas se conectam em ordem cronológica, com data/hora no hover ou toque e insights práticos.',
    highlights: [
      'Nós pulsantes por categoria e intensidade',
      'Data e hora exatas (pt-BR) em cada evento',
      'Insights preditivos que destacam o que acalma você',
    ],
    icon: Brain,
  },
  {
    id: 'antipanic',
    title: 'Botão Antipânico',
    shortSubtitle: 'Ação imediata e acolhimento na crise',
    tag: 'Resposta de Emergência',
    accent: 'coral',
    description:
      'Quando o cansaço acumulado vira sobrecarga ou pico de ansiedade, um toque ativa respiração guiada, áudio calmante offline e contatos de confiança.',
    highlights: [
      'Acolhimento instantâneo sem depender de internet',
      'Ritmo visual de respiração + som relaxante imediato',
      'Acesso direto a contatos de confiança e CVV (188)',
    ],
    icon: ShieldAlert,
  },
  {
    id: 'pdf',
    title: 'Relatórios em PDF',
    shortSubtitle: 'Resumo organizado e exportável',
    tag: 'Acompanhamento Clínico',
    accent: 'indigo',
    description:
      'Exporte relatórios limpos filtrados por período ou todos os dias, reunindo resumos, rotinas confirmadas e padrões de gatilhos.',
    highlights: [
      'Filtro por data ou histórico completo',
      'Layout limpo com resumo e observações enquadradas',
      'Ideal para levar à terapia ou consulta médica',
    ],
    icon: FileText,
  },
  {
    id: 'timeline',
    title: 'Mapeamento & Linha do Tempo',
    shortSubtitle: 'Locais, percurso e confirmação',
    tag: 'Jornada Cronológica',
    accent: 'teal',
    description:
      'Acompanhe a sequência de lugares visitados no dia, edite pontos, confirme a linha do tempo no banco e abra o percurso no mapa nativo.',
    highlights: [
      'Popup automático ao sair ou chegar em locais',
      'Revisão, edição e confirmação persistente',
      'Abertura do trajeto completo no Google ou Apple Maps',
    ],
    icon: MapPin,
  },
];

function ShowcaseScene({ viewId, enlarged = false }: { viewId: ShowcaseViewId; enlarged?: boolean }) {
  if (viewId === 'neural') {
    return (
      <div className="rounded-2xl border border-[#38BDF8]/30 bg-gradient-to-br from-[#071530] via-[#0B2249] to-[#0E2F60] p-4 text-white sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#7DD3FC]">
            <Sparkles className="h-3.5 w-3.5 text-[#2DD4BF]" />
            Rede Neural 3D • Interativa
          </span>
          <span className="rounded-full bg-[#0EA5E9]/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#BAE6FD]">
            09/12/2026 • 18:10
          </span>
        </div>

        <svg
          viewBox="0 0 420 175"
          className={`mt-3 w-full ${enlarged ? 'max-h-[300px]' : 'max-h-[205px]'}`}
          role="img"
          aria-label="Prévia detalhada da Rede Neural 3D com nós conectados e data/hora"
        >
          <defs>
            <linearGradient id="sc-neural-line" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#2DD4BF" />
            </linearGradient>
          </defs>
          <g stroke="#38BDF8" strokeOpacity="0.18" strokeWidth="1.2" strokeDasharray="3 4">
            <line x1="60" y1="125" x2="210" y2="55" />
            <line x1="210" y1="55" x2="360" y2="122" />
            <line x1="150" y1="130" x2="310" y2="58" />
          </g>
          <path
            d="M 60 125 C 110 120, 125 60, 180 65 C 235 70, 250 125, 310 58 C 340 35, 355 95, 370 115"
            fill="none"
            stroke="url(#sc-neural-line)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="60" cy="125" r="8" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2" />
          <circle cx="180" cy="65" r="9" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="310" cy="58" r="10.5" fill="#2DD4BF" stroke="#FFFFFF" strokeWidth="2.2" />
          <circle cx="370" cy="115" r="8" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2" />
          <g fontFamily="system-ui, sans-serif" fontSize="10" fontWeight="700" fill="#E0F2FE">
            <text x="60" y="150" textAnchor="middle">Casa • 08:05</text>
            <text x="180" y="44" textAnchor="middle">Trabalho • 17:30</text>
            <text x="310" y="34" textAnchor="middle" fill="#99F6E4">Respiração • 18:10</text>
            <text x="370" y="140" textAnchor="middle">Insight • 18:15</text>
          </g>
        </svg>

        <div className="mt-2 rounded-xl border border-[#2DD4BF]/30 bg-[#08223C] px-3 py-2 text-xs text-[#CCFBF1]">
          <strong>Insight preditivo:</strong> pausas de 2 minutos após o trabalho reduziram picos
          de tensão em 74% nesta semana.
        </div>
      </div>
    );
  }

  if (viewId === 'antipanic') {
    return (
      <div className="rounded-2xl border border-[#FB923C]/40 bg-gradient-to-br from-[#1C1224] via-[#1B1D36] to-[#0F2547] p-4 text-white sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#FDBA74]">
            <AlertTriangle className="h-3.5 w-3.5 text-[#FB923C]" />
            Acolhimento Imediato • Modo Crise
          </span>
          <span className="rounded-full bg-[#F97316]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#FED7AA]">
            Funciona offline
          </span>
        </div>

        <div className="mt-4 flex flex-col items-center justify-center py-3 text-center">
          <div className="relative flex h-28 w-28 items-center justify-center">
            <span
              aria-hidden="true"
              className="respira-halo-pulse absolute inset-0 rounded-full bg-gradient-to-tr from-[#F97316]/35 via-[#FB7185]/30 to-[#38BDF8]/35 blur-md"
            />
            <div className="relative flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-[#FDBA74]/70 bg-gradient-to-br from-[#EA580C] via-[#F97316] to-[#0EA5E9] shadow-xl">
              <Wind className="h-6 w-6 text-white" />
              <span className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-white">
                Respirar
              </span>
            </div>
          </div>

          <p className="mt-3 text-sm font-bold text-white">
            Inspire 4s • Segure 7s • Solte devagar 8s
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-300">
            Áudio calmante inicia automaticamente enquanto o app guia sua respiração e deixa sua
            rede de apoio a um toque.
          </p>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-bold">
          <div className="flex items-center justify-center gap-1.5 rounded-xl border border-[#38BDF8]/30 bg-[#0D274D] px-3 py-2 text-[#BAE6FD]">
            <PhoneCall className="h-3.5 w-3.5 text-[#38BDF8]" />
            <span>Contato de Confiança</span>
          </div>
          <div className="flex items-center justify-center gap-1.5 rounded-xl border border-[#FB923C]/40 bg-[#431407]/60 px-3 py-2 text-[#FED7AA]">
            <ShieldAlert className="h-3.5 w-3.5 text-[#FB923C]" />
            <span>Apoio CVV • 188</span>
          </div>
        </div>
      </div>
    );
  }

  if (viewId === 'pdf') {
    return (
      <div className="rounded-2xl border border-[#93C5FD]/40 bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#1E3A8A] p-4 text-white sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#BFDBFE]">
            <FileText className="h-3.5 w-3.5 text-[#38BDF8]" />
            Relatório Estruturado em PDF
          </span>
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#E0F2FE]">
            Filtro por período
          </span>
        </div>

        {/* Mini folha A4 estilizada */}
        <div className="mt-3 rounded-xl border border-[#BAE6FD]/30 bg-[#F8FCFF] p-3.5 text-[#0F172A] shadow-inner">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
            <div>
              <p className="text-[11px] font-extrabold text-[#1E3A8A]">
                RELATÓRIO EMOCIONAL • RESPIRA
              </p>
              <p className="text-[10px] text-[#64748B]">Período: 01/12/2026 a 09/12/2026</p>
            </div>
            <span className="rounded-md bg-[#E0F2FE] px-2 py-0.5 text-[9px] font-bold text-[#0369A1]">
              PDF Pronto
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            <div className="rounded-lg border border-[#CBD5E1] bg-white p-2">
              <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                Resumo &amp; Observações
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-[#334155]">
                Maior estabilidade nos dias com caminhada matinal confirmada. Picos breves no fim
                do expediente aliviados com respiração 4-7-8.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-lg bg-[#F0F9FF] p-1.5">
                <p className="text-xs font-extrabold text-[#0369A1]">12</p>
                <p className="text-[9px] text-[#475569]">Rotinas</p>
              </div>
              <div className="rounded-lg bg-[#F0FDFA] p-1.5">
                <p className="text-xs font-extrabold text-[#0F766E]">9</p>
                <p className="text-[9px] text-[#475569]">Resoluções</p>
              </div>
              <div className="rounded-lg bg-[#FFF7ED] p-1.5">
                <p className="text-xs font-extrabold text-[#C2410C]">2</p>
                <p className="text-[9px] text-[#475569]">Alertas</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#2DD4BF]/35 bg-gradient-to-br from-[#071A2F] via-[#0B2942] to-[#0D3B52] p-4 text-white sm:p-5">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#99F6E4]">
          <MapPin className="h-3.5 w-3.5 text-[#2DD4BF]" />
          Linha do Tempo &amp; Percurso
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
          <CheckCheck className="h-3 w-3" />
          Confirmada
        </span>
      </div>

      <ol className="mt-3 space-y-2">
        {[
          { time: '08:05', place: 'Saída de Casa', note: 'Manhã tranquila • Rotina confirmada' },
          { time: '09:15', place: 'Chegada no Trabalho', note: 'Check-in automático registrado' },
          { time: '18:20', place: 'Caminhada no Parque', note: 'Alívio da tensão pós-expediente' },
        ].map((stop, idx) => (
          <li
            key={stop.time}
            className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#081F36]/90 px-3 py-2"
          >
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2DD4BF]/20 text-[10px] font-extrabold text-[#5EEAD4]">
              {idx + 1}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">
                {stop.time} • {stop.place}
              </p>
              <p className="text-[11px] text-[#BAE6FD]/85">{stop.note}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-3 flex items-center justify-between rounded-xl border border-[#38BDF8]/30 bg-[#0C2D50] px-3 py-2 text-[11px] font-bold text-[#E0F2FE]">
        <span className="inline-flex items-center gap-1.5">
          <Navigation className="h-3.5 w-3.5 text-[#38BDF8]" />
          Abrir trajeto no Google / Apple Maps
        </span>
        <span className="text-[10px] text-[#5EEAD4]">JSON / KML</span>
      </div>
    </div>
  );
}

function getAccentClasses(accent: ShowcaseItem['accent'], active: boolean): string {
  if (!active) {
    return 'border-[#BAE6FD]/60 bg-[#FFFFFF]/80 text-[#0F172A] hover:border-[#38BDF8] hover:bg-[#FFFFFF]';
  }
  switch (accent) {
    case 'coral':
      return 'border-[#FB923C] bg-[#FFF7ED] text-[#0F172A] shadow-md shadow-[#F97316]/10';
    case 'indigo':
      return 'border-[#3B82F6] bg-[#EFF6FF] text-[#0F172A] shadow-md shadow-[#1E3A8A]/10';
    case 'teal':
      return 'border-[#14B8A6] bg-[#F0FDFA] text-[#0F172A] shadow-md shadow-[#14B8A6]/10';
    default:
      return 'border-[#0EA5E9] bg-[#F0F9FF] text-[#0F172A] shadow-md shadow-[#0EA5E9]/10';
  }
}

export function FeatureShowcase({ ctaSlot }: { ctaSlot?: ReactNode }) {
  const [activeId, setActiveId] = useState<ShowcaseViewId>('neural');
  const [modalViewId, setModalViewId] = useState<ShowcaseViewId | null>(null);

  const activeItem =
    SHOWCASE_ITEMS.find((item) => item.id === activeId) ?? SHOWCASE_ITEMS[0];
  const modalItem = modalViewId
    ? SHOWCASE_ITEMS.find((item) => item.id === modalViewId) ?? null
    : null;

  useEffect(() => {
    if (!modalViewId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalViewId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalViewId]);

  return (
    <section
      id="vitrine"
      data-testid="interactive-feature-showcase"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
    >
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-widest text-[#0284C7]">
            Explore o sistema por dentro
          </span>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
            Passe o mouse ou toque para ver cada recurso em ação
          </h2>
        </div>
        <p className="text-xs font-medium text-[#475569]">
          Clique na prévia para ampliar em tela cheia
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Lista interativa das 4 visões (Hover no Desktop + Clique/Toque no Mobile) */}
        <div
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1"
          role="tablist"
          aria-label="Visões principais do Respira"
        >
          {SHOWCASE_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`showcase-tab-${item.id}`}
                onMouseEnter={() => setActiveId(item.id)}
                onFocus={() => setActiveId(item.id)}
                onClick={() => setActiveId(item.id)}
                className={`group flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition duration-200 ${getAccentClasses(
                  item.accent,
                  isActive
                )}`}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                    item.accent === 'coral'
                      ? isActive
                        ? 'bg-[#EA580C] text-white'
                        : 'bg-[#FFEDD5] text-[#C2410C]'
                      : item.accent === 'teal'
                        ? isActive
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-[#CCFBF1] text-[#0F766E]'
                        : item.accent === 'indigo'
                          ? isActive
                            ? 'bg-[#1E3A8A] text-white'
                            : 'bg-[#DBEAFE] text-[#1E3A8A]'
                          : isActive
                            ? 'bg-[#0284C7] text-white'
                            : 'bg-[#E0F2FE] text-[#0284C7]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-extrabold text-[#0F172A]">
                      {item.title}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.accent === 'coral'
                          ? 'bg-[#FFEDD5] text-[#9A3412]'
                          : 'bg-[#E0F2FE] text-[#0369A1]'
                      }`}
                    >
                      {item.tag}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[#475569]">
                    {item.shortSubtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Painel dinâmico em destaque */}
        <div
          role="tabpanel"
          data-testid="showcase-active-panel"
          className="rounded-3xl border border-[#BAE6FD]/80 bg-[#FFFFFF]/95 p-5 shadow-xl shadow-[#0EA5E9]/10 backdrop-blur sm:p-6 lg:col-span-7"
        >
          <div
            onClick={() => setModalViewId(activeItem.id)}
            className="cursor-zoom-in transition hover:opacity-98"
            title="Clique para ampliar visualização"
          >
            <ShowcaseScene viewId={activeItem.id} />
          </div>

          <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-xl">
              <h3 className="text-lg font-extrabold text-[#0F172A]">{activeItem.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                {activeItem.description}
              </p>
            </div>
            <button
              type="button"
              data-testid="showcase-zoom-button"
              onClick={() => setModalViewId(activeItem.id)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] px-3.5 py-2 text-xs font-bold text-[#0369A1] transition hover:border-[#0EA5E9] hover:bg-[#E0F2FE]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Ampliar</span>
            </button>
          </div>

          <ul className="mt-4 grid gap-2 sm:grid-cols-3">
            {activeItem.highlights.map((hl) => (
              <li
                key={hl}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#334155]"
              >
                {hl}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Modal leve de ampliação/inspeção */}
      {modalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Visualização ampliada: ${modalItem.title}`}
          data-testid="showcase-modal"
          onClick={() => setModalViewId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060D1F]/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl border border-[#BAE6FD]/40 bg-[#FFFFFF] p-5 text-[#0F172A] shadow-2xl sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0284C7]">
                  {modalItem.tag}
                </span>
                <h3 className="text-xl font-extrabold text-[#0F172A]">{modalItem.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Fechar visualização ampliada"
                onClick={() => setModalViewId(null)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] transition hover:bg-[#E2E8F0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ShowcaseScene viewId={modalItem.id} enlarged />

            <p className="mt-4 text-sm leading-relaxed text-[#475569]">
              {modalItem.description}
            </p>

            {ctaSlot && <div className="mt-5 flex justify-end">{ctaSlot}</div>}
          </div>
        </div>
      )}
    </section>
  );
}
