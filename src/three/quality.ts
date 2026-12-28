import { createContext } from 'react';

/** How many steps the picture has been lowered because frames were slow. 0 is the best. */
export const Quality = createContext(0);
