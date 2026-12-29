import { defineVehicle } from '../contract';

export default defineVehicle({
  title: { nb: 'Dronen', en: 'The drone' },
  words: {
    bare: { nb: 'Bare skroget.', en: 'Just the frame.' },
    launch: { nb: 'Ta av', en: 'Take off' },
    leaving: { nb: 'Dronen tar av.', en: 'The drone takes off.' },
    launched: { nb: 'Dronen har landet.', en: 'The drone has landed.' },
  },
  paint: 'white',
  order: 20,
  parts: [
    {
      id: 'gear',
      name: { nb: 'Meier', en: 'Skids' },
      done: { nb: 'Meiene er på plass.', en: 'The skids are in place.' },
      pieces: { name: { nb: 'bolter', en: 'bolts' }, counts: [4, 8] },
    },
    {
      id: 'battery',
      name: { nb: 'Batterier', en: 'Batteries' },
      done: { nb: 'Batteriene er på plass.', en: 'The batteries are in place.' },
      pieces: { name: { nb: 'batterier', en: 'batteries' }, counts: [6] },
    },
    {
      id: 'autopilot',
      name: { nb: 'Autopilot', en: 'Autopilot' },
      done: { nb: 'Autopiloten er på plass.', en: 'The autopilot is in place.' },
      pieces: { name: { nb: 'kretskort', en: 'circuit boards' }, counts: [3, 4, 5] },
    },
    {
      id: 'winch',
      name: { nb: 'Løftekrok', en: 'Lifting hook' },
      done: { nb: 'Løftekroken er på plass.', en: 'The lifting hook is in place.' },
      pieces: { name: { nb: 'bolter', en: 'bolts' }, counts: [6, 7, 9] },
    },
    {
      id: 'camera',
      name: { nb: 'Kamera', en: 'Camera' },
      done: { nb: 'Kameraet er på plass.', en: 'The camera is in place.' },
      pieces: { name: { nb: 'linser', en: 'lenses' }, counts: [3, 4] },
    },
    {
      id: 'searchlights',
      name: { nb: 'Søkelys', en: 'Searchlight' },
      done: { nb: 'Søkelyset er på plass.', en: 'The searchlight is in place.' },
      pieces: { name: { nb: 'pærer', en: 'bulbs' }, counts: [2, 4, 6] },
    },
    {
      id: 'loudspeaker', needs: ['gear'],
      name: { nb: 'Høyttaler', en: 'Loudspeaker' },
      done: { nb: 'Høyttaleren er på plass.', en: 'The loudspeaker is in place.' },
      pieces: { name: { nb: 'skruer', en: 'screws' }, counts: [4, 6] },
    },
    {
      id: 'arms', needs: ['gear'],
      name: { nb: 'Armer', en: 'Arms' },
      done: { nb: 'Armene er på plass.', en: 'The arms are in place.' },
      pieces: { name: { nb: 'armer', en: 'arms' }, counts: [6] },
    },
    {
      id: 'motors', needs: ['arms'],
      name: { nb: 'Motorer', en: 'Motors' },
      done: { nb: 'Motorene er på plass.', en: 'The motors are in place.' },
      pieces: { name: { nb: 'motorer', en: 'motors' }, counts: [6] },
    },
    {
      id: 'cover', needs: ['battery', 'autopilot'],
      name: { nb: 'Deksel', en: 'Cover' },
      done: { nb: 'Dekselet er på plass.', en: 'The cover is in place.' },
      pieces: { name: { nb: 'skruer', en: 'screws' }, counts: [8, 9, 10] },
    },
    {
      id: 'parachute', needs: ['cover'],
      name: { nb: 'Fallskjerm', en: 'Parachute' },
      done: { nb: 'Fallskjermen er på plass.', en: 'The parachute is in place.' },
      pieces: { name: { nb: 'liner', en: 'lines' }, counts: [8, 10] },
    },
    {
      id: 'antenna', needs: ['cover'],
      name: { nb: 'Antenne', en: 'Aerial' },
      done: { nb: 'Antenna er på plass.', en: 'The aerial is in place.' },
      pieces: { name: { nb: 'skruer', en: 'screws' }, counts: [4, 5, 7] },
    },
    {
      id: 'rotors', needs: ['motors'],
      name: { nb: 'Rotorer', en: 'Rotors' },
      done: { nb: 'Rotorene er på plass.', en: 'The rotors are in place.' },
      pieces: { name: { nb: 'rotorer', en: 'rotors' }, counts: [6] },
    },
    {
      id: 'lights', needs: ['arms'],
      name: { nb: 'Lys', en: 'Lights' },
      done: { nb: 'Lysene er på plass.', en: 'The lights are in place.' },
      pieces: { name: { nb: 'lamper', en: 'lamps' }, counts: [6] },
    },
  ],
  load: () => import('./model'),
});
