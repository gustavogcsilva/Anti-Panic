import { useId } from 'react';

interface RespiraLogoProps {
  size?: number;
  animated?: boolean;
  className?: string;
  showHalo?: boolean;
}

/**
 * Símbolo oficial do Respira:
 * Combina uma rede neural estilizada (nós luminosos conectados por sinapses orgânicas)
 * com um fluxo contínuo de ar / sopro (ondas fluidas de respiração guiada).
 */
export function RespiraLogo({
  size = 38,
  animated = false,
  className = '',
  showHalo = false,
}: RespiraLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `respira-bg-${uid}`;
  const airGradId = `respira-air-${uid}`;
  const nodeGradId = `respira-node-${uid}`;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${
        animated ? 'respira-logo-breathe' : ''
      } ${className}`}
      style={{ width: size, height: size }}
    >
      {showHalo && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[-6px] rounded-[30%] bg-gradient-to-tr from-[#0EA5E9]/35 via-[#2DD4BF]/30 to-[#38BDF8]/35 blur-md ${
            animated ? 'respira-halo-pulse' : ''
          }`}
        />
      )}
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Símbolo oficial do Respira: rede neural com fluxo de ar"
        className="relative block"
      >
        <defs>
          <linearGradient id={bgGradId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="52%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#0EA5E9" />
          </linearGradient>
          <linearGradient id={airGradId} x1="10" y1="36" x2="54" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="#2DD4BF" />
          </linearGradient>
          <linearGradient id={nodeGradId} x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7DD3FC" />
            <stop offset="100%" stopColor="#2DD4BF" />
          </linearGradient>
        </defs>

        {/* Base arredondada serena */}
        <rect width="64" height="64" rx="18" fill={`url(#${bgGradId})`} />
        <rect
          x="1"
          y="1"
          width="62"
          height="62"
          rx="17"
          stroke="#7DD3FC"
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />

        {/* Conexões sinápticas orgânicas da rede neural */}
        <g stroke="#7DD3FC" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round">
          <path d="M18 22 C 24 18, 28 18, 33 17" />
          <path d="M33 17 C 39 19, 43 22, 46 25" />
          <path d="M18 22 C 21 31, 24 37, 29 45" />
          <path d="M33 17 C 32 28, 31 36, 29 45" />
          <path d="M46 25 C 42 35, 36 41, 29 45" />
          <path d="M29 45 C 36 46, 42 44, 47 41" />
        </g>

        {/* Fluxo contínuo de ar / sopro atravessando os nós */}
        <path
          d="M10 35 C 18 24, 27 24, 34 32 C 40 39, 48 39, 54 29"
          stroke={`url(#${airGradId})`}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M14 42 C 22 34, 29 35, 36 40 C 42 44, 48 43, 53 37"
          stroke="#2DD4BF"
          strokeOpacity="0.78"
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Nós luminosos da rede neural */}
        <circle cx="18" cy="22" r="3.6" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.2" />
        <circle cx="33" cy="17" r="4.1" fill={`url(#${nodeGradId})`} stroke="#FFFFFF" strokeWidth="1.3" />
        <circle cx="46" cy="25" r="3.8" fill="#2DD4BF" stroke="#ECFDF5" strokeWidth="1.2" />
        <circle cx="29" cy="45" r="3.4" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.1" />
        <circle cx="47" cy="41" r="2.9" fill="#5EEAD4" stroke="#F0FDFA" strokeWidth="1" />
      </svg>
    </span>
  );
}
