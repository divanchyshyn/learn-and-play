import BaseScene from '../base/BaseScene';
import { games } from '../games/registry';
import { useLanguage } from '../language/useLanguage';
import { vehicles } from '../vehicles/registry';

/** The base with every game, one that has no place of its own, and every vehicle at its berth. */
export default function AllPlaces() {
  const language = useLanguage();
  const activities = [
    { slug: 'workshop', title: 'Workshop' },
    ...games.map(({ slug, title }) => ({ slug, title: title[language] })),
    { slug: 'something-new', title: 'Something new' },
  ];
  return <BaseScene activities={activities} onOpen={() => undefined} onTrip={() => undefined} building={{ vehicle: vehicles.at(-1)!, parts: [] }} afloat={vehicles.map((vehicle, berth) => ({ vehicle, parts: vehicle.parts.map(({ id }) => id), berth }))} />;
}
