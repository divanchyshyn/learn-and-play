const BELOW_TWENTY = [
  'null', 'en', 'to', 'tre', 'fire', 'fem', 'seks', 'sju', 'åtte', 'ni', 'ti',
  'elleve', 'tolv', 'tretten', 'fjorten', 'femten', 'seksten', 'sytten', 'atten', 'nitten',
];
const TENS = ['', '', 'tjue', 'tretti', 'førti', 'femti', 'seksti', 'sytti', 'åtti', 'nitti'];

/** Whole numbers from 0 to 9999 in words, for reading aloud. Anything else comes back as digits. */
export function norwegianNumber(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 9999) return String(n);
  if (n < 20) return BELOW_TWENTY[n]!;
  if (n < 100) return TENS[Math.floor(n / 10)]! + (n % 10 ? BELOW_TWENTY[n % 10]! : '');
  const [size, word] = n < 1000 ? ([100, 'hundre'] as const) : ([1000, 'tusen'] as const);
  const count = Math.floor(n / size);
  const rest = n % size;
  // One hundred is "hundre" alone, but "ett tusen ett hundre" inside a larger number.
  const head = count > 1 ? `${norwegianNumber(count)} ${word}` : n > 1000 ? `ett ${word}` : word;
  if (rest === 0) return head;
  if (rest < 100) return `${head} og ${norwegianNumber(rest)}`;
  return `${head} ${rest < 200 ? 'ett ' : ''}${norwegianNumber(rest)}`;
}
