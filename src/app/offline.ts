import { loadNextPage } from './router';

const HOUR = 3_600_000;

/** So long a new version gets to take over. Most need less than a second. */
const MOST_WAIT = 15_000;
let taking = false;

/**
 * Puts the waiting version in charge, and loads the page with it. Not before it is in charge: then the page would come from the old
 * version, whose files are cleared away in the same moment. A slow device needs several seconds for it, so a second press waits too.
 */
function takeOver({ waiting }: ServiceWorkerRegistration): void {
  if (taking) return;
  taking = true;
  const reload = () => window.location.reload();
  if (!waiting) return reload();
  navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
  // Not every browser says so in both ways.
  waiting.addEventListener('statechange', () => waiting.state === 'activated' && reload());
  window.setTimeout(reload, MOST_WAIT);
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

/**
 * Keeps a copy of the app for offline use. A new version is fetched in the
 * background, and takes over when the player goes to another page. Then no game
 * is interrupted, and no page mixes files from two versions. Progress is not
 * touched: it is in `localStorage`, and has its own version.
 */
export async function keepOffline(): Promise<void> {
  // Reading it can itself fail in a browser that blocks storage.
  try {
    if (!('serviceWorker' in navigator)) return;
    const kept = await navigator.serviceWorker.register('/sw.js');
    const ready = () => loadNextPage(() => takeOver(kept));
    if (kept.waiting) ready();
    kept.addEventListener('updatefound', () => {
      const coming = kept.installing;
      // The very first version replaces nothing.
      if (!kept.active) return;
      coming?.addEventListener('statechange', () => coming.state === 'installed' && ready());
    });

    // An app on the home screen can stay open for days.
    let looked = Date.now();
    const look = () => {
      if (document.visibilityState !== 'visible' || Date.now() - looked < HOUR) return;
      looked = Date.now();
      kept.update().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', look);
    window.setInterval(look, HOUR / 4);

    // Asks the browser not to clear the progress to make room. Only when installed, because some browsers ask the player.
    if (window.matchMedia('(display-mode: standalone)').matches) await navigator.storage?.persist?.();
  } catch {
    // The app works without it, as long as there is a connection.
  }
}
