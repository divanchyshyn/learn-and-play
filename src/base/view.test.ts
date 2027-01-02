import { expect, it } from 'vitest';
import { games } from '../games/registry';
import { litSigns } from './places';
import { inPicture } from './view';

const FOV = 35;
const inLanguage = (language: 'nb' | 'en') => games.map(({ slug, title }) => ({ slug, title: title[language] }));

it.each([[375 / 430, 'a phone'], [375 / 330, 'a small phone'], [508 / 327, 'a phone on its side'], [1024 / 480, 'a tablet'], [1280 / 520, 'a computer']])('has both open places in the first picture, at %f: %s', (aspect) => {
  for (const places of [inLanguage('nb'), inLanguage('en')]) for (const a of places) for (const b of places) {
    if (a === b) continue;
    const signs = litSigns([a, b]);
    for (const { middle } of signs) {
      const [x, y] = inPicture(middle, signs, aspect, FOV);
      expect(Math.abs(x), `${a.slug} and ${b.slug}`).toBeLessThan(0.92);
      expect(Math.abs(y), `${a.slug} and ${b.slug}`).toBeLessThan(0.95);
    }
  }
});
