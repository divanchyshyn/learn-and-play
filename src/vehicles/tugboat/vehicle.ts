import { defineVehicle } from '../contract';

export default defineVehicle({
  title: 'Slepebåten',
  words: { bare: 'Bare skroget.', launch: 'Sjøsett', leaving: 'Slepebåten går ut.', launched: 'Slepebåten flyter.' },
  paint: 'blue',
  order: 10,
  parts: [
    { id: 'engine', name: 'Motor', done: 'Motoren er på plass.', pieces: { name: 'sylindere', counts: [6, 8] } },
    { id: 'propeller', name: 'Propell', done: 'Propellen er på plass.', pieces: { name: 'propellblader', counts: [4] } },
    { id: 'rudder', name: 'Ror', done: 'Roret er på plass.', pieces: { name: 'bolter', counts: [4, 6, 8] } },
    { id: 'bollards', name: 'Pullerter', done: 'Pullertene er på plass.', pieces: { name: 'pullerter', counts: [10] } },
    { id: 'winch', name: 'Slepevinsj', done: 'Slepevinsjen er på plass.', pieces: { name: 'bolter', counts: [6, 8, 9] } },
    { id: 'deckhouse', name: 'Dekkshus', done: 'Dekkshuset er på plass.', needs: ['engine'], pieces: { name: 'kuøyer', counts: [6] } },
    { id: 'funnel', name: 'Skorstein', done: 'Skorsteinen er på plass.', needs: ['deckhouse'], pieces: { name: 'stålplater', counts: [4, 5, 7] } },
    { id: 'wheelhouse', name: 'Styrehus', done: 'Styrehuset er på plass.', needs: ['deckhouse'], pieces: { name: 'vinduer', counts: [10] } },
    { id: 'fenders', name: 'Fendere', done: 'Fenderne er på plass.', pieces: { name: 'dekk', counts: [8] } },
    { id: 'mast', name: 'Mast', done: 'Masten er på plass.', needs: ['wheelhouse'], pieces: { name: 'stålrør', counts: [3, 5, 7] } },
    { id: 'radar', name: 'Radar', done: 'Radaren er på plass.', needs: ['mast'], pieces: { name: 'skruer', counts: [4, 6, 9] } },
    { id: 'lamps', name: 'Lanterner', done: 'Lanternene er på plass.', needs: ['mast'], pieces: { name: 'lamper', counts: [7] } },
  ],
  load: () => import('./model'),
});
