import { useEffect } from 'react';
import { sound } from '../game/audio';

const visible = (el: HTMLElement) => el.offsetParent !== null && !el.closest('[inert]');

/**
 * Lets every menu be driven like a console: ↑/↓ move between items marked
 * `data-nav`, A (X key) selects, B goes back. Works for the keyboard and for
 * the on-screen device buttons. Does nothing while a game is being played,
 * because no `data-nav` items are on screen then.
 */
export function useMenuNavigation(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const items = Array.from(document.querySelectorAll<HTMLElement>('[data-nav]')).filter(visible);
      if (items.length === 0) return;
      const active = document.activeElement as HTMLElement | null;
      const index = active ? items.indexOf(active) : -1;

      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        e.preventDefault();
        const step = e.code === 'ArrowDown' ? 1 : -1;
        const next = index === -1 ? (step === 1 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
        items[next].focus();
        items[next].scrollIntoView({ block: 'nearest' });
        sound.play('menuMove');
        return;
      }

      // A (X) or Start select. Real Enter/Space already click focused buttons natively.
      const select = e.code === 'KeyX' || (!e.isTrusted && (e.code === 'Enter' || e.code === 'KeyP'));
      if (select) {
        e.preventDefault();
        (index >= 0 ? items[index] : items[0]).click();
        return;
      }

      // The on-screen B button means "back" in menus.
      if (!e.isTrusted && e.code === 'Space') {
        e.preventDefault();
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape' }));
      }
    };
    // One cursor, like a console: moving the mouse onto an item selects it.
    // (Only real movement counts — a resting mouse mustn't steal the cursor
    // when a new menu appears under it.)
    let last: { x: number; y: number } | null = null;
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const moved = last !== null && (last.x !== e.clientX || last.y !== e.clientY);
      last = { x: e.clientX, y: e.clientY };
      if (!moved) return;
      const item = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-nav]');
      if (item && item !== document.activeElement) {
        item.focus({ preventScroll: true });
        sound.play('menuMove');
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointermove', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);
}
