export type Route =
  | { page: 'home' }
  | { page: 'workshop' }
  | { page: 'grown-ups' }
  | { page: 'game'; slug: string }
  /** Exists only in development and in the demo. */
  | { page: 'dev' }
  | { page: 'not-found' };

/** Reads an address. The slash at the end does not matter. */
export function parsePath(path: string): Route {
  const parts = path.split('/').filter(Boolean);
  const [first, slug] = parts;
  if (parts.length === 0) return { page: 'home' };
  if (parts.length === 1 && (first === 'workshop' || first === 'grown-ups' || first === 'dev')) return { page: first };
  if (parts.length === 2 && first === 'games' && /^[a-z][a-z0-9-]*$/.test(slug!)) return { page: 'game', slug: slug! };
  return { page: 'not-found' };
}

export function pathOf(route: Exclude<Route, { page: 'not-found' }>): string {
  switch (route.page) {
    case 'home':
      return '/';
    case 'game':
      return `/games/${route.slug}/`;
    default:
      return `/${route.page}/`;
  }
}
