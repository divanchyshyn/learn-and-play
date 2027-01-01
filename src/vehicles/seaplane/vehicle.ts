import { defineVehicle } from '../contract';

export default defineVehicle({
  title: { nb: 'Sjøflyet', en: 'The seaplane' },
  words: {
    bare: { nb: 'Bare flykroppen.', en: 'Just the body.' },
    launch: { nb: 'Ta av', en: 'Take off' },
    leaving: { nb: 'Sjøflyet tar av.', en: 'The seaplane takes off.' },
    launched: { nb: 'Sjøflyet har landet på vannet.', en: 'The seaplane has landed on the water.' },
  },
  paint: 'red',
  order: 40,
  drives: {
    name: { nb: 'Bensin', en: 'Petrol' },
    unit: { one: { nb: 'liter', en: 'litre' }, many: { nb: 'liter', en: 'litres' } },
    empty: { nb: 'Tanken er tom.', en: 'The tank is empty.' },
    home: { nb: 'Slep meg hjem', en: 'Tow me home' },
    engine: 'radial',
    places: ['lighthouse', 'seals', 'wreck', 'nest', 'balloon', 'town', 'village', 'resort', 'farm', 'lake', 'geese'],
    lever: 'height',
  },
  parts: [
    {
      id: 'floats',
      name: { nb: 'Flottører', en: 'Floats' },
      done: { nb: 'Flottørene er på plass.', en: 'The floats are in place.' },
      pieces: { name: { nb: 'skott', en: 'bulkheads' }, counts: [6, 8, 10] },
    },
    {
      id: 'engine',
      name: { nb: 'Motor', en: 'Engine' },
      done: { nb: 'Motoren er på plass.', en: 'The engine is in place.' },
      pieces: { name: { nb: 'sylindere', en: 'cylinders' }, counts: [9] },
    },
    {
      id: 'seats',
      name: { nb: 'Seter', en: 'Seats' },
      done: { nb: 'Setene er på plass.', en: 'The seats are in place.' },
      pieces: { name: { nb: 'seter', en: 'seats' }, counts: [4] },
    },
    {
      id: 'panel',
      name: { nb: 'Målere', en: 'Dials' },
      done: { nb: 'Målerne er på plass.', en: 'The dials are in place.' },
      pieces: { name: { nb: 'målere', en: 'dials' }, counts: [6, 8] },
    },
    {
      id: 'windows', needs: ['seats', 'panel'],
      name: { nb: 'Vinduer', en: 'Windows' },
      done: { nb: 'Vinduene er på plass.', en: 'The windows are in place.' },
      pieces: { name: { nb: 'ruter', en: 'panes' }, counts: [8] },
    },
    {
      id: 'cowling', needs: ['engine'],
      name: { nb: 'Panser', en: 'Engine cover' },
      done: { nb: 'Panseret er på plass.', en: 'The engine cover is in place.' },
      pieces: { name: { nb: 'skruer', en: 'screws' }, counts: [6, 8, 10] },
    },
    {
      id: 'propeller', needs: ['cowling'],
      name: { nb: 'Propell', en: 'Propeller' },
      done: { nb: 'Propellen er på plass.', en: 'The propeller is in place.' },
      pieces: { name: { nb: 'propellblader', en: 'propeller blades' }, counts: [3] },
    },
    {
      id: 'wing', needs: ['floats', 'windows'],
      name: { nb: 'Vinge', en: 'Wing' },
      done: { nb: 'Vingen er på plass.', en: 'The wing is in place.' },
      pieces: { name: { nb: 'ribber', en: 'ribs' }, counts: [7, 9, 10] },
    },
    {
      id: 'flaps', needs: ['wing'],
      name: { nb: 'Klaffer', en: 'Flaps' },
      done: { nb: 'Klaffene er på plass.', en: 'The flaps are in place.' },
      pieces: { name: { nb: 'klaffer', en: 'flaps' }, counts: [4] },
    },
    {
      id: 'tailplane',
      name: { nb: 'Høyderor', en: 'Elevator' },
      done: { nb: 'Høyderoret er på plass.', en: 'The elevator is in place.' },
      pieces: { name: { nb: 'hengsler', en: 'hinges' }, counts: [4, 6] },
    },
    {
      id: 'fin', needs: ['tailplane'],
      name: { nb: 'Sideror', en: 'Tail fin' },
      done: { nb: 'Sideroret er på plass.', en: 'The tail fin is in place.' },
      pieces: { name: { nb: 'hengsler', en: 'hinges' }, counts: [3, 4, 5] },
    },
    {
      id: 'rudders', needs: ['floats'],
      name: { nb: 'Vannror', en: 'Water rudders' },
      done: { nb: 'Vannrorene er på plass.', en: 'The water rudders are in place.' },
      pieces: { name: { nb: 'bolter', en: 'bolts' }, counts: [4, 6, 8] },
    },
    {
      id: 'antenna', needs: ['wing', 'fin'],
      name: { nb: 'Antenne', en: 'Aerial' },
      done: { nb: 'Antenna er på plass.', en: 'The aerial is in place.' },
      pieces: { name: { nb: 'skruer', en: 'screws' }, counts: [3, 5, 7] },
    },
    {
      id: 'lights', needs: ['wing', 'fin'],
      name: { nb: 'Lys', en: 'Lights' },
      done: { nb: 'Lysene er på plass.', en: 'The lights are in place.' },
      pieces: { name: { nb: 'lamper', en: 'lamps' }, counts: [5] },
    },
  ],
  load: () => import('./model'),
});
