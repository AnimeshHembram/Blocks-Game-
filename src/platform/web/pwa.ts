import type { InstallSupport } from '../types';

/** Registers the build-generated service worker (production, served over http/https only). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  if (!location.protocol.startsWith('http')) return; // a double-clicked file can't use service workers
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service worker registration failed:', err);
    });
  });
}

/** The browser's deferred install prompt (Chromium-based browsers). */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<(available: boolean) => void>();
const notify = (available: boolean) => listeners.forEach((l) => l(available));

/** Starts listening for the browser's install prompt. Call once, early. */
export function watchInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as InstallPromptEvent;
    notify(true);
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify(false);
  });
}

export const pwaInstall: InstallSupport = {
  onAvailability(listener) {
    listeners.add(listener);
    listener(deferredPrompt !== null);
    return () => listeners.delete(listener);
  },
  async prompt() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    notify(false);
  },
};
