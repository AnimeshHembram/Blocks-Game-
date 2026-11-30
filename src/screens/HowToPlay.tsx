import { useEffect } from 'react';
import { LINE_SCORES } from '../game/constants';

interface Props {
  onBack: () => void;
  onPlay: () => void;
}

const KEYS: [string[], string][] = [
  [['←', '→'], 'Move'],
  [['↓'], 'Soft drop'],
  [['Space'], 'Hard drop'],
  [['↑', 'X'], 'Rotate clockwise'],
  [['Z'], 'Rotate counter-clockwise'],
  [['P', 'Esc'], 'Pause'],
];

export function HowToPlay({ onBack, onPlay }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.code === 'Escape' && onBack();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  return (
    <main className="screen panel-screen">
      <div className="panel">
        <header className="panel-header">
          <button className="icon-btn" onClick={onBack} aria-label="Back to menu">
            <BackIcon />
          </button>
          <h1>How to Play</h1>
        </header>

        <section className="panel-section">
          <p className="lead">
            Blocks fall into the well one at a time. Slide and spin them so they fill complete rows — a full row
            dissolves and everything above drops down. The game ends when the stack reaches the top.
          </p>
        </section>

        <section className="panel-section">
          <h2>Keyboard</h2>
          <ul className="keys">
            {KEYS.map(([keys, label]) => (
              <li key={label}>
                <span className="keycaps">
                  {keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </span>
                <span>{label}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">On phones and tablets, use the on-screen buttons below the board.</p>
        </section>

        <section className="panel-section">
          <h2>Scoring</h2>
          <ul className="score-table">
            <li><span>1 line</span><b>{LINE_SCORES[1]} × level</b></li>
            <li><span>2 lines</span><b>{LINE_SCORES[2]} × level</b></li>
            <li><span>3 lines</span><b>{LINE_SCORES[3]} × level</b></li>
            <li><span>4 lines — Prism!</span><b>{LINE_SCORES[4]} × level</b></li>
            <li><span>Soft drop</span><b>1 per row</b></li>
            <li><span>Hard drop</span><b>2 per row</b></li>
          </ul>
          <p className="muted small">Every 10 lines raises the level and the fall speed.</p>
        </section>

        <button className="btn btn-primary btn-block" onClick={onPlay}>
          Play now
        </button>
      </div>
    </main>
  );
}

export function BackIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
