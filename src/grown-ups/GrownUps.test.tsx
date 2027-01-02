import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it } from 'vitest';
import { emptyMemory, SKILL_IDS, SKILLS } from '../maths';
import { dateOf, newProgress, progress } from '../progress';
import { writeProgress } from '../progress/saved';
import GrownUps from './GrownUps';

beforeEach(() => progress.store.setState(newProgress(), true));

const file = (text: string) => new File([text], 'lek-og-laer.json', { type: 'application/json' });

it('turns a topic on and off, and back to the learning order', async () => {
  const user = userEvent.setup();
  render(<GrownUps />);
  await user.click(screen.getByRole('heading', { name: 'Hva som øves' }));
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
  await user.click(screen.getByRole('heading', { name: 'Lagring' }));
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
  await user.click(screen.getByRole('heading', { name: 'Lagring' }));
  await user.upload(screen.getByLabelText('Fil å hente'), file('{"app":"something-else"}'));
  await waitFor(() => expect(screen.getByText(/ikke en fil fra Lek og lær/)).toBeVisible());
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(progress.store.getState().kroner).toBe(20);
});

it('says that it is too early when nothing has happened', () => {
  render(<GrownUps />);
  expect(screen.getByText('Ingenting ennå i dag.')).toBeVisible();
  expect(screen.getByText(/for tidlig å si noe/)).toBeVisible();
  expect(screen.getAllByText('Ingen svar å gå etter ennå.').length).toBeGreaterThan(0);
});

it('turns on what rests, from where it says why', async () => {
  const user = userEvent.setup();
  const facts = Object.fromEntries(SKILLS.filter(({ strand }) => strand === 'number').flatMap((skill) => [...skill.facts.keys()].map((fact) => [fact, { strength: 5, last: 1 }])));
  progress.store.setState({ ...newProgress(), memory: { ...emptyMemory(), opened: SKILL_IDS, facts } }, true);
  render(<GrownUps />);
  expect(screen.getByText(/Ingenting går tapt/)).toBeVisible();
  const [first] = screen.getAllByRole('button', { name: /^Slå på / });
  const topic = first!.getAttribute('aria-label')!.replace('Slå på ', '');
  await user.click(first!);
  expect(Object.values(progress.store.getState().switches)).toContain(true);
  expect(screen.getByText((text) => text.startsWith(`${topic} er slått på.`))).toBeVisible();
});

it('says plainly that much was clicked through, with the length of a shift right there', () => {
  progress.store.setState({ ...newProgress(), days: { [dateOf(new Date())]: { seconds: 300, tasks: { tables: [4, 0, 0, 8] } } } }, true);
  render(<GrownUps />);
  expect(screen.getByRole('heading', { name: '8 av 12 oppgaver ble klikket forbi' })).toBeVisible();
  const card = screen.getByRole('heading', { name: /klikket forbi/ }).closest('li')!;
  expect(within(card).getByRole('radio', { name: 'Uten skift' })).toBeVisible();
  expect(within(card).getByRole('group', { name: 'Gangetabellen' })).toBeVisible();
});
