export type MuscleGroupId =
  | 'peito'
  | 'costas'
  | 'ombros'
  | 'bracos'
  | 'abdomen'
  | 'pernas';

export const MUSCLE_GROUP_LABELS: Record<MuscleGroupId, string> = {
  peito: 'Peitoral',
  costas: 'Costas',
  ombros: 'Ombros',
  bracos: 'Braços',
  abdomen: 'Core / Abdômen',
  pernas: 'Pernas & Glúteos',
};

interface MuscleBodyMapProps {
  activeMuscles: MuscleGroupId[];
  compact?: boolean;
  className?: string;
}

/**
 * Mapa corporal estilizado (frente + costas) em SVG leve destacando os grupos musculares trabalhados.
 */
export function MuscleBodyMap({
  activeMuscles,
  compact = false,
  className = '',
}: MuscleBodyMapProps) {
  const activeSet = new Set(activeMuscles);
  const fillFor = (group: MuscleGroupId, tone: 'primary' | 'secondary' = 'primary') => {
    if (!activeSet.has(group)) return '#1E3560';
    return tone === 'primary' ? '#10B981' : '#38BDF8';
  };
  const strokeFor = (group: MuscleGroupId) =>
    activeSet.has(group) ? '#A7F3D0' : '#334155';

  return (
    <div
      data-testid="muscle-body-map"
      className={`flex flex-col items-center gap-2 ${className}`}
    >
      <svg
        viewBox="0 0 220 156"
        className={compact ? 'h-28 w-auto' : 'h-36 w-auto sm:h-40'}
        role="img"
        aria-label={`Mapa muscular destacando: ${
          activeMuscles.length > 0
            ? activeMuscles.map((m) => MUSCLE_GROUP_LABELS[m]).join(', ')
            : 'nenhum grupo destacado'
        }`}
      >
        {/* VISTA FRONTAL (esquerda) */}
        <g transform="translate(14, 6)">
          <text
            x="40"
            y="8"
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="700"
            fill="#94A3B8"
            fontFamily="system-ui, sans-serif"
          >
            FRENTE
          </text>
          {/* Cabeça */}
          <circle cx="40" cy="22" r="8.5" fill="#0F2347" stroke="#334155" strokeWidth="1.2" />
          {/* Ombros */}
          <ellipse
            cx="24"
            cy="39"
            rx="6"
            ry="5"
            fill={fillFor('ombros', 'secondary')}
            stroke={strokeFor('ombros')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          <ellipse
            cx="56"
            cy="39"
            rx="6"
            ry="5"
            fill={fillFor('ombros', 'secondary')}
            stroke={strokeFor('ombros')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          {/* Peitoral */}
          <rect
            x="29"
            y="35"
            width="22"
            height="14"
            rx="5"
            fill={fillFor('peito')}
            stroke={strokeFor('peito')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          {/* Abdômen / Core */}
          <rect
            x="31"
            y="51"
            width="18"
            height="22"
            rx="5"
            fill={fillFor('abdomen', 'secondary')}
            stroke={strokeFor('abdomen')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          {/* Braços */}
          <rect
            x="16"
            y="45"
            width="7"
            height="28"
            rx="3.5"
            fill={fillFor('bracos')}
            stroke={strokeFor('bracos')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          <rect
            x="57"
            y="45"
            width="7"
            height="28"
            rx="3.5"
            fill={fillFor('bracos')}
            stroke={strokeFor('bracos')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          {/* Pernas */}
          <rect
            x="28"
            y="76"
            width="10"
            height="58"
            rx="5"
            fill={fillFor('pernas')}
            stroke={strokeFor('pernas')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          <rect
            x="42"
            y="76"
            width="10"
            height="58"
            rx="5"
            fill={fillFor('pernas')}
            stroke={strokeFor('pernas')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
        </g>

        {/* VISTA COSTAS (direita) */}
        <g transform="translate(124, 6)">
          <text
            x="40"
            y="8"
            textAnchor="middle"
            fontSize="7.5"
            fontWeight="700"
            fill="#94A3B8"
            fontFamily="system-ui, sans-serif"
          >
            COSTAS
          </text>
          {/* Cabeça */}
          <circle cx="40" cy="22" r="8.5" fill="#0F2347" stroke="#334155" strokeWidth="1.2" />
          {/* Ombros posteriores */}
          <ellipse
            cx="24"
            cy="39"
            rx="6"
            ry="5"
            fill={fillFor('ombros', 'secondary')}
            stroke={strokeFor('ombros')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          <ellipse
            cx="56"
            cy="39"
            rx="6"
            ry="5"
            fill={fillFor('ombros', 'secondary')}
            stroke={strokeFor('ombros')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          {/* Dorsais / Costas */}
          <path
            d="M28 35 H52 L48 68 H32 Z"
            fill={fillFor('costas')}
            stroke={strokeFor('costas')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          {/* Braços / Tríceps */}
          <rect
            x="16"
            y="45"
            width="7"
            height="28"
            rx="3.5"
            fill={fillFor('bracos')}
            stroke={strokeFor('bracos')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          <rect
            x="57"
            y="45"
            width="7"
            height="28"
            rx="3.5"
            fill={fillFor('bracos')}
            stroke={strokeFor('bracos')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          {/* Glúteos & Posteriores */}
          <rect
            x="28"
            y="72"
            width="10"
            height="62"
            rx="5"
            fill={fillFor('pernas')}
            stroke={strokeFor('pernas')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
          <rect
            x="42"
            y="72"
            width="10"
            height="62"
            rx="5"
            fill={fillFor('pernas')}
            stroke={strokeFor('pernas')}
            strokeWidth="1.2"
            className="transition-colors duration-300"
          />
        </g>
      </svg>

      {activeMuscles.length > 0 && (
        <div className="flex flex-wrap justify-center gap-1.5">
          {activeMuscles.map((muscle) => (
            <span
              key={muscle}
              className="rounded-full border border-emerald-400/35 bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-emerald-200"
            >
              {MUSCLE_GROUP_LABELS[muscle]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
