import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { games } from '../games/registry';
import { App } from './App';
import { keepOffline } from './offline';
import '../ui/tokens.css';

async function start(): Promise<void> {
  // The build for the site drops this branch, and with it everything in src/dev.
  const dev = import.meta.env.DEV || import.meta.env.MODE === 'demo' ? await import('../dev') : null;
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App games={dev ? [...games, ...dev.games] : games} DevPage={dev?.DevPage} DevTool={dev?.EarnKroner} />
    </StrictMode>,
  );
}

void start();
// Later, so that fetching all of the app does not slow down the first page.
if (import.meta.env.MODE === 'production') window.setTimeout(keepOffline, 3000);
