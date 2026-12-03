import { useEffect, useState, type KeyboardEvent } from 'react';
import type { Settings } from '../game/storage';
import { usePlatform } from '../platform/PlatformContext';
import { THEME_IDS, THEMES } from '../themes';

interface Props {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  onBack: () => void;
}

/** ← / → adjust the focused setting, from the keyboard or the D-pad. */
function onArrows(e: KeyboardEvent, step: (dir: 1 | -1) => void): void {
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
    step(e.code === 'ArrowRight' ? 1 : -1);
  }
}

export function SettingsScreen({ settings, onChange, onBack }: Props) {
  const { fullscreen } = usePlatform();
  const [isFullscreen, setIsFullscreen] = useState(() => fullscreen?.isActive() ?? false);
  useEffect(() => fullscreen?.onChange(setIsFullscreen), [fullscreen]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => e.code === 'Escape' && onBack();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  const cycleTheme = (dir: 1 | -1) => {
    const i = THEME_IDS.indexOf(settings.theme);
    onChange({ theme: THEME_IDS[(i + dir + THEME_IDS.length) % THEME_IDS.length] });
  };

  return (
    <main className="screen page">
      <header className="page-header">
        <button className="page-back" data-nav onClick={onBack} aria-label="Back to menu">
          ‹ Back
        </button>
        <h1 className="page-title">Settings</h1>
      </header>

      <div className="settings">
        <button
          className="setting"
          data-nav
          autoFocus
          onClick={() => cycleTheme(1)}
          onKeyDown={(e) => onArrows(e, cycleTheme)}
          aria-label={`Look: ${THEMES[settings.theme].name}. Press to change.`}
        >
          <span className="setting-label">Look</span>
          <span className="setting-value setting-choice">
            {THEME_IDS.map((id) => (
              <span key={id} className={id === settings.theme ? 'is-on' : ''}>
                {THEMES[id].name}
              </span>
            ))}
          </span>
        </button>

        <Toggle label="Music" checked={settings.music} onChange={(music) => onChange({ music })} />
        <Slider
          label="Music volume"
          value={Math.round(settings.musicVolume * 10)}
          min={0}
          max={10}
          disabled={!settings.music}
          onChange={(v) => onChange({ musicVolume: v / 10 })}
        />
        <Toggle label="Sound effects" checked={settings.sound} onChange={(sound) => onChange({ sound })} />
        <Slider
          label="Effects volume"
          value={Math.round(settings.volume * 10)}
          min={0}
          max={10}
          disabled={!settings.sound}
          onChange={(v) => onChange({ volume: v / 10 })}
        />
        <Toggle label="Landing guide" checked={settings.ghost} onChange={(ghost) => onChange({ ghost })} />
        <Toggle label="Extra animations" checked={settings.particles} onChange={(particles) => onChange({ particles })} />
        <Toggle label="Grid" checked={settings.grid} onChange={(grid) => onChange({ grid })} />
        {fullscreen && <Toggle label="Fullscreen" checked={isFullscreen} onChange={() => void fullscreen.toggle()} />}
        <Slider
          label="Starting level"
          value={settings.startLevel}
          min={1}
          max={15}
          showNumber
          onChange={(startLevel) => onChange({ startLevel })}
        />
      </div>

      <button className="menu-item menu-item-primary page-cta" data-nav onClick={onBack}>
        Done
      </button>
    </main>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      className="setting"
      role="switch"
      aria-checked={checked}
      data-nav
      onClick={() => onChange(!checked)}
      onKeyDown={(e) => onArrows(e, (dir) => onChange(dir === 1))}
    >
      <span className="setting-label">{label}</span>
      <span className={`setting-value setting-switch ${checked ? 'is-on' : ''}`}>
        <span className="setting-switch-text">{checked ? 'On' : 'Off'}</span>
      </span>
    </button>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  disabled,
  showNumber,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  showNumber?: boolean;
  onChange: (v: number) => void;
}) {
  const set = (v: number) => !disabled && onChange(Math.min(max, Math.max(min, v)));
  const steps = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  return (
    <div
      className={`setting ${disabled ? 'is-disabled' : ''}`}
      role="slider"
      tabIndex={0}
      data-nav
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled}
      onClick={() => set(value >= max ? min : value + 1)}
      onKeyDown={(e) => onArrows(e, (dir) => set(value + dir))}
    >
      <span className="setting-label">{label}</span>
      {showNumber ? (
        <span className="setting-value setting-stepper num">
          ‹ {value} ›
        </span>
      ) : (
        <span className="setting-value setting-bar">
          {steps.slice(1).map((s) => (
            <span key={s} className={s <= value ? 'is-on' : ''} />
          ))}
        </span>
      )}
    </div>
  );
}
