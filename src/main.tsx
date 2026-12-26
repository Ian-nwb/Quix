import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { wakeUp } from './state/save.ts';
import './ui/theme.css';

const start = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
// Without the second copy the app starts with what the page itself remembers.
void wakeUp().then(start, start);
