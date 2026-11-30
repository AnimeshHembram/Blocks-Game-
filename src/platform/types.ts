/**
 * The contract every place the game runs must fulfil.
 *
 * The game core (src/game) and the UI (src/screens, src/components) only talk
 * to this interface — never to browser- or desktop-specific APIs directly.
 * Each target lives in its own folder under src/platform/<target>/ and is
 * selected at build time through the `@platform` import alias.
 */

export type PlatformId = 'web' | 'desktop';

/** Synchronous key/value storage for settings and records. */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/** "Install this app" support — the PWA prompt on the web. */
export interface InstallSupport {
  /** Calls back with `true` whenever installing becomes possible, `false` when it no longer is. */
  onAvailability(listener: (available: boolean) => void): () => void;
  prompt(): Promise<void>;
}

export interface FullscreenSupport {
  isActive(): boolean;
  toggle(): Promise<void>;
  onChange(listener: (active: boolean) => void): () => void;
}

export interface Platform {
  id: PlatformId;
  /** Human-readable name shown in the UI, e.g. "Web" or "Desktop". */
  label: string;
  version: string;
  storage: KeyValueStore;
  /** Present only where the app can be installed from inside itself. */
  install?: InstallSupport;
  /** Present only where fullscreen can be controlled. */
  fullscreen?: FullscreenSupport;
  /** Present only where the app can close itself (desktop). Adds a "Quit" button. */
  quit?: () => void;
  /** One-time setup before the UI renders (service worker, window hooks, …). */
  init(): void;
}
