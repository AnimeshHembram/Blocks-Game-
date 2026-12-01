import type { GameResult } from '../screens/GameScreen';
import { formatNumber } from '../themes';
import { useTheme } from '../themes/ThemeContext';

interface PauseProps {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

export function PauseOverlay({ onResume, onRestart, onMenu }: PauseProps) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div className="overlay-card">
        <h2 id="pause-title" className="overlay-title">
          Paused
        </h2>
        <div className="overlay-actions">
          <button className="menu-item menu-item-primary" data-nav onClick={onResume} autoFocus>
            Resume
          </button>
          <button className="menu-item" data-nav onClick={onRestart}>
            Restart
          </button>
          <button className="menu-item" data-nav onClick={onMenu}>
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverProps {
  result: GameResult;
  onPlayAgain: () => void;
  onMenu: () => void;
}

export function GameOverOverlay({ result, onPlayAgain, onMenu }: GameOverProps) {
  const { stats, newBest, best } = result;
  const { theme } = useTheme();
  return (
    <div className="overlay overlay-over" role="dialog" aria-modal="true" aria-labelledby="over-title">
      <div className="overlay-card">
        <h2 id="over-title" className="overlay-title">
          Game over
        </h2>
        <p className="overlay-score num">{formatNumber(theme.id, stats.score)}</p>
        <p className="overlay-detail">
          {newBest ? 'New best score.' : `Best: ${formatNumber(theme.id, best)}.`} {stats.lines} lines, level {stats.level}.
        </p>
        <div className="overlay-actions">
          <button className="menu-item menu-item-primary" data-nav onClick={onPlayAgain} autoFocus>
            Play again
          </button>
          <button className="menu-item" data-nav onClick={onMenu}>
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}
