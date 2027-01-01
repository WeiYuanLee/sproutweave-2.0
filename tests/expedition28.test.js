import test from 'node:test';
import assert from 'node:assert/strict';
import { expedition28Objective } from '../src/expedition28-objectives.js';
const map = entries => new Map(entries);
test('maple-glow needs two forests and adjacent food', () => {
  const ok = map([['0,0','tree'],['1,0','tree'],['3,0','tree'],['4,0','tree'],['1,1','flower']]);
  assert.equal(expedition28Objective('maple-glow', ok).complete, true);
  const one = map([['0,0','tree'],['1,0','tree'],['1,1','flower']]);
  assert.equal(expedition28Objective('maple-glow', one).complete, false);
});
test('stardew-night needs connected wetland and shore', () => {
  const ok = map([['0,0','water'],['1,0','water'],['2,0','water'],['1,1','flower']]);
  assert.equal(expedition28Objective('stardew-night', ok).complete, true);
  const split = map([['0,0','water'],['2,0','water'],['4,0','water'],['1,1','flower']]);
  assert.equal(expedition28Objective('stardew-night', split).complete, false);
});
test('sand-oasis needs limited water and green belt', () => {
  const ok = map([['0,0','water'],['1,0','water'],['0,1','tree'],['1,1','flower']]);
  assert.equal(expedition28Objective('sand-oasis', ok).complete, true);
  const tooMuch = map([['0,0','water'],['1,0','water'],['2,0','water'],['3,0','water'],['4,0','water'],['0,1','tree'],['1,1','flower']]);
  assert.equal(expedition28Objective('sand-oasis', tooMuch).complete, false);
});
test('unknown island and empty objects never complete', () => {
  assert.equal(expedition28Objective('nope', new Map()).complete, false);
  assert.equal(expedition28Objective('maple-glow', new Map()).complete, false);
});
