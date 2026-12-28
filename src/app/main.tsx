import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { games } from '../games/registry';
import { App } from './App';
import '../ui/tokens.css';

async function start(): Promise<void> {
  // The build for the site drops this branch, and with it everything in src/dev.
  const dev = import.meta.env.DEV || import.meta.env.MODE === 'demo' ? await import('../dev') : null;
  // Temporary, until the light is chosen: the demo opens on the two versions.
  if (dev && import.meta.env.MODE === 'demo') {
    createRoot(document.getElementById('root')!).render(<StrictMode><dev.LookPage /></StrictMode>);
    return;
  }
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App games={dev ? [...games, ...dev.games] : games} DevPage={dev?.DevPage} />
    </StrictMode>,
  );
}

void start();
