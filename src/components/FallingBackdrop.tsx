import { useMemo } from 'react';
import { PIECE_COLORS } from '../game/constants';

/** Slow, translucent blocks drifting down behind the menu. Pure CSS animation. */
export function FallingBackdrop() {
  const blocks = useMemo(() => {
    const colors = Object.values(PIECE_COLORS);
    return Array.from({ length: 14 }, (_, i) => ({
      left: `${(i * 7.3 + (i % 3) * 11) % 100}%`,
      size: 14 + ((i * 13) % 26),
      duration: 14 + ((i * 7) % 12),
      delay: -((i * 3.7) % 20),
      color: colors[i % colors.length],
    }));
  }, []);

  return (
    <div className="falling-backdrop" aria-hidden="true">
      {blocks.map((b, i) => (
        <span
          key={i}
          style={{
            left: b.left,
            width: b.size,
            height: b.size,
            animationDuration: `${b.duration}s`,
            animationDelay: `${b.delay}s`,
            background: b.color,
            boxShadow: `0 0 ${b.size}px ${b.color}`,
          }}
        />
      ))}
    </div>
  );
}
