import { useState } from 'react';
import { LANGUAGES } from '../language';
import type { Language } from '../language';
import { useLanguage } from '../language/useLanguage';
import { createRng, hasEquations, isSkillId, makeProblem, problemOf, problemText, SKILLS } from '../maths';
import type { Problem, SkillId } from '../maths';
import { balanceLesson, lessonOf, lineLesson, partsLesson, Picture } from '../teach';
import type { Lesson } from '../teach';
import { Button } from '../ui';
import styles from './Lessons.module.css';

/** One of every way a picture can be drawn. */
const PROBLEMS: readonly Problem[] = [
  problemOf('plus', 5, 3), problemOf('plus', 8, 7), problemOf('plus', 12, 5), problemOf('plus', 8, 7, 'b'), problemOf('plus', 13, 7, 'b'),
  problemOf('minus', 9, 4), problemOf('minus', 15, 7), problemOf('minus', 14, 9), problemOf('minus', 17, 13), problemOf('minus', 15, 7, 'b'), problemOf('minus', 15, 7, 'a'),
  problemOf('plus', 30, 40), problemOf('plus', 47, 28), problemOf('plus', 37, 45, 'b'), problemOf('plus', 40, 30, 'b'), problemOf('plus', 35, 40, 'b'),
  problemOf('minus', 82, 35), problemOf('minus', 52, 48), problemOf('minus', 45, 25), problemOf('minus', 82, 35, 'b'),
  problemOf('plus', 347, 285), problemOf('plus', 380, 50), problemOf('minus', 1000, 365), problemOf('minus', 503, 498), problemOf('minus', 712, 345, 'b'),
  problemOf('times', 7, 8), problemOf('times', 9, 8), problemOf('times', 2, 7), problemOf('times', 3, 4), problemOf('times', 4, 6),
  problemOf('times', 5, 7), problemOf('times', 5, 5), problemOf('times', 10, 6), problemOf('times', 1, 6),
  problemOf('divide', 56, 7), problemOf('divide', 90, 9), problemOf('divide', 12, 6), problemOf('divide', 8, 2), problemOf('times', 7, 8, 'b'),
  problemOf('double', 4, 2), problemOf('double', 7, 2), problemOf('double', 37, 2), problemOf('double', 48, 2), problemOf('double', 40, 2),
  problemOf('halve', 12, 2), problemOf('halve', 16, 2), problemOf('halve', 74, 2), problemOf('halve', 60, 2),
  makeProblem('round100', createRng(1), 'round10/7'), makeProblem('round100', createRng(1), 'round10/5'),
  makeProblem('estimate100', createRng(2), 'plus100/estimate'), makeProblem('estimate100', createRng(5), 'minus100/estimate'),
  makeProblem('money1000', createRng(3), 'money1000/change'),
];

function Pair({ name, make }: { name: string; make: (language: Language) => Lesson }) {
  const [round, setRound] = useState(0);
  const lesson = make(useLanguage());
  return (
    <article className={styles.pair} data-lesson={name}>
      <p className={styles.name}>{name} <Button look="quiet" onClick={() => setRound(round + 1)}>Show again</Button></p>
      <Picture lesson={lesson} form="help" />
      <Picture key={round} lesson={lesson} form="show" />
      {LANGUAGES.map((language) => {
        const { help, show } = make(language);
        return <p key={language} lang={language} className={styles.says}><b>{language}</b> {help.says} <b>/</b> {show.says}</p>;
      })}
    </article>
  );
}

/** Every picture that helps, in both forms and with what is said in both languages. */
export function Lessons() {
  const language = useLanguage();
  const [all, setAll] = useState(false);
  const [skill, setSkill] = useState<SkillId>('plus20');
  const [seed, setSeed] = useState(1);
  const any = makeProblem(skill, createRng(seed));
  return (
    <>
      <div className={styles.row}>
        <select aria-label="Skill of the picture" value={skill} onChange={(event) => isSkillId(event.target.value) && setSkill(event.target.value)}>
          {SKILLS.filter(({ id }) => hasEquations(id)).map(({ id, name }) => <option key={id} value={id}>{name[language]}</option>)}
        </select>
        <Button onClick={() => setSeed(seed + 1)}>Next picture</Button>
        <Button onClick={() => setAll(!all)}>{all ? 'Show one' : 'Show one of every kind'}</Button>
      </div>
      <div className={styles.pairs}>
        <Pair key={`${skill} ${seed}`} name={problemText(any)} make={(at) => lessonOf(any, at)} />
        {all && PROBLEMS.map((problem, i) => <Pair key={i} name={problemText(problem)} make={(at) => lessonOf(problem, at)} />)}
        {all && <Pair name="8 + ? = 5 + 6" make={(at) => balanceLesson(8, 5, 6, at)} />}
        {all && <Pair name="13 on a line to 20" make={(at) => lineLesson(13, 20, at)} />}
        {all && <Pair name="37 on a line to 100" make={(at) => lineLesson(37, 100, at)} />}
        {all && <Pair name="15 from 8 and more" make={(at) => partsLesson(15, [8], [4, 3], at)} />}
        {all && <Pair name="20 from several" make={(at) => partsLesson(20, [], [9, 6, 5], at)} />}
      </div>
    </>
  );
}
