import type { PointerEvent, ReactNode } from 'react';
import type { GameController } from '../game/controller';
import type { Action } from '../game/input';

interface Props {
  getController: () => GameController | null;
}

/** On-screen buttons for touch devices. Hold left/right/down to repeat. */
export function TouchControls({ getController }: Props) {
  const bind = (action: Action) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.add('pressed');
      navigator.vibrate?.(action === 'hardDrop' ? 14 : 6);
      getController()?.press(action);
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.classList.remove('pressed');
      getController()?.release(action);
    },
    onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.classList.remove('pressed');
      getController()?.release(action);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <>
      <div className="touch-group touch-move" aria-label="Movement controls">
        <TouchButton label="Move left" {...bind('left')}>
          <Arrow rotate={180} />
        </TouchButton>
        <TouchButton label="Soft drop" {...bind('softDrop')}>
          <Arrow rotate={90} />
        </TouchButton>
        <TouchButton label="Move right" {...bind('right')}>
          <Arrow rotate={0} />
        </TouchButton>
      </div>
      <div className="touch-group touch-action" aria-label="Action controls">
        <TouchButton label="Rotate counter-clockwise" small {...bind('rotateCCW')}>
          <RotateIcon flip />
        </TouchButton>
        <TouchButton label="Rotate clockwise" accent {...bind('rotateCW')}>
          <RotateIcon />
        </TouchButton>
        <TouchButton label="Hard drop" accent {...bind('hardDrop')}>
          <DropIcon />
        </TouchButton>
      </div>
    </>
  );
}

function TouchButton({
  label,
  children,
  small,
  accent,
  ...handlers
}: {
  label: string;
  children: ReactNode;
  small?: boolean;
  accent?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`touch-btn ${small ? 'touch-btn-sm' : ''} ${accent ? 'touch-btn-accent' : ''}`}
      aria-label={label}
      tabIndex={-1}
      {...handlers}
    >
      {children}
    </button>
  );
}

function Arrow({ rotate }: { rotate: number }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" style={{ transform: `rotate(${rotate}deg)` }} aria-hidden="true">
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RotateIcon({ flip }: { flip?: boolean }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" style={flip ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.34-5.66" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M20 4v5h-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DropIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 5l6 6 6-6M6 11l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 21h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
