import { definePlace } from '../../base/place';
import { fishingBoat } from '../../three';

/** The small boat, by the quay. */
export default definePlace({ make: () => fishingBoat().rotateY(-Math.PI / 2).scale(1.3, 1.3, 1.3) });
