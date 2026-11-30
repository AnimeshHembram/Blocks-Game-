import { useCallback, useEffect, useRef, useState } from 'react';
import { NextPreview } from '../components/NextPreview';
import { GameOverOverlay, PauseOverlay } from '../components/Overlays';
import { StatCard } from '../components/StatCard';
import { TouchControls } from '../components/TouchControls';
import { GameController } from '../game/controller';
import { recordGame, type Records, type Settings } from '../game/storage';
import type { GameStats, GameStatus, PieceType } from '../game/types';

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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<GameController | null>(null);

  const [stats, setStats] = useState<GameStats>({ score: 0, lines: 0, level: settings.startLevel });
  const [queue, setQueue] = useState<PieceType[]>([]);
  const [status, setStatus] = useState<GameStatus>('ready');
  const [result, setResult] = useState<GameResult | null>(null);

  // Keep latest callbacks reachable from the long-lived engine listener.
  const onRecordsRef = useRef(onRecords);
  onRecordsRef.current = onRecords;

  // Create the controller once. Gameplay never goes through React state —
  // only HUD text (score / level / next piece / status) does.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const ctrl = new GameController(canvas, {
      ghost: settings.ghost,
      particles: settings.particles,
      grid: settings.grid,
      startLevel: settings.startLevel,
    });
    ctrlRef.current = ctrl;
    if (import.meta.env.DEV) (window as unknown as { __prismfall?: GameController }).__prismfall = ctrl;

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
          break;
        }
        default:
          break;
      }
    });

    const fit = () => {
      const r = wrap.getBoundingClientRect();
      // Leave room for the frame's border and glow.
      ctrl.renderer.resize(r.width - 6, r.height - 6);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    fit();
    ctrl.start(settings.startLevel);

    return () => {
      off();
      ro.disconnect();
      ctrl.dispose();
      ctrlRef.current = null;
    };
  }, []);

  // Apply visual settings live.
  useEffect(() => {
    ctrlRef.current?.renderer.setOptions({ ghost: settings.ghost, particles: settings.particles, grid: settings.grid });
  }, [settings.ghost, settings.particles, settings.grid]);

  const restart = useCallback(() => {
    setResult(null);
    ctrlRef.current?.start(settings.startLevel);
  }, [settings.startLevel]);

  const getController = useCallback(() => ctrlRef.current, []);
  const best = Math.max(records.bestScore, stats.score);

  return (
    <main className={`screen game status-${status}`}>
      <aside className="hud hud-stats" aria-label="Score">
        <StatCard label="Score" value={stats.score} emphasis />
        <StatCard label="Best" value={best} />
        <StatCard label="Level" value={stats.level} />
        <StatCard label="Lines" value={stats.lines} />
      </aside>

      <div className="board-area" ref={wrapRef}>
        <div className="board-frame">
          <canvas ref={canvasRef} className="board-canvas" aria-label="Game board" role="img" />
        </div>
      </div>

      <aside className="hud hud-side">
        <NextPreview queue={queue} />
        <button
          className="btn btn-ghost pause-btn"
          onClick={() => ctrlRef.current?.pause()}
          aria-label="Pause"
          disabled={status !== 'playing'}
        >
          <PauseIcon />
          <span className="pause-label">Pause</span>
        </button>
      </aside>

      <TouchControls getController={getController} />

      {status === 'paused' && (
        <PauseOverlay onResume={() => ctrlRef.current?.resume()} onRestart={restart} onMenu={onExit} />
      )}
      {status === 'over' && result && <GameOverOverlay result={result} onPlayAgain={restart} onMenu={onExit} />}
    </main>
  );
}

function PauseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
      <rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor" />
    </svg>
  );
}
