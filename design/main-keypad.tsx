import { createRoot } from 'react-dom/client';
import '../src/styles/tokens.css';
import '../src/components/ui/ui.css';
import { Keypad } from './Keypad';
import './base.css';
import './keypad.css';

const params = new URLSearchParams(window.location.search);
// ?slow stretches every duration five times, to look at each step. Review only.
if (params.has('slow')) {
  for (const [name, ms] of Object.entries({ press: 750, enter: 1000, sheet: 1200, roll: 1100 })) {
    document.documentElement.style.setProperty(`--dur-${name}`, `${ms}ms`);
  }
}
// iPhone Safari shows the pressed state only when something listens for touches.
document.addEventListener('touchstart', () => undefined, { passive: true });

createRoot(document.getElementById('root')!).render(<Keypad />);
