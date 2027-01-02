import { useState } from 'react';
import { games } from '../games/registry';
import { useLanguage, useWords } from '../language/useLanguage';
import { HOWS } from '../maths';
import { dateOf, progress, useProgress } from '../progress';
import { Button } from '../ui';
import { daysView, endedAs, lastShift, minutesOf, RUSHING, strandsPractised, strandsView, talksOf, tasksLately, topicName, totalOf, ENOUGH } from './overview';
import type { Counts, Named, Resting, StrandView, Talk } from './overview';
import { OVERVIEW } from './overviewWords';
import { ShiftChoices, TopicChoice } from './Settings';
import type { TopicView } from './topics';
import styles from './Overview.module.css';

const MOST_NAMES = 3;

/** One bar for the tasks, in the four ways they ended. The numbers stand beside it, so it says nothing to a screen reader. */
function Bar({ counts, of }: { counts: Counts; of: number }) {
  return (
    <span className={styles.track} aria-hidden="true">
      {HOWS.map((how, i) => counts[i]! > 0 && <span key={how} data-how={how} style={{ width: `${(counts[i]! / of) * 100}%` }} />)}
    </span>
  );
}

const Swatch = ({ how }: { how: string }) => <span className={styles.swatch} data-how={how} aria-hidden="true" />;

/** The colours with their names, and here their numbers. */
function Legend({ counts }: { counts?: Counts }) {
  const t = useWords(OVERVIEW);
  return (
    <ul className={styles.legend}>
      {HOWS.map((how) => (
        <li key={how}><Swatch how={how} />{t.how[how]}{counts && <> <b>{endedAs(counts, how)}</b></>}</li>
      ))}
    </ul>
  );
}

function Today({ today }: { today: string }) {
  const language = useLanguage();
  const t = useWords(OVERVIEW);
  const days = useProgress((p) => p.days);
  const shifts = useProgress((p) => p.shifts);
  const now = daysView(days, today).at(-1)!;
  const total = totalOf(now.counts);
  const shift = lastShift(shifts);
  const names = shift?.games.flatMap((slug) => games.find((game) => game.slug === slug)?.title[language] ?? []) ?? [];
  return (
    <section className={styles.section}>
      <h2>{t.today}</h2>
      <p>{total === 0 && now.seconds === 0 ? t.nothingToday : t.todayLine(minutesOf(now.seconds), total)}</p>
      {total > 0 && <Bar counts={now.counts} of={total} />}
      {total > 0 && <Legend counts={now.counts} />}
      {shift && names.length > 0 && (
        <p className={styles.soft}>
          {shift.date === null ? t.shiftBefore(names) : t.shiftNow(shift.date === today, dayName(shift.date, language), shift.done, shift.jobs, names)}
        </p>
      )}
    </section>
  );
}

const FORMATS = {
  nb: new Intl.DateTimeFormat('nb', { weekday: 'short', day: 'numeric' }),
  en: new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric' }),
};

function dayName(date: string, language: 'nb' | 'en'): string {
  const [year, month, day] = date.split('-').map(Number);
  return FORMATS[language].format(new Date(year!, month! - 1, day!, 12));
}

function TalkCard({ talk, topics, rushed }: { talk: Talk; topics: readonly TopicView[]; rushed: boolean }) {
  const language = useLanguage();
  const t = useWords(OVERVIEW);
  const { kind, topic, count, total, example } = talk;
  const name = topic ? topicName(topic, language) : '';
  if (kind === 'clicked') {
    const easier = topics.find(({ id }) => id === topic);
    return (
      <li className={styles.card}>
        <h3>{t.clickedTitle(count, total)}</h3>
        <p>{t.clickedText}</p>
        {rushed && <p>{t.rushed}</p>}
        <ShiftChoices />
        {easier && <p>{t.easier(name)}</p>}
        {easier && <TopicChoice topic={easier} />}
      </li>
    );
  }
  return (
    <li className={styles.card}>
      <h3>{kind === 'shown' ? t.shownTitle(name, count) : kind === 'helped' ? t.helpedTitle(name, count) : t.goodTitle(name, count, total)}</h3>
      {kind === 'good' && <p>{t.goodText}</p>}
      {kind === 'helped' && <p>{t.helpedText}</p>}
      {example && <p>{t.example(example.seen, example.text)}</p>}
      {example && <p className={styles.soft}>{example.how}</p>}
    </li>
  );
}

function Talking({ today, topics }: { today: string; topics: readonly TopicView[] }) {
  const language = useLanguage();
  const t = useWords(OVERVIEW);
  const memory = useProgress((p) => p.memory);
  const days = useProgress((p) => p.days);
  const talks = talksOf(memory, days, progress.course(), today, language);
  return (
    <section className={styles.section}>
      <h2>{t.talk}</h2>
      {talks.length === 0 && <p>{tasksLately(days, today) < ENOUGH ? t.tooEarly : t.nothingStands}</p>}
      {talks.length > 0 && (
        <ul className={styles.cards}>
          {talks.map((talk) => <TalkCard key={talk.kind} talk={talk} topics={topics} rushed={memory.rushed > RUSHING} />)}
        </ul>
      )}
    </section>
  );
}

