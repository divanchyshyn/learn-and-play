import { defineVehicle } from '../contract';

export default defineVehicle({
  title: 'Raketten',
  words: { bare: 'Bare bunnen.', launch: 'Skyt opp', leaving: 'Raketten letter.', launched: 'Raketten har landet.' },
  paint: 'white',
  order: 50,
  parts: [
    { id: 'engine', name: 'Motor', done: 'Motoren er på plass.', pieces: { name: 'dyser', counts: [6, 8, 9] } },
    { id: 'legs', name: 'Bein', done: 'Beina er på plass.', pieces: { name: 'bein', counts: [4] } },
    { id: 'fuel', name: 'Brennstoff', done: 'Brennstofftanken er på plass.', pieces: { name: 'fat', counts: [6, 8, 10] } },
    { id: 'oxygen', name: 'Oksygen', done: 'Oksygentanken er på plass.', needs: ['fuel'], pieces: { name: 'fat', counts: [5, 7, 9] } },
    { id: 'pipes', name: 'Rør', done: 'Rørene er på plass.', needs: ['oxygen', 'engine'], pieces: { name: 'rør', counts: [2, 4, 6] } },
    { id: 'computer', name: 'Styreboks', done: 'Styreboksen er på plass.', needs: ['oxygen'], pieces: { name: 'kretskort', counts: [4, 6, 8] } },
    { id: 'lights', name: 'Lys', done: 'Lysene er på plass.', needs: ['legs', 'oxygen'], pieces: { name: 'lamper', counts: [4] } },
    { id: 'fins', name: 'Finner', done: 'Finnene er på plass.', needs: ['pipes'], pieces: { name: 'finner', counts: [4] } },
    { id: 'thrusters', name: 'Styredyser', done: 'Styredysene er på plass.', needs: ['computer', 'lights'], pieces: { name: 'dyser', counts: [8] } },
    { id: 'seats', name: 'Seter', done: 'Setene er på plass.', needs: ['computer'], pieces: { name: 'seter', counts: [2] } },
    { id: 'capsule', name: 'Kapsel', done: 'Kapselen er på plass.', needs: ['seats'], pieces: { name: 'vinduer', counts: [3, 5, 6] } },
    { id: 'hatch', name: 'Luke', done: 'Luka er på plass.', needs: ['capsule'], pieces: { name: 'bolter', counts: [6, 8, 10] } },
    { id: 'parachute', name: 'Fallskjerm', done: 'Fallskjermen er på plass.', needs: ['capsule'], pieces: { name: 'snorer', counts: [6, 8, 10] } },
    { id: 'nose', name: 'Nese', done: 'Nesa er på plass.', needs: ['parachute'], pieces: { name: 'skruer', counts: [5, 7, 9] } },
  ],
  load: () => import('./model'),
});
