import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { vehicles } from '../vehicles/registry';
import { Empty } from './Empty';

const energy = vehicles.find(({ slug }) => slug === 'tugboat')!.drives!;

it('tells that the tank is empty, and leads to the pump or home', async () => {
  const user = userEvent.setup();
  const [fill, tow] = [vi.fn(), vi.fn()];
  const { rerender } = render(<Empty energy={energy} onFill={fill} onTow={tow} />);
  expect(screen.getByText('Tanken er tom.')).toBeVisible();
  await user.click(screen.getByRole('button', { name: 'Fyll på' }));
  expect(fill).toHaveBeenCalledOnce();
  await user.click(screen.getByRole('button', { name: 'Slep meg hjem' }));
  expect(tow).toHaveBeenCalledOnce();
  rerender(<Empty energy={energy} onFill={fill} />);
  expect(screen.queryByRole('button', { name: 'Slep meg hjem' })).toBeNull();
});
