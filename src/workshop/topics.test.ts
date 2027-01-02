import { expect, it } from 'vitest';
import { INSTALLED } from '../games/installed';
import { SKILL_IDS, SKILLS, TOPICS } from '../maths';
import type { SkillId, TopicId } from '../maths';
import { build } from '../test/builder';
import type { Played } from '../test/players';

const PLAYERS = 12;

const topics: [string, readonly SkillId[]][] = [
  // Only those that a game practises. The others come by themselves.
  ...(Object.keys(TOPICS) as TopicId[]).map((topic): [string, SkillId[]] => [TOPICS[topic].en, SKILLS.filter(({ id, topic: of }) => of === topic && INSTALLED.has(id)).map(({ id }) => id)]).filter(([, ids]) => ids.length > 0),
  ['everything', SKILL_IDS],
];

/** An adult may open numbers long before the player has come to them. The prices must still be what the games can pay. */
it.each(topics)('takes no longer when an adult turns on %s for a new player', (name, on) => {
  const runs = Array.from({ length: PLAYERS / 2 }, (_, seed) => build(seed, { sure: 8.5, wants: 'any', on }));
  const minutes = (tasks: readonly Played[]) => tasks.reduce((sum, { seconds }) => sum + seconds, 0) / 60;
  const slowest = Math.max(...runs.flat().map((parts) => minutes(parts.flat())));
  const longest = Math.max(...runs.flat(2).map(minutes));
  console.log(`${name}: at most ${slowest.toFixed(0)} minutes for a vehicle, and ${longest.toFixed(1)} for a part`);
  expect(slowest).toBeLessThanOrEqual(40);
  // Three long tasks in Roveren are nearly five minutes of it.
  expect(longest).toBeLessThanOrEqual(5.5);
});
