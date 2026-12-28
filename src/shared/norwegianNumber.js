const BELOW_TWENTY = ['null', 'en', 'to', 'tre', 'fire', 'fem', 'seks', 'sju', 'åtte', 'ni', 'ti', 'elleve', 'tolv', 'tretten', 'fjorten', 'femten', 'seksten', 'sytten', 'atten', 'nitten'];
const TENS = { 2: 'tjue', 3: 'tretti', 4: 'førti', 5: 'femti', 6: 'seksti', 7: 'sytti', 8: 'åtti', 9: 'nitti' };

// Norwegian number names from 0 to 100, for reading numbers aloud. Modern
// school forms: sju, tjue, førti. Anything outside the range comes back as
// digits, which the speech engine reads itself.
export function norwegianNumber(value) {
  const n = Math.round(value);
  if (n < 0 || n > 100 || !Number.isInteger(n)) return String(value);
  if (n < 20) return BELOW_TWENTY[n];
  if (n === 100) return 'hundre';
  if (n % 10 === 0) return TENS[n / 10];
  return TENS[Math.floor(n / 10)] + BELOW_TWENTY[n % 10];
}
