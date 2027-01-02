import { useSyncExternalStore } from 'react';
import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { parsePath, pathOf } from './route';
import type { Route } from './route';

type Known = Exclude<Route, { page: 'not-found' }>;

/**
 * The demo is one file that may be opened from anywhere, so its address means
 * nothing and cannot be changed. There the page is only remembered here. It
 * can start at another one, as in `index.html#/games/example/`.
 */
const inAddress = import.meta.env.MODE !== 'demo';

let path = inAddress ? window.location.pathname : window.location.hash.slice(1) || '/';
let route = parsePath(path);
const listeners = new Set<() => void>();
let load: (() => void) | null = null;

/** The next page is loaded from the start instead, because a new version is ready. */
export function loadNextPage(how: () => void): void {
  load = how;
}

function show(next: string): void {
  if (next === path) return;
  // The address is the new one already.
  if (load) return load();
  path = next;
  route = parsePath(next);
  listeners.forEach((listener) => listener());
}

if (inAddress) window.addEventListener('popstate', () => show(window.location.pathname));

export function navigate(to: Known): void {
  const next = pathOf(to);
  if (next === path) return;
  if (inAddress) window.history.pushState(null, '', next);
  show(next);
  window.scrollTo?.(0, 0);
}

/** Another page in the place of this one, which cannot be shown. Going back does not lead here again. */
export function redirect(to: Known): void {
  const next = pathOf(to);
  if (inAddress) window.history.replaceState(null, '', next);
  show(next);
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => route,
  );
}

/** A link inside the app. It is a real link, so opening it in a new tab works. */
export function Link({ to, onClick, ...rest }: { to: Known } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const follow = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  };
  return <a href={pathOf(to)} onClick={follow} {...rest} />;
}
