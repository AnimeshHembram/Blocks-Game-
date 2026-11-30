import { useEffect, useState } from 'react';
import type { Settings } from '../game/storage';
import { usePlatform } from '../platform/PlatformContext';
import { BackIcon } from './HowToPlay';

interface Props {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onBack: () => void;
}

export function SettingsScreen({ settings, onChange, onBack }: Props) {
  const { fullscreen } = usePlatform();
  const [isFullscreen, setIsFullscreen] = useState(() => fullscreen?.isActive() ?? false);
  useEffect(() => fullscreen?.onChange(setIsFullscreen), [fullscreen]);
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
          <h1>Settings</h1>
        </header>

        <section className="panel-section settings-list">
          <Toggle label="Sound effects" checked={settings.sound} onChange={(sound) => onChange({ sound })} />
          <label className={`setting-row ${settings.sound ? '' : 'disabled'}`}>
            <span>Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              disabled={!settings.sound}
              onChange={(e) => onChange({ volume: Number(e.target.value) })}
              aria-label="Volume"
            />
          </label>
          <Toggle
            label="Ghost piece"
            hint="Shows where the block will land"
            checked={settings.ghost}
            onChange={(ghost) => onChange({ ghost })}
          />
          <Toggle
            label="Particle effects"
            checked={settings.particles}
            onChange={(particles) => onChange({ particles })}
          />
          <Toggle label="Grid lines" checked={settings.grid} onChange={(grid) => onChange({ grid })} />
          {fullscreen && (
            <Toggle label="Fullscreen" checked={isFullscreen} onChange={() => void fullscreen.toggle()} />
          )}
          <div className="setting-row">
            <span>
              Starting level
              <small>Higher starts faster</small>
            </span>
            <div className="stepper">
              <button
                className="icon-btn"
                aria-label="Lower starting level"
                onClick={() => onChange({ startLevel: Math.max(1, settings.startLevel - 1) })}
                disabled={settings.startLevel <= 1}
              >
                −
              </button>
              <output aria-live="polite">{settings.startLevel}</output>
              <button
                className="icon-btn"
                aria-label="Raise starting level"
                onClick={() => onChange({ startLevel: Math.min(15, settings.startLevel + 1) })}
                disabled={settings.startLevel >= 15}
              >
                +
              </button>
            </div>
          </div>
        </section>

        <button className="btn btn-primary btn-block" onClick={onBack}>
          Done
        </button>
      </div>
    </main>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="setting-row">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" className="switch" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
