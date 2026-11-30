import type { GameResult } from '../screens/GameScreen';

interface PauseProps {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
}

export function PauseOverlay({ onResume, onRestart, onMenu }: PauseProps) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="pause-title">
      <div className="overlay-card">
        <h2 id="pause-title" className="overlay-title">Paused</h2>
        <div className="overlay-actions">
          <button className="btn btn-primary btn-block" onClick={onResume} autoFocus>
            Resume
          </button>
          <button className="btn btn-ghost btn-block" onClick={onRestart}>
            Restart
          </button>
          <button className="btn btn-ghost btn-block" onClick={onMenu}>
            Main Menu
          </button>
        </div>
        <p className="overlay-hint">Press P or Esc to resume</p>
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
  return (
    <div className="overlay overlay-gameover" role="dialog" aria-modal="true" aria-labelledby="over-title">
      <div className="overlay-card">
        <h2 id="over-title" className="overlay-title">Game Over</h2>
        {newBest && <div className="new-best">New best score!</div>}
        <div className="final-score">
          <span className="stat-label">Final score</span>
          <span className="final-score-value">{stats.score.toLocaleString()}</span>
        </div>
        <dl className="final-stats">
          <div>
            <dt>Best</dt>
            <dd>{best.toLocaleString()}</dd>
          </div>
          <div>
            <dt>Lines</dt>
            <dd>{stats.lines}</dd>
          </div>
          <div>
            <dt>Level</dt>
            <dd>{stats.level}</dd>
          </div>
        </dl>
        <div className="overlay-actions">
          <button className="btn btn-primary btn-block" onClick={onPlayAgain} autoFocus>
            Play Again
          </button>
          <button className="btn btn-ghost btn-block" onClick={onMenu}>
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
