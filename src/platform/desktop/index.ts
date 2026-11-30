import { createBrowserStorage } from '../shared/browserStorage';
import type { FullscreenSupport, Platform } from '../types';
import type { DesktopBridge } from './bridge';

/**
 * Desktop (Electron) platform. Native features come from the preload bridge;
 * settings and records use the window's localStorage, which Electron keeps in
 * the app's user-data folder, so they survive restarts and updates.
 */
const bridge: DesktopBridge | undefined = window.prismfallDesktop;

const fullscreen: FullscreenSupport | undefined = bridge && {
  isActive: () => bridge.isFullscreen(),
  toggle: () => bridge.toggleFullscreen(),
  onChange: (listener) => bridge.onFullscreenChange(listener),
};

const platform: Platform = {
  id: 'desktop',
  label: 'Desktop',
  version: __APP_VERSION__,
  storage: createBrowserStorage(),
  fullscreen,
  quit: bridge ? () => bridge.quit() : undefined,
  init() {
    if (!bridge) console.warn('Prismfall: desktop bridge missing — running without native features.');
  },
};

export default platform;
