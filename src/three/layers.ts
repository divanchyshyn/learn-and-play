/** Who sees what. Everything is in layer 0 from the start: the picture, the mirror in the sea and the player's finger all find it. */

/** In the picture and never in the mirror: small things, foam, beams of light, and what lies below the surface. */
export const UNMIRRORED = 1;
/** In the picture, and in the mirror only while the device keeps up. */
export const DETAIL = 2;
/** Only in the mirror: a simpler shape of something in `UNMIRRORED`. */
export const STAND_IN = 3;

/**
 * The order of what is solid. The sea, and then the sky, cost most for each point, so they are drawn when everything
 * else is there, and only where nothing covers them. What is transparent comes after all of it, in an order of its own.
 */
export const SEA_LATE = 1;
export const SKY_LAST = 2;
/** The water around a diver lies over the sky. */
export const DOME_AFTER = 3;
