import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { newProgress, progress } from '../progress';
import { writeProgress } from '../progress/saved';
import GrownUps from './GrownUps';

beforeEach(() => progress.store.setState(newProgress(), true));

const file = (text: string) => new File([text], 'lek-og-laer.json', { type: 'application/json' });

it('turns a topic on and off, and back to the learning order', async () => {
  const user = userEvent.setup();
  render(<GrownUps />);
  const tables = within(screen.getByRole('group', { name: 'Gangetabellen' }));
  expect(tables.getByRole('radio', { name: 'Automatisk' })).toBeChecked();
  expect(tables.getByText('Åpner senere')).toBeVisible();
  await user.click(tables.getByRole('radio', { name: 'På' }));
  expect(progress.store.getState().switches).toMatchObject({ table2: true, table9: true });
  expect(progress.store.getState().switches).not.toHaveProperty('divide2');
  await user.click(tables.getByRole('radio', { name: 'Av' }));
  expect(tables.getByText('Øves ikke')).toBeVisible();
  await user.click(tables.getByRole('radio', { name: 'Automatisk' }));
  expect(progress.store.getState().switches).toEqual({});
});

it('asks before a file takes the place of what is there', async () => {
  const user = userEvent.setup();
  render(<GrownUps />);
  const text = writeProgress({ ...newProgress(), kroner: 345 });
  const input = screen.getByLabelText('Fil å hente');
  await user.upload(input, file(text));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Avbryt' }));
  expect(progress.store.getState().kroner).toBe(20);
  await user.upload(input, file(text));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Hent fra fila' }));
  expect(progress.store.getState().kroner).toBe(345);
  expect(screen.getByText('Alt er hentet fra fila.')).toBeVisible();
});

it('leaves everything as it was when the file is of no use', async () => {
  const user = userEvent.setup();
  render(<GrownUps />);
  await user.upload(screen.getByLabelText('Fil å hente'), file('{"app":"something-else"}'));
  await waitFor(() => expect(screen.getByText(/ikke en fil fra Lek og lær/)).toBeVisible());
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(progress.store.getState().kroner).toBe(20);
});
