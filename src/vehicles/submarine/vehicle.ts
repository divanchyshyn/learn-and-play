import { defineVehicle } from '../contract';

export default defineVehicle({
  title: { nb: 'Ubåten', en: 'The submarine' },
  words: {
    bare: { nb: 'Bare skroget.', en: 'Just the hull.' },
    launch: { nb: 'Dykk', en: 'Dive' },
    leaving: { nb: 'Ubåten dykker.', en: 'The submarine dives.' },
    launched: { nb: 'Ubåten er oppe igjen.', en: 'The submarine is up again.' },
  },
  paint: 'yellow',
  order: 40,
  drives: {
    name: { nb: 'Strøm', en: 'Power' },
    unit: { one: { nb: 'kWh', en: 'kWh' }, many: { nb: 'kWh', en: 'kWh' } },
    empty: { nb: 'Batteriet er tomt. Ubåten stiger opp.', en: 'The battery is empty. The submarine comes up.' },
    home: { nb: 'Slep meg hjem', en: 'Tow me home' },
    engine: 'electric',
    places: ['lighthouse', 'seals', 'wreck', 'ship', 'fortress', 'whale', 'plane', 'chest', 'farm', 'ferry'],
    lever: 'depth',
  },
  parts: [
    {
      id: 'battery',
      name: { nb: 'Batterier', en: 'Batteries' },
      done: { nb: 'Batteriene er på plass.', en: 'The batteries are in place.' },
      pieces: { name: { nb: 'battericeller', en: 'battery cells' }, counts: [6, 8, 10] },
    },
    {
      id: 'tanks',
      name: { nb: 'Tanker', en: 'Tanks' },
      done: { nb: 'Tankene er på plass.', en: 'The tanks are in place.' },
      pieces: { name: { nb: 'ventiler', en: 'valves' }, counts: [4, 6, 8] },
    },
    {
      id: 'seats',
      name: { nb: 'Seter', en: 'Seats' },
      done: { nb: 'Setene er på plass.', en: 'The seats are in place.' },
      pieces: { name: { nb: 'seter', en: 'seats' }, counts: [2] },
    },
    {
      id: 'dome', needs: ['seats'],
      name: { nb: 'Frontvindu', en: 'Front window' },
      done: { nb: 'Frontvinduet er på plass.', en: 'The front window is in place.' },
      pieces: { name: { nb: 'bolter', en: 'bolts' }, counts: [8, 10] },
    },
    {
      id: 'rudders',
      name: { nb: 'Ror', en: 'Rudders' },
      done: { nb: 'Rorene er på plass.', en: 'The rudders are in place.' },
      pieces: { name: { nb: 'finner', en: 'fins' }, counts: [4] },
    },
    {
      id: 'motor', needs: ['battery', 'rudders'],
      name: { nb: 'Motor', en: 'Motor' },
      done: { nb: 'Motoren er på plass.', en: 'The motor is in place.' },
      pieces: { name: { nb: 'bolter', en: 'bolts' }, counts: [6, 8, 9] },
    },
    {
      id: 'propeller', needs: ['motor'],
      name: { nb: 'Propell', en: 'Propeller' },
      done: { nb: 'Propellen er på plass.', en: 'The propeller is in place.' },
      pieces: { name: { nb: 'propellblader', en: 'propeller blades' }, counts: [5] },
    },
    {
      id: 'planes', needs: ['tanks'],
      name: { nb: 'Dykkeror', en: 'Diving planes' },
      done: { nb: 'Dykkerorene er på plass.', en: 'The diving planes are in place.' },
      pieces: { name: { nb: 'hengsler', en: 'hinges' }, counts: [4, 6] },
    },
    {
      id: 'tower',
      name: { nb: 'Tårn', en: 'Tower' },
      done: { nb: 'Tårnet er på plass.', en: 'The tower is in place.' },
      pieces: { name: { nb: 'plater', en: 'plates' }, counts: [6, 8, 10] },
    },
    {
      id: 'hatch', needs: ['tower'],
      name: { nb: 'Luke', en: 'Hatch' },
      done: { nb: 'Luka er på plass.', en: 'The hatch is in place.' },
      pieces: { name: { nb: 'låser', en: 'locks' }, counts: [4, 6] },
    },
    {
      id: 'periscope', needs: ['tower'],
      name: { nb: 'Periskop', en: 'Periscope' },
      done: { nb: 'Periskopet er på plass.', en: 'The periscope is in place.' },
      pieces: { name: { nb: 'linser', en: 'lenses' }, counts: [3, 5, 7] },
    },
    {
      id: 'air', needs: ['tanks'],
      name: { nb: 'Trykkluft', en: 'Compressed air' },
      done: { nb: 'Trykklufta er på plass.', en: 'The compressed air is in place.' },
      pieces: { name: { nb: 'flasker', en: 'bottles' }, counts: [4] },
    },
    {
      id: 'arm', needs: ['dome'],
      name: { nb: 'Gripearm', en: 'Gripper arm' },
      done: { nb: 'Gripearmen er på plass.', en: 'The gripper arm is in place.' },
      pieces: { name: { nb: 'ledd', en: 'joints' }, counts: [3, 4, 5] },
    },
    {
      id: 'lights', needs: ['dome'],
      name: { nb: 'Lys', en: 'Lights' },
      done: { nb: 'Lysene er på plass.', en: 'The lights are in place.' },
      pieces: { name: { nb: 'lamper', en: 'lamps' }, counts: [4] },
    },
  ],
  load: () => import('./model'),
});
