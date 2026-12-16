import { createRoot } from 'react-dom/client';
import { Keypad } from './Keypad';
import './base.css';
import './grey.css';

createRoot(document.getElementById('root')!).render(<Keypad />);
