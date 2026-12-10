import { Camera, Dumbbell, Flame, HeartPulse, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { VerifiedBadge } from '../common/VerifiedBadge';
import { MuscleBodyMap, type MuscleGroupId } from '../workout/MuscleBodyMap';

interface WorkoutDemoStep {
  exercise: string;
  sets: string;
  muscles: MuscleGroupId[];
  calorieRange: string;
  anxietyBenefit: string;
}

const WORKOUT_DEMO_STEPS: WorkoutDemoStep[] = [
  {
    exercise: 'Supino Reto',
    sets: '4x10 • Peitoral & Ombros',
    muscles: ['peito', 'ombros', 'bracos'],
    calorieRange: '280 – 360 kcal',
    anxietyBenefit: 'Libera tensão acumulada no peito e melhora o padrão respiratório.',
  },
  {
    exercise: 'Remada Curvada',
    sets: '4x10 • Costas & Postura',
    muscles: ['costas', 'bracos', 'ombros'],
    calorieRange: '310 – 400 kcal',
    anxietyBenefit: 'Descomprime ombros rígidos e reduz sinais físicos de estresse.',
  },
  {
    exercise: 'Agachamento Livre',
    sets: '4x12 • Pernas & Core',
    muscles: ['pernas', 'abdomen'],
    calorieRange: '340 – 450 kcal',
    anxietyBenefit: 'Estimula endorfinas e promove sono mais calmo e restaurador.',
  },
];

/**
 * Vitrine da Landing Page:
 * - Esquerda: exemplo realista de foto/ficha de exercícios anexada sendo analisada pelo Respira;
 * - Direita: animação fluida estilo GIF em tempo real (SVG/CSS) mostrando o Treino do Dia,
 *   o mapa muscular pintando os músculos ativados, gasto calórico e benefício contra ansiedade.
 */
export function WorkoutDemoShowcase() {
  const [stepIdx, setStepIdx] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setInterval(() => {
      setStepIdx((prev) => (prev + 1) % WORKOUT_DEMO_STEPS.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [reducedMotion]);

  const active = WORKOUT_DEMO_STEPS[stepIdx];

  return (
    <section
      id="treinos-academia"
      data-testid="landing-workout-showcase"
      className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-[#0F766E]">
            <Dumbbell className="h-3.5 w-3.5" />
            Treinos da Academia &amp; Bem-Estar
          </span>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
            Anexe sua ficha de treino e veja o impacto na mente e no corpo
          </h2>
        </div>
        <p className="text-xs font-medium text-[#475569]">
          Leitura automática de exercícios, mapa muscular vivo e alívio da ansiedade
        </p>
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-12">
        {/* Esquerda: Exemplo realista de ficha/foto de exercícios anexada */}
        <div
          data-testid="landing-workout-sheet-example"
          className="flex flex-col justify-between rounded-3xl border border-[#BAE6FD]/80 bg-[#FFFFFF]/95 p-5 shadow-lg shadow-[#0EA5E9]/8 lg:col-span-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7]">
                  <Camera className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-[#0F172A]">
                    ficha-treino-hoje.jpg
                  </p>
                  <p className="text-[11px] text-[#64748B]">Foto anexada • Analisada pelo Respira</p>
                </div>
              </div>
              <VerifiedBadge size={20} title="Treino confirmado" />
            </div>

            <div className="mt-4 space-y-2">
              {WORKOUT_DEMO_STEPS.map((item, idx) => {
                const isCurrent = idx === stepIdx;
                return (
                  <button
                    key={item.exercise}
                    type="button"
                    onClick={() => setStepIdx(idx)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition ${
                      isCurrent
                        ? 'border-[#0EA5E9] bg-[#F0F9FF] shadow-sm'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#BAE6FD]'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[#0F172A]">{item.exercise}</p>
                      <p className="text-[11px] text-[#475569]">{item.sets}</p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isCurrent
                          ? 'bg-[#0EA5E9] text-white'
                          : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {isCurrent ? 'Ativo' : `#${idx + 1}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-4 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] px-3 py-2 text-[11px] font-medium text-[#0F766E]">
            Basta anexar a foto da sua ficha na aba <strong>Treinos da Academia</strong> da Rede
            Neural para salvar automaticamente o treino do dia.
          </p>
        </div>

        {/* Direita: Animação estilo GIF em tempo real do Treino do Dia */}
        <div
          data-testid="landing-workout-animated-gif"
          className="relative overflow-hidden rounded-3xl border border-[#38BDF8]/35 bg-gradient-to-br from-[#071530] via-[#0B2249] to-[#0D2F59] p-5 text-white shadow-2xl shadow-[#0EA5E9]/15 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7DD3FC]">
              <Sparkles className="h-3.5 w-3.5 text-[#2DD4BF]" />
              Treino do Dia • Animação ao Vivo
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200">
              <VerifiedBadge size={14} />
              <span>{active.exercise}</span>
            </span>
          </div>

          <div className="mt-4 grid items-center gap-4 sm:grid-cols-12">
            {/* Mapa do corpo humano pintando os músculos ativados */}
            <div className="rounded-2xl border border-white/10 bg-[#071229]/80 p-3 sm:col-span-6">
              <MuscleBodyMap activeMuscles={active.muscles} />
            </div>

            {/* Estimativa calórica + Benefício na ansiedade */}
            <div className="space-y-3 sm:col-span-6">
              <div className="rounded-2xl border border-amber-400/30 bg-amber-950/30 p-3.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  <Flame className="h-4 w-4 text-amber-400" />
                  Gasto Calórico Estimado
                </span>
                <p className="mt-1 text-lg font-extrabold text-white">{active.calorieRange}</p>
              </div>

              <div className="rounded-2xl border border-teal-400/30 bg-teal-950/30 p-3.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-200">
                  <HeartPulse className="h-4 w-4 text-teal-300" />
                  Benefício na Ansiedade
                </span>
                <p className="mt-1 text-xs leading-relaxed text-teal-50">
                  {active.anxietyBenefit}
                </p>
              </div>
            </div>
          </div>

          {/* Indicadores de progresso do loop */}
          <div className="mt-4 flex items-center justify-between text-[11px] text-[#BAE6FD]">
            <span>{active.sets}</span>
            <div className="flex items-center gap-1.5">
              {WORKOUT_DEMO_STEPS.map((s, idx) => (
                <button
                  key={s.exercise}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  aria-label={`Ver exercício ${s.exercise}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === stepIdx ? 'w-6 bg-[#2DD4BF]' : 'w-2 bg-white/25'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
