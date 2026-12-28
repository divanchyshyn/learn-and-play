let count = 0;

/**
 * A new seed every time. This is the only place chance comes from outside the
 * seeded generator. `?seed=…` in the address makes every visit the same.
 */
export function newSeed(): string {
  const fixed = new URLSearchParams(window.location.search).get('seed');
  count += 1;
  return fixed === null ? crypto.getRandomValues(new Uint32Array(2)).join('-') : `${fixed}-${count}`;
}
