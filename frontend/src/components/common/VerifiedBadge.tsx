interface VerifiedBadgeProps {
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Selo verde de verificação (estilo verificado do Instagram — roseta/círculo verde com check branco)
 * exibido discretamente em nós e atividades confirmadas sem alterar a cor original do nó.
 */
export function VerifiedBadge({
  size = 18,
  className = '',
  title = 'Atividade confirmada',
}: VerifiedBadgeProps) {
  return (
    <span
      data-testid="verified-node-badge"
      title={title}
      aria-label={title}
      className={`inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Roseta estilo verificado em verde vivo */}
        <path
          d="M12 2.2L14.5 3.9L17.5 3.6L18.7 6.4L21.3 8L20.8 11L22.2 13.7L20.2 16L20.1 19L17.2 19.8L15.2 22.1L12.3 21.1L9.4 22.2L7.3 20L4.3 19.3L4.1 16.3L2 14.1L3.3 11.3L2.7 8.3L5.2 6.6L6.3 3.8L9.3 4L12 2.2Z"
          fill="#10B981"
          stroke="#ECFDF5"
          strokeWidth="1.2"
        />
        {/* Check branco nítido */}
        <path
          d="M8.4 12.4L10.8 14.8L15.9 9.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
