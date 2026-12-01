import type { ReactNode } from 'react';
import { KeyButton } from '../../components/KeyButton';

/**
 * The Pocket: an imaginary handheld. Every screen of the game appears on its
 * LCD, and its buttons are real controls — tap them on a phone, click them on
 * a computer, or use the keyboard.
 */
export function PocketFrame({ children }: { children: ReactNode }) {
  return (
    <div className="pocket-stage">
      <div className="pocket-device">
        <div className="pocket-bezel">
          <span className="pocket-led" aria-hidden="true" />
          <div className="pocket-lcd">{children}</div>
        </div>

        <div className="pocket-brand" aria-hidden="true">
          prismfall <span>pocket</span>
        </div>

        <div className="pocket-dpad" role="group" aria-label="Direction pad">
          <KeyButton code="ArrowUp" label="Up (rotate)" className="dpad-up" />
          <KeyButton code="ArrowLeft" label="Left" className="dpad-left" />
          <KeyButton code="ArrowRight" label="Right" className="dpad-right" />
          <KeyButton code="ArrowDown" label="Down (soft drop)" className="dpad-down" />
          <span className="dpad-hub" aria-hidden="true" />
        </div>

        <div className="pocket-ab" role="group" aria-label="Action buttons">
          <div className="pocket-ab-key">
            <KeyButton code="Space" label="B (drop / back)" className="ab-btn" />
            <span aria-hidden="true">B</span>
          </div>
          <div className="pocket-ab-key">
            <KeyButton code="KeyX" label="A (rotate / select)" className="ab-btn" />
            <span aria-hidden="true">A</span>
          </div>
        </div>

        <div className="pocket-meta" role="group" aria-label="Menu buttons">
          <div className="pocket-meta-key">
            <KeyButton code="Escape" label="Back" className="meta-btn" />
            <span aria-hidden="true">back</span>
          </div>
          <div className="pocket-meta-key">
            <KeyButton code="KeyP" label="Start (pause)" className="meta-btn" />
            <span aria-hidden="true">start</span>
          </div>
        </div>

        <div className="pocket-speaker" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      </div>

      <aside className="pocket-keycard" aria-label="Keyboard controls">
        <p>Keyboard</p>
        <dl>
          <dt>← →</dt>
          <dd>move</dd>
          <dt>↑ or X</dt>
          <dd>rotate</dd>
          <dt>Z</dt>
          <dd>rotate back</dd>
          <dt>↓</dt>
          <dd>soft drop</dd>
          <dt>Space</dt>
          <dd>drop</dd>
          <dt>P / Esc</dt>
          <dd>pause</dd>
        </dl>
      </aside>
    </div>
  );
}
