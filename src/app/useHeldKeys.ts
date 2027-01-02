import { useEffect } from 'react';

/**
 * Enter that is held down presses a button again and again, and then the button that takes the focus after it. An answer would
 * spend both tries, and the message after a job would be gone before it was seen. So it is one press, as with the space bar.
 */
export function useHeldKeys(): void {
  useEffect(() => {
    const look = (event: KeyboardEvent) => event.repeat && event.key === 'Enter' && event.preventDefault();
    window.addEventListener('keydown', look, { capture: true });
    return () => window.removeEventListener('keydown', look, { capture: true });
  }, []);
}
