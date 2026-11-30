/**
 * The small, safe API the Electron preload script (desktop/preload.cjs)
 * exposes to the game. The game never gets Node.js or Electron directly.
 */
export interface DesktopBridge {
  isFullscreen(): boolean;
  toggleFullscreen(): Promise<void>;
  onFullscreenChange(listener: (active: boolean) => void): () => void;
  quit(): void;
}

declare global {
  interface Window {
    prismfallDesktop?: DesktopBridge;
  }
}
