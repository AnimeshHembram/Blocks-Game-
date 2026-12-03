import { useCallback, useEffect, useRef, useState } from 'react';
import { useMenuNavigation } from './components/useMenuNavigation';
import { sound } from './game/audio';
import { loadRecords, loadSettings, saveSettings, type Records, type Settings } from './game/storage';
import { GameScreen } from './screens/GameScreen';
import { HowToPlay } from './screens/HowToPlay';
import { MainMenu } from './screens/MainMenu';
import { SettingsScreen } from './screens/SettingsScreen';
import { THEMES } from './themes';
import { PocketFrame } from './themes/pocket/PocketFrame';
import { ThemeProvider } from './themes/ThemeContext';
import { ToyFrame } from './themes/toy/ToyFrame';

export type Screen = 'menu' | 'howto' | 'settings' | 'game';

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [records, setRecords] = useState<Records>(loadRecords);
  const theme = THEMES[settings.theme];

  useMenuNavigation();

  useEffect(() => {
    sound.configure({ sfx: settings.sound, sfxVolume: settings.volume, music: settings.music, musicVolume: settings.musicVolume });
  }, [settings.sound, settings.volume, settings.music, settings.musicVolume]);

  // Menus have their own calmer tune; the game screen starts its own music.
  useEffect(() => {
    if (screen !== 'game') sound.setMusic('menu');
  }, [screen]);

  // Each look has its own sound and page colour.
  useEffect(() => {
    sound.setProfile(theme.id === 'pocket' ? 'chip' : 'wood');
    document.documentElement.dataset.theme = theme.id;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.backdrop);
  }, [theme]);

  // Changing the look swaps the whole frame mid-tap. The browser's click for that
  // tap would land on whatever the new layout has under the finger, so drop it.
  const firstTheme = useRef(true);
  useEffect(() => {
    if (firstTheme.current) {
      firstTheme.current = false;
      return;
    }
    const swallow = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener('click', swallow, true);
    const timer = setTimeout(() => window.removeEventListener('click', swallow, true), 400);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('click', swallow, true);
    };
  }, [theme.id]);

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
    sound.play('toggle');
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const go = useCallback((next: Screen) => {
    sound.play(next === 'menu' ? 'menuBack' : 'menuSelect');
    setScreen(next);
  }, []);

  const content = (
    <>
      {screen === 'menu' && <MainMenu records={records} onNavigate={go} />}
      {screen === 'howto' && <HowToPlay onBack={() => go('menu')} onPlay={() => go('game')} />}
      {screen === 'settings' && <SettingsScreen settings={settings} onChange={updateSettings} onBack={() => go('menu')} />}
      {screen === 'game' && (
        <GameScreen settings={settings} records={records} onRecords={setRecords} onExit={() => go('menu')} />
      )}
    </>
  );

  return (
    <ThemeProvider themeId={theme.id}>
      <div className="app">
        {theme.id === 'pocket' ? (
          <PocketFrame>{content}</PocketFrame>
        ) : (
          <ToyFrame playing={screen === 'game'}>{content}</ToyFrame>
        )}
      </div>
    </ThemeProvider>
  );
}
