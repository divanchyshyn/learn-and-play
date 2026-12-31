import { expect, it } from 'vitest';
import { edge } from '../../driving/world';
import { landAt } from '../harbour/land';
import { Solid } from '../solid';
import { Panes, raise } from './houses';
import { road } from './road';
import { BRIDGE, builtAt, onBridge, overlap, reach, sites, topOfSite } from './sites';
import { forest } from './trees';

const all = sites();

it('has a town, a village and a church', () => {
  expect(all.length).toBeGreaterThan(75);
  expect(all.length).toBeLessThan(330);
  expect(all.filter(({ kind }) => kind === 'church')).toHaveLength(1);
  expect(all.filter(({ kind }) => kind === 'boathouse').length).toBeGreaterThan(5);
});

it('builds on land, with a floor above the ground in front, and never where a boat can go', () => {
  for (const site of all) {
    const where = `${site.kind} at ${site.x.toFixed(0)}, ${site.z.toFixed(0)}`;
    if (site.kind !== 'boathouse' && site.kind !== 'wharf') expect(landAt(site.x, site.z), where).toBeGreaterThan(0.5);
    expect(site.y, where).toBeGreaterThan(1.5);
    expect(site.y - site.foot, where).toBeLessThan(9);
    expect(Math.hypot(site.x, site.z) - reach(site), where).toBeGreaterThan(edge(Math.atan2(-site.z, site.x)) + 15);
  }
});

it('never builds two in the same place', () => {
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) if (overlap(all[i]!, all[j]!)) throw new Error(`${all[i]!.kind} and ${all[j]!.kind} at ${all[i]!.x.toFixed(0)}, ${all[i]!.z.toFixed(0)}`);
  }
});

it('is light to draw, and no higher than it says', () => {
  const [solid, panes] = [new Solid(), new Panes()];
  for (const site of all) raise(solid, panes, site);
  const [walls, glass] = [solid.build(), panes.build()];
  expect((walls.index!.count + glass.getAttribute('position').count) / 3).toBeLessThan(45_000);
  walls.computeBoundingBox();
  expect(walls.boundingBox!.max.y).toBeLessThanOrEqual(Math.max(...all.map(topOfSite)));
});

it('knows how high the roofs are for what flies over them', () => {
  for (const site of all) expect(builtAt(site.x, site.z)).toBeGreaterThanOrEqual(topOfSite(site));
  expect(builtAt(0, -100, 8)).toBe(0);
});

it('builds the bridge and the road where no boat gets, and no house stands on the road', () => {
  const { points } = road();
  for (const [x, , z] of points) {
    expect(Math.hypot(x, z)).toBeGreaterThan(edge(Math.atan2(-z, x)) + 15);
    for (const site of all) if (Math.hypot(x - site.x, z - site.z) < Math.min(site.wide, site.deep) / 2 + 1.5) throw new Error(`${site.kind} on the road at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  }
  const [x, , z] = onBridge(0.5);
  expect(builtAt(x, z)).toBeGreaterThan(BRIDGE.tower);
});

it('grows trees on the ground, clear of the houses', () => {
  const trees = forest().flat();
  expect(trees.length).toBeGreaterThan(900);
  for (const { x, y, z } of trees) {
    expect(Math.abs(landAt(x, z) - y)).toBeLessThan(7);
    for (const site of all) expect(Math.hypot(x - site.x, z - site.z)).toBeGreaterThan(reach(site));
  }
});
