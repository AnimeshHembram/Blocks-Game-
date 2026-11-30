import { useCallback, useEffect, useState } from 'react';
import { sound } from './game/audio';
import { loadRecords, loadSettings, saveSettings, type Records, type Settings } from './game/storage';
import { GameScreen } from './screens/GameScreen';
import { HowToPlay } from './screens/HowToPlay';
import { MainMenu } from './screens/MainMenu';
import { SettingsScreen } from './screens/SettingsScreen';

export type Screen = 'menu' | 'howto' | 'settings' | 'game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [records, setRecords] = useState<Records>(loadRecords);

  useEffect(() => {
    sound.setEnabled(settings.sound);
    sound.setVolume(settings.volume);
  }, [settings.sound, settings.volume]);

  // Browsers only allow audio after a user gesture.
  useEffect(() => {
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const go = useCallback((next: Screen) => {
    sound.click();
    setScreen(next);
  }, []);

  return (
    <div className="app">
      <div className="backdrop" aria-hidden="true" />
      {screen === 'menu' && <MainMenu records={records} onNavigate={go} />}
      {screen === 'howto' && <HowToPlay onBack={() => go('menu')} onPlay={() => go('game')} />}
      {screen === 'settings' && (
        <SettingsScreen settings={settings} onChange={updateSettings} onBack={() => go('menu')} />
      )}
      {screen === 'game' && (
        <GameScreen
          settings={settings}
          records={records}
          onRecords={setRecords}
          onExit={() => go('menu')}
        />
      )}
    </div>
  );
}
