import { defineVehicle } from '../contract';

export default defineVehicle({
  title: { nb: 'Raketten', en: 'The rocket' },
  words: {
    bare: { nb: 'Bare bunnen.', en: 'Just the base.' },
    launch: { nb: 'Skyt opp', en: 'Lift off' },
    leaving: { nb: 'Raketten letter.', en: 'The rocket lifts off.' },
    launched: { nb: 'Raketten har landet.', en: 'The rocket has landed.' },
  },
  paint: 'white',
  order: 50,
  parts: [
    {
      id: 'engine',
      name: { nb: 'Motor', en: 'Engine' },
      done: { nb: 'Motoren er på plass.', en: 'The engine is in place.' },
      pieces: { name: { nb: 'dyser', en: 'nozzles' }, counts: [6, 8, 9] },
    },
    {
      id: 'legs',
      name: { nb: 'Bein', en: 'Legs' },
      done: { nb: 'Beina er på plass.', en: 'The legs are in place.' },
      pieces: { name: { nb: 'bein', en: 'legs' }, counts: [4] },
    },
    {
      id: 'fuel',
      name: { nb: 'Brennstoff', en: 'Fuel tank' },
      done: { nb: 'Brennstofftanken er på plass.', en: 'The fuel tank is in place.' },
      pieces: { name: { nb: 'fat', en: 'barrels' }, counts: [6, 8, 10] },
    },
    {
      id: 'oxygen', needs: ['fuel'],
      name: { nb: 'Oksygen', en: 'Oxygen tank' },
      done: { nb: 'Oksygentanken er på plass.', en: 'The oxygen tank is in place.' },
      pieces: { name: { nb: 'fat', en: 'barrels' }, counts: [5, 7, 9] },
    },
    {
      id: 'pipes', needs: ['oxygen', 'engine'],
      name: { nb: 'Rør', en: 'Pipes' },
      done: { nb: 'Rørene er på plass.', en: 'The pipes are in place.' },
      pieces: { name: { nb: 'rør', en: 'pipes' }, counts: [2, 4, 6] },
    },
    {
      id: 'computer', needs: ['oxygen'],
      name: { nb: 'Styreboks', en: 'Control box' },
      done: { nb: 'Styreboksen er på plass.', en: 'The control box is in place.' },
      pieces: { name: { nb: 'kretskort', en: 'circuit boards' }, counts: [4, 6, 8] },
    },
    {
      id: 'lights', needs: ['legs', 'oxygen'],
      name: { nb: 'Lys', en: 'Lights' },
      done: { nb: 'Lysene er på plass.', en: 'The lights are in place.' },
      pieces: { name: { nb: 'lamper', en: 'lamps' }, counts: [4] },
    },
    {
      id: 'fins', needs: ['pipes'],
      name: { nb: 'Finner', en: 'Fins' },
      done: { nb: 'Finnene er på plass.', en: 'The fins are in place.' },
      pieces: { name: { nb: 'finner', en: 'fins' }, counts: [4] },
    },
    {
      id: 'thrusters', needs: ['computer', 'lights'],
      name: { nb: 'Styredyser', en: 'Thrusters' },
      done: { nb: 'Styredysene er på plass.', en: 'The thrusters are in place.' },
      pieces: { name: { nb: 'dyser', en: 'nozzles' }, counts: [8] },
    },
    {
      id: 'seats', needs: ['computer'],
      name: { nb: 'Seter', en: 'Seats' },
      done: { nb: 'Setene er på plass.', en: 'The seats are in place.' },
      pieces: { name: { nb: 'seter', en: 'seats' }, counts: [2] },
    },
    {
      id: 'capsule', needs: ['seats'],
      name: { nb: 'Kapsel', en: 'Capsule' },
      done: { nb: 'Kapselen er på plass.', en: 'The capsule is in place.' },
      pieces: { name: { nb: 'vinduer', en: 'windows' }, counts: [3, 5, 6] },
    },
    {
      id: 'hatch', needs: ['capsule'],
      name: { nb: 'Luke', en: 'Hatch' },
      done: { nb: 'Luka er på plass.', en: 'The hatch is in place.' },
      pieces: { name: { nb: 'bolter', en: 'bolts' }, counts: [6, 8, 10] },
    },
    {
      id: 'parachute', needs: ['capsule'],
      name: { nb: 'Fallskjerm', en: 'Parachute' },
      done: { nb: 'Fallskjermen er på plass.', en: 'The parachute is in place.' },
      pieces: { name: { nb: 'snorer', en: 'cords' }, counts: [6, 8, 10] },
    },
    {
      id: 'nose', needs: ['parachute'],
      name: { nb: 'Nese', en: 'Nose cone' },
      done: { nb: 'Nesa er på plass.', en: 'The nose cone is in place.' },
      pieces: { name: { nb: 'skruer', en: 'screws' }, counts: [5, 7, 9] },
    },
  ],
  load: () => import('./model'),
});
