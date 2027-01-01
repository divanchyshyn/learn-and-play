import { defineVehicle } from '../contract';

export default defineVehicle({
  title: { nb: 'Slepebåten', en: 'The tugboat' },
  words: {
    bare: { nb: 'Bare skroget.', en: 'Just the hull.' },
    launch: { nb: 'Sjøsett', en: 'Launch' },
    leaving: { nb: 'Slepebåten går ut.', en: 'The tugboat heads out.' },
    launched: { nb: 'Slepebåten flyter.', en: 'The tugboat is afloat.' },
  },
  paint: 'blue',
  order: 10,
  drives: {
    name: { nb: 'Diesel', en: 'Diesel' },
    unit: { one: { nb: 'liter', en: 'litre' }, many: { nb: 'liter', en: 'litres' } },
    empty: { nb: 'Tanken er tom.', en: 'The tank is empty.' },
    home: { nb: 'Slep meg hjem', en: 'Tow me home' },
    engine: 'diesel',
    places: ['lighthouse', 'seals', 'wreck', 'barge', 'town', 'village', 'ferry', 'farm', 'cabin'],
  },
  parts: [
    {
      id: 'engine',
      name: { nb: 'Motor', en: 'Engine' },
      done: { nb: 'Motoren er på plass.', en: 'The engine is in place.' },
      pieces: { name: { nb: 'sylindere', en: 'cylinders' }, counts: [6, 8] },
    },
    {
      id: 'propeller',
      name: { nb: 'Propell', en: 'Propeller' },
      done: { nb: 'Propellen er på plass.', en: 'The propeller is in place.' },
      pieces: { name: { nb: 'propellblader', en: 'propeller blades' }, counts: [4] },
    },
    {
      id: 'rudder',
      name: { nb: 'Ror', en: 'Rudder' },
      done: { nb: 'Roret er på plass.', en: 'The rudder is in place.' },
      pieces: { name: { nb: 'bolter', en: 'bolts' }, counts: [4, 6, 8] },
    },
    {
      id: 'bollards',
      name: { nb: 'Pullerter', en: 'Bollards' },
      done: { nb: 'Pullertene er på plass.', en: 'The bollards are in place.' },
      pieces: { name: { nb: 'pullerter', en: 'bollards' }, counts: [10] },
    },
    {
      id: 'winch',
      name: { nb: 'Slepevinsj', en: 'Towing winch' },
      done: { nb: 'Slepevinsjen er på plass.', en: 'The towing winch is in place.' },
      pieces: { name: { nb: 'bolter', en: 'bolts' }, counts: [6, 8, 9] },
    },
    {
      id: 'deckhouse', needs: ['engine'],
      name: { nb: 'Dekkshus', en: 'Deckhouse' },
      done: { nb: 'Dekkshuset er på plass.', en: 'The deckhouse is in place.' },
      pieces: { name: { nb: 'kuøyer', en: 'portholes' }, counts: [6] },
    },
    {
      id: 'funnel', needs: ['deckhouse'],
      name: { nb: 'Skorstein', en: 'Funnel' },
      done: { nb: 'Skorsteinen er på plass.', en: 'The funnel is in place.' },
      pieces: { name: { nb: 'stålplater', en: 'steel plates' }, counts: [4, 5, 7] },
    },
    {
      id: 'wheelhouse', needs: ['deckhouse'],
      name: { nb: 'Styrehus', en: 'Wheelhouse' },
      done: { nb: 'Styrehuset er på plass.', en: 'The wheelhouse is in place.' },
      pieces: { name: { nb: 'vinduer', en: 'windows' }, counts: [10] },
    },
    {
      id: 'fenders',
      name: { nb: 'Fendere', en: 'Fenders' },
      done: { nb: 'Fenderne er på plass.', en: 'The fenders are in place.' },
      pieces: { name: { nb: 'dekk', en: 'tyres' }, counts: [8] },
    },
    {
      id: 'mast', needs: ['wheelhouse'],
      name: { nb: 'Mast', en: 'Mast' },
      done: { nb: 'Masten er på plass.', en: 'The mast is in place.' },
      pieces: { name: { nb: 'stålrør', en: 'steel pipes' }, counts: [3, 5, 7] },
    },
    {
      id: 'radar', needs: ['mast'],
      name: { nb: 'Radar', en: 'Radar' },
      done: { nb: 'Radaren er på plass.', en: 'The radar is in place.' },
      pieces: { name: { nb: 'skruer', en: 'screws' }, counts: [4, 6, 9] },
    },
    {
      id: 'lamps', needs: ['mast'],
      name: { nb: 'Lanterner', en: 'Navigation lights' },
      done: { nb: 'Lanternene er på plass.', en: 'The navigation lights are in place.' },
      pieces: { name: { nb: 'lamper', en: 'lamps' }, counts: [7] },
    },
  ],
  load: () => import('./model'),
});
