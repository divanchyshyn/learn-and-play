import { defineVehicle } from '../contract';

export default defineVehicle({
  title: 'Ubåten',
  words: { bare: 'Bare skroget.', launch: 'Dykk', leaving: 'Ubåten dykker.', launched: 'Ubåten er oppe igjen.' },
  paint: 'yellow',
  order: 40,
  parts: [
    { id: 'battery', name: 'Batterier', done: 'Batteriene er på plass.', pieces: { name: 'battericeller', counts: [6, 8, 10] } },
    { id: 'tanks', name: 'Tanker', done: 'Tankene er på plass.', pieces: { name: 'ventiler', counts: [4, 6, 8] } },
    { id: 'seats', name: 'Seter', done: 'Setene er på plass.', pieces: { name: 'seter', counts: [2] } },
    { id: 'dome', name: 'Frontvindu', done: 'Frontvinduet er på plass.', needs: ['seats'], pieces: { name: 'bolter', counts: [8, 10] } },
    { id: 'rudders', name: 'Ror', done: 'Rorene er på plass.', pieces: { name: 'finner', counts: [4] } },
    { id: 'motor', name: 'Motor', done: 'Motoren er på plass.', needs: ['battery', 'rudders'], pieces: { name: 'bolter', counts: [6, 8, 9] } },
    { id: 'propeller', name: 'Propell', done: 'Propellen er på plass.', needs: ['motor'], pieces: { name: 'propellblader', counts: [5] } },
    { id: 'planes', name: 'Dykkeror', done: 'Dykkerorene er på plass.', needs: ['tanks'], pieces: { name: 'hengsler', counts: [4, 6] } },
    { id: 'tower', name: 'Tårn', done: 'Tårnet er på plass.', pieces: { name: 'plater', counts: [6, 8, 10] } },
    { id: 'hatch', name: 'Luke', done: 'Luka er på plass.', needs: ['tower'], pieces: { name: 'låser', counts: [4, 6] } },
    { id: 'periscope', name: 'Periskop', done: 'Periskopet er på plass.', needs: ['tower'], pieces: { name: 'linser', counts: [3, 5, 7] } },
    { id: 'air', name: 'Trykkluft', done: 'Trykklufta er på plass.', needs: ['tanks'], pieces: { name: 'flasker', counts: [4] } },
    { id: 'arm', name: 'Gripearm', done: 'Gripearmen er på plass.', needs: ['dome'], pieces: { name: 'ledd', counts: [3, 4, 5] } },
    { id: 'lights', name: 'Lys', done: 'Lysene er på plass.', needs: ['dome'], pieces: { name: 'lamper', counts: [4] } },
  ],
  load: () => import('./model'),
});
