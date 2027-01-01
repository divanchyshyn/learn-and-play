import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { problemOf } from '../../maths';
import { openGame } from '../../test/host';
import Play from './Play';

const problem = problemOf('plus', 8, 7, 'b');

it('helps after a mistake without telling the answer, then tells that it was solved with help', async () => {
  const { solveTask, nextTask } = openGame(Play, { problems: [problem] });
  await userEvent.keyboard('3{Enter}');
  expect(screen.getAllByRole('status')[0]).toHaveTextContent('For kort. 8 pluss 2 er 10. Så kommer resten.');
  expect(solveTask).not.toHaveBeenCalled();
  await userEvent.keyboard('7{Enter}');
  expect(screen.getByText('Røret passer.')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem, how: 'helped' }]);
  await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText('15 m i alt. 8 m er lagt.')).toBeVisible();
});

it('does it itself after two quick misses, and tells that they were clicks', async () => {
  const { solveTask } = openGame(Play, { problems: [problem] });
  await userEvent.keyboard('3{Enter}9{Enter}');
  expect(screen.getByText('For langt.')).toBeVisible();
  expect(screen.getByText('8 m + 7 m : 15 m')).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Talltastatur' })).toBeNull();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem, how: 'clicked' }]);
});

it('does nothing more when the app takes over', async () => {
  const { nextTask, finishLevel, chooseProblems } = openGame(Play, { problems: [problem] });
  nextTask.mockReturnValue(false);
  await userEvent.keyboard('7{Enter}');
  for (let i = 0; i < 2; i += 1) await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  expect(finishLevel).toHaveBeenCalledOnce();
  expect(nextTask).toHaveBeenCalledOnce();
  expect(chooseProblems).toHaveBeenCalledOnce();
});
