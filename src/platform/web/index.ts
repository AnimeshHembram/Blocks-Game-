import type { FullscreenSupport, KeyValueStore, Platform } from '../types';
import { pwaInstall, registerServiceWorker, watchInstallPrompt } from './pwa';

/** localStorage, falling back to memory when it's blocked (some private modes). */
function createWebStorage(): KeyValueStore {
  const memory = new Map<string, string>();
  return {
    get(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return memory.get(key) ?? null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        memory.set(key, value);
      }
    },
    remove(key) {
      try {
        localStorage.removeItem(key);
      } catch {
        memory.delete(key);
      }
    },
  };
}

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
  storage: createWebStorage(),
  install: pwaInstall,
  fullscreen: createWebFullscreen(),
  init() {
    watchInstallPrompt();
    registerServiceWorker();
  },
};

export default platform;
