import { render, screen } from '@testing-library/react';
import { act } from 'react';
import { expect, it } from 'vitest';
import { progress } from '../progress';
import { Stage } from './Stage';

it('says in both languages that 3D cannot be shown', () => {
  // The test browser has no WebGL.
  render(<Stage label="Havna">{null}</Stage>);
  expect(screen.getByText('3D-bildet kan ikke vises her.')).toBeVisible();
  act(() => progress.setLanguage('en'));
  expect(screen.getByText('The 3D picture cannot be shown here.')).toBeVisible();
});
