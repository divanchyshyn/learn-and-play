import { render, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { atBerth } from '../test/trips';
import { Altimeter } from './Altimeter';
import { newTrip } from './trip';
import { SPACE } from './world';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it('follows the rocket, and tells each layer once in a flight, only on the way up', () => {
  const trip = { current: newTrip(atBerth(4), 1.3) };
  const reached = vi.fn();
  render(<Altimeter trip={trip} rests={1.3} onReach={reached} />);
  const go = (km: number) => {
    trip.current.level.y = 1.3 + (km / 100) * (SPACE - 1.3);
    act(() => { vi.advanceTimersByTime(300); });
  };
  const gauge = screen.getByRole('group', { name: 'Høydemåler' });
  go(0);
  expect(gauge).toHaveTextContent('0 m');
  expect(reached).not.toHaveBeenCalled();
  expect(screen.queryByText('Rutefly')).toBeNull();

  const climb = () => { for (const km of [5, 11.5, 30.5, 60.5, 90.5, 100.001]) go(km); };
  climb();
  expect(gauge).toHaveTextContent('100 km');
  expect(screen.getByText('Rutefly')).toBeInTheDocument();
  const all = [['stratosphere'], ['mesosphere'], ['thermosphere'], ['space']];
  expect(reached.mock.calls).toEqual(all);

  go(30.5);
  expect(gauge).toHaveTextContent('30 km');
  // What it has passed stays lit.
  expect(screen.getByText('Stjerneskudd')).toBeInTheDocument();
  go(60.5);
  expect(reached.mock.calls).toEqual(all);
  go(0);
  expect(screen.queryByText('Stjerneskudd')).toBeNull();
  climb();
  expect(reached.mock.calls).toEqual([...all, ...all]);
});
