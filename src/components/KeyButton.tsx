import type { PointerEvent, ReactNode } from 'react';

interface Props {
  /** KeyboardEvent.code this button stands in for, e.g. "ArrowLeft" or "KeyX". */
  code: string;
  label: string;
  className?: string;
  children?: ReactNode;
}

function send(type: 'keydown' | 'keyup', code: string): void {
  const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code === 'Space' ? ' ' : code;
  // Sent to the focused element so menus can react, then bubbles up to the game's listener.
  const target = document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
  target.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true }));
}

/**
 * An on-screen button that behaves exactly like pressing a key: held buttons
 * auto-repeat through the game's own input handling, and menus respond too.
 */
export function KeyButton({ code, label, className = '', children }: Props) {
  const release = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.classList.contains('is-down')) return;
    e.currentTarget.classList.remove('is-down');
    send('keyup', code);
  };
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      className={`key-btn ${className}`}
      onPointerDown={(e) => {
        e.preventDefault(); // keep focus where it is
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.classList.add('is-down');
        navigator.vibrate?.(code === 'Space' ? 12 : 5);
        send('keydown', code);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}
