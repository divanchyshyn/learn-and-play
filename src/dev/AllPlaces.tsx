import BaseScene from '../base/BaseScene';
import { vehicles } from '../vehicles/registry';

const activities = [
  ['workshop', 'Verkstedet'], ['catapult', 'Katapulten'], ['bridge', 'Brua'], ['rover', 'Roveren'], ['vault', 'Hvelvet'],
  ['fishing', 'Fisketuren'], ['snakes-and-ladders', 'Stigespillet'], ['tower', 'Tårnet'], ['something-new', 'Noe nytt'],
].map(([slug, title]) => ({ slug: slug!, title: title! }));

/** The base as it will be with every game, and with the first vehicle in its berth. */
export default function AllPlaces() {
  const vehicle = vehicles[0]!;
  return <BaseScene activities={activities} onOpen={() => undefined} building={{ vehicle, parts: [] }} afloat={[{ vehicle, parts: vehicle.parts.map(({ id }) => id), berth: 0 }]} />;
}
