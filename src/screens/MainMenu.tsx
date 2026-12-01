import { useEffect, useState } from 'react';
import type { Screen } from '../App';
import { ThemeLogo } from '../components/ThemeLogo';
import type { Records } from '../game/storage';
import { usePlatform } from '../platform/PlatformContext';
import { formatNumber } from '../themes';
import { useTheme } from '../themes/ThemeContext';

interface Props {
  records: Records;
  onNavigate: (screen: Screen) => void;
}

export function MainMenu({ records, onNavigate }: Props) {
  const platform = usePlatform();
  const { theme } = useTheme();
  const [canInstall, setCanInstall] = useState(false);
  useEffect(() => platform.install?.onAvailability(setCanInstall), [platform]);

  return (
    <main className="screen menu">
      <ThemeLogo />

      <p className="menu-best">
        <span className="menu-best-label">Best</span>
        <span className="menu-best-value num">{formatNumber(theme.id, records.bestScore)}</span>
      </p>

      <nav className="menu-list" aria-label="Main menu">
        <button className="menu-item menu-item-primary" data-nav onClick={() => onNavigate('game')} autoFocus>
          Play
        </button>
        <button className="menu-item" data-nav onClick={() => onNavigate('howto')}>
          How to play
        </button>
        <button className="menu-item" data-nav onClick={() => onNavigate('settings')}>
          Settings
        </button>
        {canInstall && (
          <button className="menu-item" data-nav onClick={() => void platform.install?.prompt()}>
            Install app
          </button>
        )}
        {platform.quit && (
          <button className="menu-item" data-nav onClick={platform.quit}>
            Quit
          </button>
        )}
      </nav>

      {records.gamesPlayed > 0 && (
        <p className="menu-records">
          {records.gamesPlayed} {records.gamesPlayed === 1 ? 'game' : 'games'}, best run {records.bestLines} lines to level{' '}
          {records.bestLevel}
        </p>
      )}

      <p className="menu-version">
        Version {platform.version}, {platform.label.toLowerCase()}
      </p>
    </main>
  );
}