function Line({ label, skills }: { label: string; skills: readonly Named[] }) {
  const t = useWords(OVERVIEW);
  if (skills.length === 0) return null;
  return (
    <div className={styles.line}>
      <dt>{label}</dt>
      <dd>{t.more(skills.slice(0, MOST_NAMES).map(({ name }) => name), skills.length - MOST_NAMES)}</dd>
    </div>
  );
}

function Strand({ view }: { view: StrandView }) {
  const language = useLanguage();
  const t = useWords(OVERVIEW);
  const [turnedOn, setTurnedOn] = useState('');
  const { strand, stage, done, off, now, untried, good, needs, next, rests } = view;
  // Said once for each reason, and then what it holds for.
  const reasons = new Map<string, Resting[]>();
  for (const rest of rests) {
    const reason = rest.why === 'early' ? t.restsEarly(rest.behind.map((other) => t.strand[other].toLowerCase())) : t.restsTired;
    reasons.set(reason, [...(reasons.get(reason) ?? []), rest]);
  }
  return (
    <li className={styles.card}>
      <h3>{t.strand[strand]}{!off && <span className={styles.soft}> · {done ? t.allDone : t.stage(stage)}</span>}</h3>
      {off && <p>{t.off}</p>}
      {now && <p>{t.now(now.name, now.example)}</p>}
      {untried && !off && <p className={styles.soft}>{t.untried}</p>}
      <dl className={styles.lines}>
        <Line label={t.good} skills={good} />
        <Line label={t.needs} skills={needs} />
        <Line label={t.next} skills={next.filter(({ id }) => id !== now?.id)} />
      </dl>
      {[...reasons].map(([reason, held]) => (
        <div key={reason} className={styles.rest}>
          <p><b>{t.rests}</b> {reason}:</p>
          <ul>
            {held.map(({ topic, skills, known }) => {
              const title = topicName(topic, language);
              return (
                <li key={topic}>
                  <span>
                    {t.more(skills.slice(0, MOST_NAMES).map(({ name }) => name), skills.length - MOST_NAMES)}
                    {known && <span className={styles.soft}> ({t.known})</span>}
                  </span>
                  <Button
                    aria-label={t.switchOnFor(title)}
                    onClick={() => {
                      progress.switchSkills(skills.map(({ id }) => id), true);
                      setTurnedOn(title);
                    }}
                  >
                    {t.switchOn}
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <p role="status" className={styles.soft}>{turnedOn && t.switchedOn(turnedOn)}</p>
    </li>
  );
}

function Going() {
  const language = useLanguage();
  const t = useWords(OVERVIEW);
  const memory = useProgress((p) => p.memory);
  const strands = strandsView(memory, progress.course(), language);
  return (
    <section className={styles.section}>
      <h2>{t.going}</h2>
      {strands.some(({ rests }) => rests.length > 0) && <p>{t.restsText}</p>}
      <ul className={styles.cards}>
        {strands.map((view) => <Strand key={view.strand} view={view} />)}
      </ul>
    </section>
  );
}

function Table({ title, first, rows, minutes }: { title: string; first: string; rows: readonly { key: string; name: string; counts: Counts; minutes?: number }[]; minutes?: boolean }) {
  const t = useWords(OVERVIEW);
  const most = Math.max(1, ...rows.map(({ counts }) => totalOf(counts)));
  return (
    <table className={styles.table}>
      <caption>{title}</caption>
      <thead>
        <tr>
          <th scope="col">{first}</th>
          <td aria-hidden="true" />
          {HOWS.map((how) => <th key={how} scope="col" className={styles.count}><Swatch how={how} /><span className="visually-hidden">{t.how[how]}</span></th>)}
          {minutes && <th scope="col" className={styles.count}><abbr title={t.minutesLong}>{t.minutes}</abbr></th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key}>
            <th scope="row">{row.name}</th>
            <td className={styles.barCell} aria-hidden="true"><Bar counts={row.counts} of={most} /></td>
            {row.counts.map((count, i) => <td key={HOWS[i]} className={styles.count} data-none={count === 0 || undefined}>{count}</td>)}
            {minutes && <td className={styles.count} data-none={row.minutes === 0 || undefined}>{row.minutes}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Days({ today }: { today: string }) {
  const language = useLanguage();
  const t = useWords(OVERVIEW);
  const days = useProgress((p) => p.days);
  const strands = strandsPractised(days, today);
  return (
    <details className={styles.fold}>
      <summary><h2>{t.days}</h2></summary>
      <div className={styles.section}>
        <p className={styles.soft}>{t.howMeans}</p>
        <Legend />
        <Table
          title={t.byDay}
          first={t.day}
          minutes
          rows={daysView(days, today).map(({ date, counts, seconds }) => ({ key: date, name: dayName(date, language), counts, minutes: minutesOf(seconds) }))}
        />
        {strands.length === 0
          ? <p>{t.noDays}</p>
          : <Table title={t.byStrand} first={t.strandColumn} rows={strands.map(({ strand, counts }) => ({ key: strand, name: t.strand[strand], counts }))} />}
      </div>
    </details>
  );
}

/** What was done, how it goes and what to talk about. Only read: nothing here changes what the player is shown, but for what an adult presses. */
export function Overview({ topics }: { topics: readonly TopicView[] }) {
  const today = dateOf(new Date());
  return (
    <>
      <Today today={today} />
      <Talking today={today} topics={topics} />
      <Going />
      <Days today={today} />
    </>
  );
}
