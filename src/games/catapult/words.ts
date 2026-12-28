import { problemText } from '../../maths';
import type { Landing, Shot } from './rules';

/** What the player is told and asked. */
export function task({ kind, problem, target, start, step, known }: Shot): string {
  const { b } = problem;
  switch (kind) {
    case 'more': return `Vinsjen står på ${start} m. Containerne er ${target} m unna. Hvor mange meter mer?`;
    case 'less': return `Vinsjen står på ${start} m. Containerne er ${target} m unna. Hvor mange meter mindre?`;
    case 'out': return `Containerne lå på ${known} m. De drev ${b} m lenger ut. Hvor er de nå?`;
    case 'in': return `Containerne lå på ${known} m. De drev ${b} m nærmere. Hvor er de nå?`;
    case 'turns': return `En runde med sveiva gir ${step} m. Containerne er ${target} m unna. Hvor mange runder?`;
    case 'buoys': return `Det er ${b} m mellom bøyene. Containerne er ved bøye ${problem.a}. Hvor langt er det?`;
    case 'twice': return `Forrige skudd gikk ${known} m. Nå er det dobbelt så langt.`;
    case 'half': return `Forrige skudd gikk ${known} m. Nå er det halvparten så langt.`;
    case 'round':
      return target % 10 === 5
        ? `Containerne begynner ved ${target} m. Sveiva stopper bare på hele tiere. Rund opp.`
        : `Containerne er ${target} m unna. Sveiva stopper bare på hele tiere. Kom så nær du kan.`;
    case 'estimate':
      return `Containerne lå på ${known} m. De drev ${b} m ${problem.operation === 'estimate-plus' ? 'lenger ut' : 'nærmere'}. Omtrent hvor er de nå?`;
  }
}

/** What happened to a shot. */
export function result({ problem }: Shot, { at, off, hit }: Landing): string {
  if (hit) return `Treff! ${problemText(problem, String(problem.answer))}`;
  return `Skuddet landet på ${at} m. ${Math.abs(off)} m for ${off < 0 ? 'kort' : 'langt'}.`;
}

/** The same line for the voice. */
export const spoken = (line: string): string =>
  line
    .replace(/ m(?=[ .,])/g, ' meter')
    .replace(' = ', ' er ').replace(' ≈ ', ' er omtrent ').replace(' + ', ' pluss ').replace(' − ', ' minus ').replace(' × ', ' ganger ').replace(' : ', ' delt på ');
