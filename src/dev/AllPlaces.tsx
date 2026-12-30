import BaseScene from '../base/BaseScene';
import { vehicles } from '../vehicles/registry';

const activities = [
  ['workshop', 'Verkstedet'], ['catapult', 'Katapulten'], ['bridge', 'Brua'], ['rover', 'Roveren'], ['vault', 'Hvelvet'],
  ['fishing', 'Fisketuren'], ['snakes-and-ladders', 'Stigespillet'], ['something-new', 'Noe nytt'],
].map(([slug, title]) => ({ slug: slug!, title: title! }));

/** The base as it will be with every game, and with every vehicle at its berth. */
export default function AllPlaces() {
  return <BaseScene activities={activities} onOpen={() => undefined} onTrip={() => undefined} building={{ vehicle: vehicles.at(-1)!, parts: [] }} afloat={vehicles.map((vehicle, berth) => ({ vehicle, parts: vehicle.parts.map(({ id }) => id), berth }))} />;
}
