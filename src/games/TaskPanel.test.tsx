import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { problemOf } from '../maths';
import { lessonOf } from '../teach';
import { TaskPanel } from './TaskPanel';
import { useTries } from './tries';

const READING = 3;
const tell = vi.fn();
const move = vi.fn(() => true);

/** A task with one right and one wrong button. */
function Task({ takes = 0, ready = true }: { takes?: number; ready?: boolean }) {
  const tries = useTries({ reading: READING, ready, tell });
  return (
    <TaskPanel
      tries={tries} question="Hva er 8 + 7?" missed="For kort." solved="Det holder." lesson={lessonOf(problemOf('plus', 8, 7), 'nb')}
      onNext={() => tries.goOn(move)}
    >
      <button disabled={!tries.open} onClick={() => tries.answer(true, takes)}>Riktig</button>
      <button disabled={!tries.open} onClick={() => tries.answer(false, takes)}>Feil</button>
    </TaskPanel>
  );
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
/** In short steps, because a timer may start the next one only when React has drawn. */
const pass = (seconds: number) => {
  for (let i = 0; i < seconds * 4; i += 1) act(() => vi.advanceTimersByTime(250));
};
const think = () => pass(READING + 1);
const goOn = () => screen.getByRole('button', { name: 'Videre' });

beforeEach(() => {
  vi.useFakeTimers();
  tell.mockClear();
  move.mockClear();
});
afterEach(() => vi.useRealTimers());

it('helps after a miss, and tells once when the second try is right', () => {
  render(<StrictMode><Task /></StrictMode>);
  expect(screen.queryByRole('img')).toBeNull();
  think();
  press('Feil');
  expect(tell).not.toHaveBeenCalled();
  expect(screen.getByRole('status')).toHaveTextContent('For kort. 8 pluss 2 er 10. Så kommer resten.');
  expect(screen.getByRole('img', { name: '8 pluss 2 er 10. Så kommer resten.' })).toBeVisible();
  expect(screen.getByText('Hva er 8 + 7?')).toBeVisible();
  think();
  press('Riktig');
  expect(tell).toHaveBeenCalledExactlyOnceWith('helped');
  expect(screen.getByRole('status')).toHaveTextContent('Det holder.');
  expect(goOn()).toHaveFocus();
  fireEvent.click(goOn());
  expect(move).toHaveBeenCalledOnce();
  expect(screen.getByRole('status')).toHaveTextContent('Hva er 8 + 7?');
});

it('shows how after the last miss, tells at once, and lets the player go on after two seconds', () => {
  const { unmount } = render(<Task />);
  think();
  press('Feil');
  think();
  press('Feil');
  expect(tell).toHaveBeenCalledExactlyOnceWith('shown');
  expect(screen.queryByRole('button', { name: 'Riktig' })).toBeNull();
  expect(goOn()).toHaveFocus();
  fireEvent.click(goOn());
  expect(move).not.toHaveBeenCalled();
  pass(5);
  expect(screen.getByText('8 + 7 = 15')).toBeVisible();
  // It never goes on by itself.
  pass(60);
  expect(move).not.toHaveBeenCalled();
  fireEvent.click(goOn());
  expect(move).toHaveBeenCalledOnce();
  unmount();
  expect(tell).toHaveBeenCalledOnce();
});

it('takes two quick presses as one answer, and one step on', () => {
  render(<Task takes={2} />);
  think();
  const wrong = screen.getByRole('button', { name: 'Feil' });
  act(() => {
    wrong.click();
    wrong.click();
  });
  expect(screen.getByRole('button', { name: 'Feil' })).toBeDisabled();
  expect(screen.getByRole('status')).toHaveTextContent('Hva er 8 + 7?');
  pass(2);
  expect(screen.getByRole('status')).toHaveTextContent('For kort.');
  think();
  press('Riktig');
  pass(2);
  const on = goOn();
  act(() => {
    on.click();
    on.click();
  });
  expect(move).toHaveBeenCalledOnce();
  expect(tell).toHaveBeenCalledExactlyOnceWith('helped');
});

it('tells when the player leaves while the scene still shows the answer, or after a miss', () => {
  const first = render(<Task takes={3} />);
  think();
  press('Riktig');
  expect(tell).not.toHaveBeenCalled();
  first.unmount();
  expect(tell).toHaveBeenCalledExactlyOnceWith('alone');
  pass(10);
  expect(tell).toHaveBeenCalledOnce();

  tell.mockClear();
  const second = render(<Task />);
  think();
  press('Feil');
  second.unmount();
  expect(tell).toHaveBeenCalledExactlyOnceWith('shown');

  tell.mockClear();
  render(<Task />).unmount();
  expect(tell).not.toHaveBeenCalled();
});

it('tells when the page is put away or closed, and only once', () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const away = () => act(() => void document.dispatchEvent(new Event('visibilitychange')));
  const closes = () => act(() => void window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false })));
  const first = render(<Task takes={3} />);
  think();
  press('Riktig');
  away();
  expect(tell).toHaveBeenCalledExactlyOnceWith('alone');
  pass(5);
  closes();
  first.unmount();
  expect(tell).toHaveBeenCalledOnce();

  // After a miss the player may come back and do it. Only a page that is closed ends the task.
  tell.mockClear();
  const second = render(<Task />);
  hidden.mockReturnValue(false);
  think();
  press('Feil');
  hidden.mockReturnValue(true);
  away();
  expect(tell).not.toHaveBeenCalled();
  closes();
  expect(tell).toHaveBeenCalledOnce();
  second.unmount();
  expect(tell).toHaveBeenCalledOnce();
  hidden.mockRestore();
});

it('sees a click, and counts neither hidden time nor time before the question is ready', () => {
  const { rerender } = render(<Task ready={false} />);
  think();
  expect(screen.getByRole('button', { name: 'Feil' })).toBeDisabled();
  rerender(<Task />);
  pass(1);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
  pass(100);
  hidden.mockReturnValue(false);
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
  press('Feil');
  pass(1);
  press('Feil');
  expect(tell).toHaveBeenCalledExactlyOnceWith('clicked');
  hidden.mockRestore();
});

it('does nothing more when the host takes over', () => {
  move.mockReturnValueOnce(false);
  render(<Task />);
  press('Riktig');
  fireEvent.click(goOn());
  fireEvent.click(goOn());
  expect(move).toHaveBeenCalledOnce();
  expect(screen.getByRole('status')).toHaveTextContent('Det holder.');
});

it('gives the focus back to where the answer was made', () => {
  render(<Task takes={1} />);
  const wrong = screen.getByRole('button', { name: 'Feil' });
  wrong.focus();
  press('Feil');
  // A browser lets go of a button that is disabled.
  act(() => wrong.blur());
  pass(1);
  expect(wrong).toHaveFocus();
});
