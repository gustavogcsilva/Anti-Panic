import type { MuscleGroupKey } from '../../types';

export const MUSCLE_LABELS_PT: Record<MuscleGroupKey, string> = {
  chest: 'Peitoral',
  back: 'Costas',
  shoulders: 'Ombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  core: 'Abdômen / Core',
  quadriceps: 'Quadríceps',
  hamstrings: 'Posteriores',
  glutes: 'Glúteos',
  calves: 'Panturrilhas',
  cardio: 'Cardio / Resistência',
};

interface MuscleBodyMapProps {
  primaryMuscles: MuscleGroupKey[];
  secondaryMuscles?: MuscleGroupKey[];
  compact?: boolean;
}

const PRIMARY_FILL = '#06B6D4'; // azul-ciano/turquesa intenso
const PRIMARY_STROKE = '#67E8F9';
const SECONDARY_FILL = '#3B82F6'; // azul suave
const SECONDARY_STROKE = '#93C5FD';
const NEUTRAL_FILL = '#1A2D4F';
const NEUTRAL_STROKE = '#2C4675';

export function MuscleBodyMap({
  primaryMuscles,
  secondaryMuscles = [],
  compact = false,
}: MuscleBodyMapProps) {
  const primarySet = new Set<MuscleGroupKey>(primaryMuscles);
  const secondarySet = new Set<MuscleGroupKey>(
    secondaryMuscles.filter((m) => !primarySet.has(m))
  );

  const getRegionStyle = (key: MuscleGroupKey) => {
    if (primarySet.has(key)) {
      return {
        fill: PRIMARY_FILL,
        stroke: PRIMARY_STROKE,
        strokeWidth: 1.4,
        intensity: 'primary' as const,
      };
    }
    if (secondarySet.has(key)) {
      return {
        fill: SECONDARY_FILL,
        stroke: SECONDARY_STROKE,
        strokeWidth: 1.1,
        intensity: 'secondary' as const,
      };
    }
    return {
      fill: NEUTRAL_FILL,
      stroke: NEUTRAL_STROKE,
      strokeWidth: 0.9,
      intensity: 'inactive' as const,
    };
  };

  const chest = getRegionStyle('chest');
  const shoulders = getRegionStyle('shoulders');
  const biceps = getRegionStyle('biceps');
  const triceps = getRegionStyle('triceps');
  const core = getRegionStyle('core');
  const back = getRegionStyle('back');
  const glutes = getRegionStyle('glutes');
  const quads = getRegionStyle('quadriceps');
  const hamstrings = getRegionStyle('hamstrings');
  const calves = getRegionStyle('calves');
  const cardioActive = primarySet.has('cardio') || secondarySet.has('cardio');

  const allActivated: Array<{ key: MuscleGroupKey; level: 'primary' | 'secondary' }> = [
    ...Array.from(primarySet).map((key) => ({ key, level: 'primary' as const })),
    ...Array.from(secondarySet).map((key) => ({ key, level: 'secondary' as const })),
  ];

  return (
    <div
      data-testid="muscle-body-map"
      className={`rounded-2xl border border-[#1B3564] bg-[#071226] ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
          Mapa Muscular Trabalhado
        </span>
        <div className="flex items-center gap-3 text-[10px] text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: PRIMARY_FILL }}
            />
            Foco principal
          </span>
          <span className="inline-flex items-center gap-1">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: SECONDARY_FILL }}
            />
            Auxiliares
          </span>
        </div>
      </div>

      {/* Silhuetas Anatômicas: Visão Frontal e Visão Posterior lado a lado */}
      <div className="grid grid-cols-2 gap-3">
        {/* VISÃO FRONTAL */}
        <div className="flex flex-col items-center rounded-xl border border-[#13284D] bg-[#050E1E] py-2.5">
          <span className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Frente
          </span>
          <svg
            viewBox="0 0 120 230"
            className={compact ? 'h-40 w-auto' : 'h-48 w-auto'}
            role="img"
            aria-label="Mapa muscular frontal do corpo humano"
          >
            {/* Cabeça e pescoço */}
            <circle cx="60" cy="20" r="12" fill="#132442" stroke="#2C4675" strokeWidth="1" />
            <rect x="54" y="32" width="12" height="9" rx="3" fill="#132442" />

            {/* Ombros (Frontal) */}
            <g data-muscle="shoulders" data-intensity={shoulders.intensity}>
              <ellipse cx="34" cy="48" rx="9" ry="8" fill={shoulders.fill} stroke={shoulders.stroke} strokeWidth={shoulders.strokeWidth} />
              <ellipse cx="86" cy="48" rx="9" ry="8" fill={shoulders.fill} stroke={shoulders.stroke} strokeWidth={shoulders.strokeWidth} />
            </g>

            {/* Peitoral */}
            <g data-muscle="chest" data-intensity={chest.intensity}>
              <path d="M41 44 Q50 41 59 46 L59 68 Q48 70 40 62 Z" fill={chest.fill} stroke={chest.stroke} strokeWidth={chest.strokeWidth} />
              <path d="M79 44 Q70 41 61 46 L61 68 Q72 70 80 62 Z" fill={chest.fill} stroke={chest.stroke} strokeWidth={chest.strokeWidth} />
            </g>

            {/* Indicador de Cardio no coração */}
            {cardioActive && (
              <circle
                data-muscle="cardio"
                data-intensity={primarySet.has('cardio') ? 'primary' : 'secondary'}
                cx="66"
                cy="56"
                r="4.5"
                fill="#22D3EE"
                stroke="#FFFFFF"
                strokeWidth="1"
              />
            )}

            {/* Bíceps */}
            <g data-muscle="biceps" data-intensity={biceps.intensity}>
              <rect x="24" y="56" width="10" height="32" rx="5" fill={biceps.fill} stroke={biceps.stroke} strokeWidth={biceps.strokeWidth} />
              <rect x="86" y="56" width="10" height="32" rx="5" fill={biceps.fill} stroke={biceps.stroke} strokeWidth={biceps.strokeWidth} />
            </g>

            {/* Antebraços */}
            <rect x="22" y="90" width="8" height="30" rx="4" fill="#132442" stroke="#243B64" strokeWidth="0.8" />
            <rect x="90" y="90" width="8" height="30" rx="4" fill="#132442" stroke="#243B64" strokeWidth="0.8" />

            {/* Abdômen / Core */}
            <g data-muscle="core" data-intensity={core.intensity}>
              <rect x="44" y="71" width="32" height="42" rx="8" fill={core.fill} stroke={core.stroke} strokeWidth={core.strokeWidth} />
              <line x1="60" y1="73" x2="60" y2="111" stroke="#050E1E" strokeWidth="1" opacity="0.5" />
              <line x1="46" y1="84" x2="74" y2="84" stroke="#050E1E" strokeWidth="1" opacity="0.5" />
              <line x1="46" y1="96" x2="74" y2="96" stroke="#050E1E" strokeWidth="1" opacity="0.5" />
            </g>

            {/* Quadríceps */}
            <g data-muscle="quadriceps" data-intensity={quads.intensity}>
              <path d="M43 116 L58 116 L56 168 L42 168 Z" fill={quads.fill} stroke={quads.stroke} strokeWidth={quads.strokeWidth} />
              <path d="M62 116 L77 116 L78 168 L64 168 Z" fill={quads.fill} stroke={quads.stroke} strokeWidth={quads.strokeWidth} />
            </g>

            {/* Panturrilhas (Frontal) */}
            <g data-muscle="calves" data-intensity={calves.intensity}>
              <rect x="44" y="172" width="11" height="42" rx="5" fill={calves.fill} stroke={calves.stroke} strokeWidth={calves.strokeWidth} />
              <rect x="65" y="172" width="11" height="42" rx="5" fill={calves.fill} stroke={calves.stroke} strokeWidth={calves.strokeWidth} />
            </g>
          </svg>
        </div>

        {/* VISÃO POSTERIOR (COSTAS) */}
        <div className="flex flex-col items-center rounded-xl border border-[#13284D] bg-[#050E1E] py-2.5">
          <span className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Costas
          </span>
          <svg
            viewBox="0 0 120 230"
            className={compact ? 'h-40 w-auto' : 'h-48 w-auto'}
            role="img"
            aria-label="Mapa muscular posterior do corpo humano"
          >
            {/* Cabeça e pescoço */}
            <circle cx="60" cy="20" r="12" fill="#132442" stroke="#2C4675" strokeWidth="1" />
            <rect x="54" y="32" width="12" height="9" rx="3" fill="#132442" />

            {/* Ombros (Posterior) */}
            <g data-muscle="shoulders" data-intensity={shoulders.intensity}>
              <ellipse cx="34" cy="48" rx="9" ry="8" fill={shoulders.fill} stroke={shoulders.stroke} strokeWidth={shoulders.strokeWidth} />
              <ellipse cx="86" cy="48" rx="9" ry="8" fill={shoulders.fill} stroke={shoulders.stroke} strokeWidth={shoulders.strokeWidth} />
            </g>

            {/* Costas / Dorsal */}
            <g data-muscle="back" data-intensity={back.intensity}>
              <path d="M40 43 L80 43 L74 96 L46 96 Z" fill={back.fill} stroke={back.stroke} strokeWidth={back.strokeWidth} />
              <line x1="60" y1="45" x2="60" y2="95" stroke="#050E1E" strokeWidth="1.2" opacity="0.5" />
            </g>

            {/* Tríceps */}
            <g data-muscle="triceps" data-intensity={triceps.intensity}>
              <rect x="24" y="56" width="10" height="32" rx="5" fill={triceps.fill} stroke={triceps.stroke} strokeWidth={triceps.strokeWidth} />
              <rect x="86" y="56" width="10" height="32" rx="5" fill={triceps.fill} stroke={triceps.stroke} strokeWidth={triceps.strokeWidth} />
            </g>

            {/* Antebraços */}
            <rect x="22" y="90" width="8" height="30" rx="4" fill="#132442" stroke="#243B64" strokeWidth="0.8" />
            <rect x="90" y="90" width="8" height="30" rx="4" fill="#132442" stroke="#243B64" strokeWidth="0.8" />

            {/* Glúteos */}
            <g data-muscle="glutes" data-intensity={glutes.intensity}>
              <ellipse cx="51" cy="112" rx="11" ry="11" fill={glutes.fill} stroke={glutes.stroke} strokeWidth={glutes.strokeWidth} />
              <ellipse cx="69" cy="112" rx="11" ry="11" fill={glutes.fill} stroke={glutes.stroke} strokeWidth={glutes.strokeWidth} />
            </g>

            {/* Posteriores de Coxa */}
            <g data-muscle="hamstrings" data-intensity={hamstrings.intensity}>
              <path d="M42 124 L58 124 L56 168 L43 168 Z" fill={hamstrings.fill} stroke={hamstrings.stroke} strokeWidth={hamstrings.strokeWidth} />
              <path d="M62 124 L78 124 L77 168 L64 168 Z" fill={hamstrings.fill} stroke={hamstrings.stroke} strokeWidth={hamstrings.strokeWidth} />
            </g>

            {/* Panturrilhas (Posterior) */}
            <g data-muscle="calves" data-intensity={calves.intensity}>
              <ellipse cx="49" cy="192" rx="6.5" ry="20" fill={calves.fill} stroke={calves.stroke} strokeWidth={calves.strokeWidth} />
              <ellipse cx="71" cy="192" rx="6.5" ry="20" fill={calves.fill} stroke={calves.stroke} strokeWidth={calves.strokeWidth} />
            </g>
          </svg>
        </div>
      </div>

      {/* Badges dos músculos ativados em português */}
      {allActivated.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {allActivated.map(({ key, level }) => (
            <span
              key={key}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                level === 'primary'
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100'
                  : 'border-blue-400/40 bg-blue-500/15 text-blue-200'
              }`}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: level === 'primary' ? PRIMARY_FILL : SECONDARY_FILL,
                }}
              />
              {MUSCLE_LABELS_PT[key]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
