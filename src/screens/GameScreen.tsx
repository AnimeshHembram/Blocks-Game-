import { useCallback, useEffect, useRef, useState } from 'react';
import { NextPreview } from '../components/NextPreview';
import { GameOverOverlay, PauseOverlay } from '../components/Overlays';
import { sound } from '../game/audio';
import { GameController } from '../game/controller';
import { recordGame, type Records, type Settings } from '../game/storage';
import type { GameStats, GameStatus, PieceType } from '../game/types';
import { formatNumber } from '../themes';
import { useTheme } from '../themes/ThemeContext';

interface Props {
  settings: Settings;
  records: Records;
  onRecords: (records: Records) => void;
  onExit: () => void;
}

export interface GameResult {
  stats: GameStats;
  newBest: boolean;
  best: number;
}

export function GameScreen({ settings, records, onRecords, onExit }: Props) {
  const { theme, skin } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<GameController | null>(null);

  const [stats, setStats] = useState<GameStats>({ score: 0, lines: 0, level: settings.startLevel });
  const [queue, setQueue] = useState<PieceType[]>([]);
  const [status, setStatus] = useState<GameStatus>('ready');
  const [result, setResult] = useState<GameResult | null>(null);

  // Keep latest callbacks reachable from the long-lived engine listener.
  const onRecordsRef = useRef(onRecords);
  onRecordsRef.current = onRecords;

  // Create the controller once. Gameplay never goes through React state —
  // only the text around the board (score, level, next piece, status) does.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const frame = frameRef.current!;
    const ctrl = new GameController(
      canvas,
      { ghost: settings.ghost, particles: settings.particles, grid: settings.grid, startLevel: settings.startLevel },
      skin
    );
    ctrlRef.current = ctrl;
    if (import.meta.env.DEV) (window as unknown as { __prismfall?: GameController }).__prismfall = ctrl;

    let fanfare: ReturnType<typeof setTimeout> | undefined;
    const off = ctrl.on((e) => {
      switch (e.type) {
        case 'stats':
          setStats(e.stats);
          break;
        case 'spawn':
          setQueue(e.queue);
          break;
        case 'status':
          setStatus(e.status);
          break;
        case 'gameover': {
          const { records: updated, newBest } = recordGame(e.stats);
          onRecordsRef.current(updated);
          setResult({ stats: e.stats, newBest, best: updated.bestScore });
          // A new record gets a fanfare once the game-over tune has finished.
          if (newBest && e.stats.score > 0) fanfare = setTimeout(() => sound.play('newBest'), 1900);
          break;
        }
        default:
          break;
      }
    });

    const fit = () => {
      const r = wrap.getBoundingClientRect();
      const s = getComputedStyle(frame);
      const bx = parseFloat(s.borderLeftWidth) + parseFloat(s.borderRightWidth) + parseFloat(s.paddingLeft) + parseFloat(s.paddingRight);
      const by = parseFloat(s.borderTopWidth) + parseFloat(s.borderBottomWidth) + parseFloat(s.paddingTop) + parseFloat(s.paddingBottom);
      ctrl.renderer.resize(r.width - bx, r.height - by);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    fit();
    // Canvas text uses the theme's font; redraw sizes once it has loaded.
    void document.fonts?.ready.then(fit);
    (document.activeElement as HTMLElement | null)?.blur();
    ctrl.start(settings.startLevel);

    return () => {
      clearTimeout(fanfare);
      off();
      ro.disconnect();
      ctrl.dispose();
      ctrlRef.current = null;
    };
    // The controller lives for the whole screen; the skin can't change while it's open.
  }, []);

  useEffect(() => {
    ctrlRef.current?.renderer.setOptions({ ghost: settings.ghost, particles: settings.particles, grid: settings.grid });
  }, [settings.ghost, settings.particles, settings.grid]);

  const restart = useCallback(() => {
    setResult(null);
    (document.activeElement as HTMLElement | null)?.blur();
    ctrlRef.current?.start(settings.startLevel);
  }, [settings.startLevel]);

  const best = Math.max(records.bestScore, stats.score);

  return (
    <main className={`screen game status-${status}`}>
      <div className="game-board" ref={wrapRef}>
        <div className="board-frame" ref={frameRef}>
          <canvas ref={canvasRef} className="board-canvas" aria-label="Game board" role="img" />
        </div>
      </div>

      <aside className="game-info" aria-label="Score and next block">
        <div className="info-score">
          <span className="info-label">Score</span>
          <span className="info-value num" aria-live="off">
            {formatNumber(theme.id, stats.score)}
          </span>
        </div>

        <div className="info-next">
          <span className="info-label">Next</span>
          <NextPreview queue={queue} size={theme.id === 'pocket' ? 56 : 76} />
        </div>

        <dl className="info-small">
          <div>
            <dt>Level</dt>
            <dd className="num">{stats.level}</dd>
          </div>
          <div>
            <dt>Lines</dt>
            <dd className="num">{stats.lines}</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd className="num">{formatNumber(theme.id, best)}</dd>
          </div>
        </dl>

        <button className="game-pause" onClick={() => ctrlRef.current?.pause()} disabled={status !== 'playing'}>
          Pause
        </button>
      </aside>

      {status === 'paused' && <PauseOverlay onResume={() => ctrlRef.current?.resume()} onRestart={restart} onMenu={onExit} />}
      {status === 'over' && result && <GameOverOverlay result={result} onPlayAgain={restart} onMenu={onExit} />}
    </main>
  );
}
