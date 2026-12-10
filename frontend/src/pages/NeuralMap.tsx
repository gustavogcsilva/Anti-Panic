import {
  Brain,
  CalendarClock,
  Clock,
  Dumbbell,
  LayoutGrid,
  Lightbulb,
  Settings,
  UserRound,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RespiraLogo } from '../components/brand/RespiraLogo';
import { NeuralNetwork3D } from '../components/neural/NeuralNetwork3D';
import type { FilterNodeType } from '../components/neural/neuralGraphUtils';
import { RoutineSummaryPanel } from '../components/routine/RoutineSummaryPanel';

type NeuralTab = 'neural3d' | 'workouts' | 'timeline' | 'habits' | 'insights';

export function NeuralMap() {
  const [searchParams] = useSearchParams();
  const focusNodeId = searchParams.get('focusNodeId') ?? undefined;
  const [activeTab, setActiveTab] = useState<NeuralTab>('neural3d');

  const viewMode: '3d' | 'list' = activeTab === 'timeline' ? 'list' : '3d';
  const filterType: FilterNodeType =
    activeTab === 'habits' ? 'HABIT' : activeTab === 'insights' ? 'SOLUTION' : 'ALL';

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-hidden bg-[#050B18] text-slate-100">
      {/* Cabeçalho dedicado fiel ao layout Azul-Marinho Profundo */}
      <header className="sticky top-0 z-40 w-full border-b border-[#13264A] bg-[#050B18]/95 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-6">
          {/* Brand Respira */}
          <Link to="/" className="flex items-center gap-2.5">
            <RespiraLogo size={36} />
            <div>
              <h1 className="text-base font-extrabold leading-tight tracking-tight text-cyan-300">
                Respira
              </h1>
              <p className="text-[11px] font-medium text-slate-400">
                Rede Neural de Bem-Estar
              </p>
            </div>
          </Link>

          {/* Abas de Navegação Central */}
          <nav
            aria-label="Navegação da Rede Neural"
            className="flex flex-wrap items-center gap-1 rounded-2xl border border-[#162C52] bg-[#081327] p-1"
          >
            <Link
              to="/"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-[#0F2242] hover:text-white"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Visão Geral</span>
            </Link>

            <button
              type="button"
              onClick={() => setActiveTab('neural3d')}
              aria-pressed={activeTab === 'neural3d'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'neural3d'
                  ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200 shadow-sm shadow-cyan-500/20'
                  : 'border-transparent text-slate-300 hover:bg-[#0F2242] hover:text-white'
              }`}
            >
              <Brain className="h-3.5 w-3.5" />
              <span>Visão Geral</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('workouts')}
              aria-pressed={activeTab === 'workouts'}
              data-testid="neural-tab-workouts"
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'workouts'
                  ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200 shadow-sm shadow-emerald-500/20'
                  : 'border-transparent text-slate-300 hover:bg-[#0F2242] hover:text-white'
              }`}
            >
              <Dumbbell className="h-3.5 w-3.5" />
              <span>Treinos da Academia</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('timeline')}
              aria-pressed={activeTab === 'timeline'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'timeline'
                  ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                  : 'border-transparent text-slate-300 hover:bg-[#0F2242] hover:text-white'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Linha do Tempo</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('habits')}
              aria-pressed={activeTab === 'habits'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'habits'
                  ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                  : 'border-transparent text-slate-300 hover:bg-[#0F2242] hover:text-white'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Hábitos &amp; Rotina</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('insights')}
              aria-pressed={activeTab === 'insights'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'insights'
                  ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                  : 'border-transparent text-slate-300 hover:bg-[#0F2242] hover:text-white'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Insights</span>
            </button>
          </nav>

          {/* Ações Direita (Perfil / Chat e Configurações) */}
          <div className="flex items-center gap-2">
            <Link
              to="/chat"
              title="Conversa e Check-in"
              aria-label="Perfil e conversa"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#1A3360] bg-[#0B1730] text-slate-300 transition hover:border-cyan-400/60 hover:text-white"
            >
              <UserRound className="h-4 w-4" />
            </Link>
            <Link
              to="/preferences"
              title="Preferências e Locais"
              aria-label="Configurações"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#1A3360] bg-[#0B1730] text-slate-300 transition hover:border-cyan-400/60 hover:text-white"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-3 py-3 sm:px-6 sm:py-4">
        {activeTab === 'habits' ? (
          <RoutineSummaryPanel />
        ) : (
          <NeuralNetwork3D
            initialViewMode={viewMode}
            initialFilterType={filterType}
            initialDomainTab={activeTab === 'workouts' ? 'workouts' : 'all'}
            focusNodeId={focusNodeId}
          />
        )}
      </main>
    </div>
  );
}
