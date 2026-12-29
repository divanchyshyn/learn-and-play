import { defineVehicle } from '../contract';

export default defineVehicle({
  title: 'Dronen',
  words: { bare: 'Bare skroget.', launch: 'Ta av', leaving: 'Dronen tar av.', launched: 'Dronen har landet.' },
  paint: 'white',
  order: 20,
  parts: [
    { id: 'gear', name: 'Meier', done: 'Meiene er på plass.', pieces: { name: 'bolter', counts: [4, 8] } },
    { id: 'battery', name: 'Batterier', done: 'Batteriene er på plass.', pieces: { name: 'batterier', counts: [6] } },
    { id: 'autopilot', name: 'Autopilot', done: 'Autopiloten er på plass.', pieces: { name: 'kretskort', counts: [3, 4, 5] } },
    { id: 'winch', name: 'Løftekrok', done: 'Løftekroken er på plass.', pieces: { name: 'bolter', counts: [6, 7, 9] } },
    { id: 'camera', name: 'Kamera', done: 'Kameraet er på plass.', pieces: { name: 'linser', counts: [3, 4] } },
    { id: 'searchlights', name: 'Søkelys', done: 'Søkelyset er på plass.', pieces: { name: 'pærer', counts: [2, 4, 6] } },
    { id: 'loudspeaker', name: 'Høyttaler', done: 'Høyttaleren er på plass.', needs: ['gear'], pieces: { name: 'skruer', counts: [4, 6] } },
    { id: 'arms', name: 'Armer', done: 'Armene er på plass.', needs: ['gear'], pieces: { name: 'armer', counts: [6] } },
    { id: 'motors', name: 'Motorer', done: 'Motorene er på plass.', needs: ['arms'], pieces: { name: 'motorer', counts: [6] } },
    { id: 'cover', name: 'Deksel', done: 'Dekselet er på plass.', needs: ['battery', 'autopilot'], pieces: { name: 'skruer', counts: [8, 9, 10] } },
    { id: 'parachute', name: 'Fallskjerm', done: 'Fallskjermen er på plass.', needs: ['cover'], pieces: { name: 'liner', counts: [8, 10] } },
    { id: 'antenna', name: 'Antenne', done: 'Antenna er på plass.', needs: ['cover'], pieces: { name: 'skruer', counts: [4, 5, 7] } },
    { id: 'rotors', name: 'Rotorer', done: 'Rotorene er på plass.', needs: ['motors'], pieces: { name: 'rotorer', counts: [6] } },
    { id: 'lights', name: 'Lys', done: 'Lysene er på plass.', needs: ['arms'], pieces: { name: 'lamper', counts: [6] } },
  ],
  load: () => import('./model'),
});
