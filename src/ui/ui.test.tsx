import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, Keypad, NumberLine, Purse, ReadAloud } from '.';
import { progress } from '../progress';
import { marksBetween } from './NumberLine';
import { pickVoice } from './speech';

function TestKeypad({ onSubmit, disabled }: { onSubmit: (value: number) => void; disabled?: boolean }) {
  const [value, setValue] = useState<number | null>(null);
  return <Keypad value={value} onChange={setValue} onSubmit={onSubmit} maxDigits={3} disabled={disabled} />;
}

describe('Keypad', () => {
  it('takes presses on the screen, with no field that opens the keyboard of a phone', async () => {
    const submit = vi.fn();
    const { container } = render(<TestKeypad onSubmit={submit} />);
    for (const name of ['0', '4', '2', 'Slett', '8', 'Klar']) await userEvent.click(screen.getByRole('button', { name }));
    expect(submit).toHaveBeenCalledExactlyOnceWith(48);
    expect(container.querySelector('input, textarea, [contenteditable]')).toBeNull();
  });

  it('takes a physical keyboard, also after a press on the screen', async () => {
    const submit = vi.fn();
    render(<TestKeypad onSubmit={submit} />);
    await userEvent.keyboard('{Enter}');
    await userEvent.click(screen.getByRole('button', { name: '1' }));
    await userEvent.keyboard('23456{Backspace}{Enter}');
    expect(submit).toHaveBeenCalledExactlyOnceWith(12);
  });

  it('does nothing when it is turned off', async () => {
    const submit = vi.fn();
    render(<TestKeypad onSubmit={submit} disabled />);
    await userEvent.keyboard('5{Enter}');
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole('status', { name: 'Svar' })).not.toHaveTextContent('5');
  });
});

describe('NumberLine', () => {
  it('moves with the arrow keys, and stops at the ends', () => {
    const change = vi.fn();
    render(<NumberLine min={0} max={100} value={95} snap={5} onChange={change} />);
    const line = screen.getByRole('slider');
    fireEvent.keyDown(line, { key: 'ArrowLeft' });
    fireEvent.keyDown(line, { key: 'PageUp' });
    expect(change.mock.calls).toEqual([[90], [100]]);
  });

  it('never tells a screen reader a number that is hidden', () => {
    const { rerender } = render(<NumberLine min={0} max={20} value={13} hideValue onChange={vi.fn()} />);
    const line = screen.getByRole('slider');
    expect(line).toHaveAttribute('aria-valuetext', 'Mellom midten og 20');
    expect(line).not.toHaveAttribute('aria-valuenow', '13');
    rerender(<NumberLine min={0} max={20} value={10} hideValue onChange={vi.fn()} />);
    expect(line).toHaveAttribute('aria-valuetext', 'På midten');
  });

  it('puts marks on round numbers', () => {
    expect(marksBetween(7, 31, 10)).toEqual([10, 20, 30]);
  });
});

it('shows what was earned, but not what was spent', () => {
  const { rerender } = render(<Purse amount={20} />);
  expect(screen.queryByText(/^\+/)).toBeNull();
  rerender(<Purse amount={35} />);
  expect(screen.getByText('+15')).toBeVisible();
  rerender(<Purse amount={5} />);
  expect(screen.queryByText(/^\+/)).toBeNull();
});

it('closes a dialog with the cross and a press outside', async () => {
  const close = vi.fn();
  render(<Dialog title="Kart" onClose={close}><p>Inne</p></Dialog>);
  await userEvent.click(screen.getByText('Inne'));
  expect(close).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Lukk' }));
  await userEvent.click(screen.getByRole('dialog', { name: 'Kart' }));
  expect(close).toHaveBeenCalledTimes(2);
});

it('prefers bokmål, and a voice on the device', () => {
  const voices = [['en-GB', true], ['nn-NO', true], ['nb-NO', false], ['nb-NO', true]].map(([lang, localService]) => ({ lang, localService }) as SpeechSynthesisVoice);
  expect(pickVoice(voices, 'nb')).toBe(voices[3]);
  expect(pickVoice(voices.slice(0, 1), 'nb')).toBeNull();
  expect(pickVoice(voices, 'en')).toBe(voices[0]);
  expect(pickVoice(voices.slice(1), 'en')).toBeNull();
});

it('has no button for reading when the only voices are foreign', () => {
  let voices: { lang: string; localService: boolean }[] = [];
  let found = () => undefined as void;
  vi.stubGlobal('SpeechSynthesisUtterance', class {});
  vi.stubGlobal('speechSynthesis', { getVoices: () => voices, cancel: () => undefined, addEventListener: (_: string, call: () => void) => { found = call; }, removeEventListener: () => undefined });
  render(<ReadAloud text="Hei" />);
  // Not known yet: it may come.
  expect(screen.getByRole('button', { name: 'Les høyt' })).toBeVisible();
  voices = [{ lang: 'en-GB', localService: true }];
  act(() => found());
  expect(screen.queryByRole('button')).toBeNull();
  act(() => progress.setLanguage('en'));
  expect(screen.getByRole('button', { name: 'Read aloud' })).toBeVisible();
  act(() => progress.setLanguage('nb'));
  voices = [...voices, { lang: 'nb-NO', localService: true }];
  act(() => found());
  expect(screen.getByRole('button', { name: 'Les høyt' })).toBeVisible();
  cleanup();
  vi.unstubAllGlobals();
});
