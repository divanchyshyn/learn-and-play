import { useEffect, useState } from 'react';

/**
 * Counts from 0 to `count`, one step each `seconds`, while a game does a task itself. Starts again when `running` does. Without motion
 * (`seconds` 0) all of it is there at once.
 */
export function useSteps(running: boolean, count: number, seconds: number): number {
  const [step, setStep] = useState(0);
  const [was, setWas] = useState(running);
  if (was !== running) {
    setWas(running);
    setStep(0);
  }
  useEffect(() => {
    if (!running || seconds <= 0 || step >= count) return;
    const timer = setTimeout(() => setStep(step + 1), seconds * 1000);
    return () => clearTimeout(timer);
  }, [running, step, count, seconds]);
  return running ? (seconds <= 0 ? count : Math.min(step, count)) : 0;
}
