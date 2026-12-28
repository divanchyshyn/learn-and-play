import { createContext, use } from 'react';
import { morning } from './look';
import type { Look } from './look';

export const LookContext = createContext<Look>(morning);
export const useLook = (): Look => use(LookContext);
