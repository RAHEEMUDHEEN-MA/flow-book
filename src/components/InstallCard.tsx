import { useState, type ReactElement } from 'react';
import { useInstall } from '../app/install';
import { Button } from './ui/Button';
import { Sheet } from './ui/Sheet';

const ShareGlyph = (): ReactElement => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 15V3.5M8.5 7 12 3.5 15.5 7" />
    <path d="M7 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1" />
  </svg>
);
const PlusGlyph = (): ReactElement => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path d="M12 8.5v7M8.5 12h7" />
  </svg>
);

/**
 * A card at the top of More that offers the app itself, not a shortcut: its icon, what you get, and one button. On
 * Safari there is no install button to press, so it shows the three taps. Nothing shows once the app is installed, or
 * where the browser can't install it.
 */
export function InstallCard(): ReactElement | null {
  const { way, install } = useInstall();
  const [steps, setSteps] = useState(false);
  if (!way) return null;
  return (
    <>
      <section className="ui-install" aria-label="Install Flow Book">
        <img className="ui-install-icon" src="/pwa-192x192.png" alt="" width="56" height="56" />
        <div className="ui-install-text">
          <h2>Use Flow Book as an app</h2>
          <p>Opens full screen from your home screen, with no browser bars. An installed app is not cleared by Safari, so your entries stay safe.</p>
        </div>
        <Button kind="primary" onClick={way === 'button' ? () => void install() : () => setSteps(true)}>
          {way === 'button' ? 'Install' : 'Show me how'}
        </Button>
      </section>
      {steps && (
        <Sheet title="Install Flow Book" onClose={() => setSteps(false)}>
          <ol className="ui-install-steps">
            <li>
              <span className="ui-install-glyph">
                <ShareGlyph />
              </span>
              <span>
                Tap <strong>Share</strong> in Safari&rsquo;s toolbar.
              </span>
            </li>
            <li>
              <span className="ui-install-glyph">
                <PlusGlyph />
              </span>
              <span>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li>
              <img className="ui-install-glyph ui-install-glyph-icon" src="/pwa-192x192.png" alt="" width="40" height="40" />
              <span>
                Tap <strong>Add</strong>. Flow Book now opens from your home screen like any other app.
              </span>
            </li>
          </ol>
          <Button block onClick={() => setSteps(false)}>
            Got it
          </Button>
        </Sheet>
      )}
    </>
  );
}
