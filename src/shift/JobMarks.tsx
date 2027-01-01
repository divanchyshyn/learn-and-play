import { useWords } from '../language/useLanguage';
import { useProgress } from '../progress';
import { Lamps } from './Lamps';
import { activeShift } from './rules';
import { WORDS } from './words';

/** In the bar above a game: how far the job has come. Nothing is there without a shift. */
export function JobMarks({ slug }: { slug: string }) {
  const t = useWords(WORDS);
  const shift = activeShift(useProgress((p) => p.shifts));
  if (!shift?.job.open.includes(slug)) return null;
  const done = Math.min(shift.tasks, shift.job.tasks);
  return <Lamps done={done} all={shift.tasks} now label={t.tasks(done, shift.tasks)} />;
}
