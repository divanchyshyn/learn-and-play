import { useEffect } from 'react';
import { progress } from '../progress';

/** Seconds between each time it is saved. It is also saved when the page goes out of sight. */
const EVERY = 60;

/** Counts the time the page is in sight, for the page for adults. It is never shown to the player, and gives nothing. */
export function useTimeInSight(): void {
  useEffect(() => {
    let since = performance.now();
    let counting = document.visibilityState === 'visible';
    const save = () => {
      const now = performance.now();
      const seconds = counting ? Math.floor((now - since) / 1000) : 0;
      // What is left of a second counts next time. A device that slept with the page open has not been used.
      since = counting ? since + seconds * 1000 : now;
      if (seconds <= 2 * EVERY) progress.spend(seconds);
    };
    const look = () => {
      save();
      counting = document.visibilityState === 'visible';
      since = performance.now();
    };
    const timer = setInterval(save, EVERY * 1000);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('pagehide', save);
    return () => {
      save();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('pagehide', save);
    };
  }, []);
}
