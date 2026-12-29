const BELOW_TWENTY = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** Whole numbers from 0 to 9999 in words, for reading aloud. Anything else comes back as digits. */
export function englishNumber(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 9999) return String(n);
  if (n < 20) return BELOW_TWENTY[n]!;
  if (n < 100) return TENS[Math.floor(n / 10)]! + (n % 10 ? `-${BELOW_TWENTY[n % 10]!}` : '');
  const [size, word] = n < 1000 ? ([100, 'hundred'] as const) : ([1000, 'thousand'] as const);
  const head = `${englishNumber(Math.floor(n / size))} ${word}`;
  const rest = n % size;
  if (rest === 0) return head;
  return `${head} ${rest < 100 ? 'and ' : ''}${englishNumber(rest)}`;
}
