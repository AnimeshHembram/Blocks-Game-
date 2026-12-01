import type { ReactNode } from 'react';
import { KeyButton } from '../../components/KeyButton';

/**
 * The toy box: a pale wall, a wooden tabletop, and big wooden buttons on
 * touch screens while a game is on.
 */
export function ToyFrame({ children, playing }: { children: ReactNode; playing: boolean }) {
  return (
    <div className={`toy-stage ${playing ? 'is-playing' : ''}`}>
      <div className="toy-table" aria-hidden="true" />
      <div className="toy-content">{children}</div>
      {playing && (
        <div className="toy-controls">
          <div className="toy-controls-group" role="group" aria-label="Movement">
            <KeyButton code="ArrowLeft" label="Move left" className="toy-key toy-left">
              <Arrow rotate={180} />
            </KeyButton>
            <KeyButton code="ArrowDown" label="Soft drop" className="toy-key toy-down">
              <Arrow rotate={90} />
            </KeyButton>
            <KeyButton code="ArrowRight" label="Move right" className="toy-key toy-right">
              <Arrow rotate={0} />
            </KeyButton>
          </div>
          <div className="toy-controls-group" role="group" aria-label="Actions">
            <KeyButton code="KeyZ" label="Rotate back" className="toy-key toy-key-sm">
              <Turn flip />
            </KeyButton>
            <KeyButton code="KeyX" label="Rotate" className="toy-key toy-key-red">
              <Turn />
            </KeyButton>
            <KeyButton code="Space" label="Drop" className="toy-key toy-key-blue">
              <Drop />
            </KeyButton>
          </div>
        </div>
      )}
    </div>
  );
}

function Arrow({ rotate }: { rotate: number }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" style={{ transform: `rotate(${rotate}deg)` }} aria-hidden="true">
      <path d="M8 4l9 8-9 8" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Turn({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" style={flip ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true">
      <path d="M19 12a7 7 0 1 1-2.1-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M19 4v5h-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Drop() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path d="M12 3v13M6 11l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 21h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
