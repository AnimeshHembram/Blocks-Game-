import { memo, useEffect, useRef } from 'react';
import type { PieceType } from '../game/types';
import { useTheme } from '../themes/ThemeContext';

export const NextPreview = memo(function NextPreview({ queue, size }: { queue: PieceType[]; size: number }) {
  const { skin } = useTheme();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (ref.current) skin.drawPreview(ref.current, queue[0] ?? null, size);
  }, [queue, size, skin]);

  return (
    <div className="next-piece" aria-label={queue[0] ? `Next block: ${queue[0]}` : 'Next block'}>
      <canvas ref={ref} />
    </div>
  );
});
