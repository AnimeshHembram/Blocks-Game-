import { memo, useEffect, useRef } from 'react';
import { drawPreview } from '../game/renderer';
import type { PieceType } from '../game/types';

export const NextPreview = memo(function NextPreview({ queue }: { queue: PieceType[] }) {
  const mainRef = useRef<HTMLCanvasElement>(null);
  const restRefs = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)];

  useEffect(() => {
    if (mainRef.current) drawPreview(mainRef.current, queue[0] ?? null, 84);
    restRefs.forEach((ref, i) => ref.current && drawPreview(ref.current, queue[i + 1] ?? null, 46));
  }, [queue]);

  return (
    <div className="next" aria-label={queue[0] ? `Next block: ${queue[0]}` : 'Next block'}>
      <span className="stat-label">Next</span>
      <div className="next-main" key={queue.join('')}>
        <canvas ref={mainRef} />
      </div>
      <div className="next-rest">
        {restRefs.map((ref, i) => (
          <canvas key={i} ref={ref} />
        ))}
      </div>
    </div>
  );
});
