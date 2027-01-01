/**
 * Makes something the first time it is asked for, and gives the same afterwards. For the parts of the world that are in
 * nearly every scene and take long to build. Freeing such a geometry only takes it off the graphics chip, so a component
 * that shows it can dispose of it as usual. Do not change what it gives.
 */
export function once<T>(make: () => T): () => T {
  let made: { it: T } | null = null;
  return () => (made ??= { it: make() }).it;
}
