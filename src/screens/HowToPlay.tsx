import { useEffect } from 'react';
import { LINE_SCORES } from '../game/constants';

interface Props {
  onBack: () => void;
  onPlay: () => void;
}

const KEYS: [string, string][] = [
  ['← →', 'Move'],
  ['↓', 'Soft drop'],
  ['Space', 'Drop'],
  ['↑ or X', 'Rotate'],
  ['Z', 'Rotate the other way'],
  ['P or Esc', 'Pause'],
];

export function HowToPlay({ onBack, onPlay }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.code === 'Escape' && onBack();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  return (
    <main className="screen page">
      <header className="page-header">
        <button className="page-back" data-nav onClick={onBack} aria-label="Back to menu" autoFocus>
          ‹ Back
        </button>
        <h1 className="page-title">How to play</h1>
      </header>

      <p className="page-lead">
        Fit the falling blocks into full rows. A full row clears and everything above it drops. Keep the stack below the
        top.
      </p>

      <section className="page-section" aria-labelledby="keys-heading">
        <h2 id="keys-heading" className="page-subtitle">Keys</h2>
        <dl className="key-list">
          {KEYS.map(([keys, label]) => (
            <div key={label}>
              <dt>{keys}</dt>
              <dd>{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="page-section" aria-labelledby="score-heading">
        <h2 id="score-heading" className="page-subtitle">Points</h2>
        <dl className="key-list">
          <div>
            <dt>1–4 rows</dt>
            <dd>
              {LINE_SCORES[1]} / {LINE_SCORES[2]} / {LINE_SCORES[3]} / {LINE_SCORES[4]} × level
            </dd>
          </div>
          <div>
            <dt>Drops</dt>
            <dd>1 per row soft, 2 per row hard</dd>
          </div>
        </dl>
        <p className="page-note">Every 10 rows the level goes up and blocks fall faster.</p>
      </section>

      <button className="menu-item menu-item-primary page-cta" data-nav onClick={onPlay}>
        Play
      </button>
    </main>
  );
}
