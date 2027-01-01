import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { problemOf } from '../../maths';
import { openGame } from '../../test/host';
import Play from './Play';

it('shows how a mistake missed, then pays for the solved task', async () => {
  const problem = problemOf('plus', 6, 4, 'b');
  const { solveTask } = openGame(Play, { problems: [problem] });

  await userEvent.keyboard('3{Enter}');
  expect(screen.getByText('1 m for kort.')).toBeVisible();
  expect(solveTask).not.toHaveBeenCalled();
  await userEvent.keyboard('4{Enter}');
  expect(screen.getByText('Røret passer.')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem, how: 'helped' }]);
});
