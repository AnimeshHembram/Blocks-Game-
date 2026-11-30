import { useEffect, useState } from 'react';
import type { Screen } from '../App';
import { FallingBackdrop } from '../components/FallingBackdrop';
import { Logo } from '../components/Logo';
import type { Records } from '../game/storage';
import { onInstallAvailability, promptInstall } from '../pwa';

interface Props {
  records: Records;
  onNavigate: (screen: Screen) => void;
}

export function MainMenu({ records, onNavigate }: Props) {
  const [canInstall, setCanInstall] = useState(false);
  useEffect(() => onInstallAvailability(setCanInstall), []);

  // Enter starts a game straight from the menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' && document.activeElement === document.body) onNavigate('game');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onNavigate]);

  return (
    <main className="screen menu">
      <FallingBackdrop />
      <div className="menu-card">
        <Logo />
        <p className="tagline">Stack the light. Clear the lines.</p>

        <div className="best-chip" aria-label="Best score">
          <span className="best-chip-label">Best</span>
          <span className="best-chip-value">{records.bestScore.toLocaleString()}</span>
        </div>

        <nav className="menu-actions">
          <button className="btn btn-primary btn-lg" onClick={() => onNavigate('game')} autoFocus>
            <PlayIcon /> Play
          </button>
          <button className="btn btn-ghost" onClick={() => onNavigate('howto')}>
            How to Play
          </button>
          <button className="btn btn-ghost" onClick={() => onNavigate('settings')}>
            Settings
          </button>
          {canInstall && (
            <button className="btn btn-ghost btn-install" onClick={() => void promptInstall()}>
              Install App
            </button>
          )}
        </nav>

        {records.gamesPlayed > 0 && (
          <dl className="menu-records">
            <div>
              <dt>Games</dt>
              <dd>{records.gamesPlayed}</dd>
            </div>
            <div>
              <dt>Most lines</dt>
              <dd>{records.bestLines}</dd>
            </div>
            <div>
              <dt>Top level</dt>
              <dd>{records.bestLevel}</dd>
            </div>
          </dl>
        )}
      </div>
      <p className="menu-hint">Press Enter to play</p>
    </main>
  );
}

function PlayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" fill="currentColor" />
    </svg>
  );
}
