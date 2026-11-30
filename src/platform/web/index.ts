import { createBrowserStorage } from '../shared/browserStorage';
import type { FullscreenSupport, Platform } from '../types';
import { pwaInstall, registerServiceWorker, watchInstallPrompt } from './pwa';

function createWebFullscreen(): FullscreenSupport | undefined {
  if (!document.fullscreenEnabled) return undefined; // e.g. iPhone Safari
  return {
    isActive: () => document.fullscreenElement !== null,
    async toggle() {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        /* the browser refused (no user gesture, policy) — nothing to do */
      }
    },
    onChange(listener) {
      const handler = () => listener(document.fullscreenElement !== null);
      document.addEventListener('fullscreenchange', handler);
      return () => document.removeEventListener('fullscreenchange', handler);
    },
  };
}

const platform: Platform = {
  id: 'web',
  label: 'Web',
  version: __APP_VERSION__,
  storage: createBrowserStorage(),
  install: pwaInstall,
  fullscreen: createWebFullscreen(),
  init() {
    watchInstallPrompt();
    registerServiceWorker();
  },
};

export default platform;
