interface LogoProps {
  size?: 'lg' | 'sm';
}

/** Prismfall's original mark: a stepped cluster of glassy blocks. */
export function LogoMark({ size = 56 }: { size?: number }) {
  const blocks = [
    { x: 4, y: 4, c: '#ff4fd8' },
    { x: 24, y: 4, c: '#9d6bff' },
    { x: 24, y: 24, c: '#4f8bff' },
    { x: 44, y: 24, c: '#3ef0a0' },
    { x: 24, y: 44, c: '#ffd23f' },
  ];
  return (
    <svg width={size} height={size} viewBox="0 0 68 68" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id="lm-shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id="lm-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.4" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <g filter="url(#lm-glow)">
        {blocks.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={b.y} width="18" height="18" rx="4" fill={b.c} />
            <rect x={b.x} y={b.y} width="18" height="18" rx="4" fill="url(#lm-shine)" />
          </g>
        ))}
      </g>
    </svg>
  );
}

export function Logo({ size = 'lg' }: LogoProps) {
  return (
    <div className={`logo logo-${size}`}>
      <LogoMark size={size === 'lg' ? 64 : 34} />
      <span className="logo-word">
        PRISM<span className="logo-word-accent">FALL</span>
      </span>
    </div>
  );
}
