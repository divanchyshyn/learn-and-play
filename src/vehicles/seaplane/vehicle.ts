import { defineVehicle } from '../contract';

export default defineVehicle({
  title: 'Sjøflyet',
  words: { bare: 'Bare flykroppen.', launch: 'Ta av', leaving: 'Sjøflyet tar av.', launched: 'Sjøflyet har landet på vannet.' },
  order: 30,
  parts: [
    { id: 'floats', name: 'Flottører', done: 'Flottørene er på plass.', pieces: { name: 'skott', counts: [6, 8, 10] } },
    { id: 'engine', name: 'Motor', done: 'Motoren er på plass.', pieces: { name: 'sylindere', counts: [9] } },
    { id: 'seats', name: 'Seter', done: 'Setene er på plass.', pieces: { name: 'seter', counts: [4] } },
    { id: 'panel', name: 'Målere', done: 'Målerne er på plass.', pieces: { name: 'målere', counts: [6, 8] } },
    { id: 'windows', name: 'Vinduer', done: 'Vinduene er på plass.', needs: ['seats', 'panel'], pieces: { name: 'ruter', counts: [8] } },
    { id: 'cowling', name: 'Motordeksel', done: 'Motordekselet er på plass.', needs: ['engine'], pieces: { name: 'skruer', counts: [6, 8, 10] } },
    { id: 'propeller', name: 'Propell', done: 'Propellen er på plass.', needs: ['cowling'], pieces: { name: 'propellblader', counts: [3] } },
    { id: 'wing', name: 'Vinge', done: 'Vingen er på plass.', needs: ['floats', 'windows'], pieces: { name: 'ribber', counts: [7, 9, 10] } },
    { id: 'flaps', name: 'Vingeklaffer', done: 'Vingeklaffene er på plass.', needs: ['wing'], pieces: { name: 'klaffer', counts: [4] } },
    { id: 'tailplane', name: 'Høyderor', done: 'Høyderoret er på plass.', pieces: { name: 'hengsler', counts: [4, 6] } },
    { id: 'fin', name: 'Sideror', done: 'Sideroret er på plass.', needs: ['tailplane'], pieces: { name: 'hengsler', counts: [3, 4, 5] } },
    { id: 'rudders', name: 'Vannror', done: 'Vannrorene er på plass.', needs: ['floats'], pieces: { name: 'bolter', counts: [4, 6, 8] } },
    { id: 'antenna', name: 'Antenne', done: 'Antenna er på plass.', needs: ['wing', 'fin'], pieces: { name: 'skruer', counts: [3, 5, 7] } },
    { id: 'lights', name: 'Lys', done: 'Lysene er på plass.', needs: ['wing', 'fin'], pieces: { name: 'lamper', counts: [5] } },
  ],
  load: () => import('./model'),
});
