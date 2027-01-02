import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useHeldKeys } from './useHeldKeys';

function Page() {
  useHeldKeys();
  return <button>Answer</button>;
}

/** What a browser does with the key: only when nobody has stopped it, it presses the button. `e2e/fishing.spec.ts` sees it there. */
const presses = (key: string, repeat: boolean) => fireEvent.keyDown(screen.getByRole('button'), { key, repeat });

it('makes one press of Enter that is held down, and leaves the other keys alone', () => {
  render(<Page />);
  expect(presses('Enter', false)).toBe(true);
  expect(presses('Enter', true)).toBe(false);
  expect(presses('ArrowUp', true)).toBe(true);
});
