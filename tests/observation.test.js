import test from 'node:test';
import assert from 'node:assert/strict';
import { observationModel } from '../src/observation.js';

const map = entries => new Map(entries);

test('empty island: no habitats, reason and hint given', () => {
  const m = observationModel(map([]));
  assert.deepEqual(m.habitats, { tree: [], flower: [], water: [] });
  assert.deepEqual(m.links, []);
  assert.ok(m.reasons.length > 0 && m.hints.length > 0);
});

test('three kinds adjacent: habitats, links, activity cells', () => {
  const objects = map([['0,0', 'tree'], ['1,0', 'flower'], ['2,0', 'water']]);
  const m = observationModel(objects, [{ cell: '0,0' }, { cell: '2,0' }, { cell: '0,0' }]);
  assert.deepEqual(m.habitats.tree, ['0,0']);
  assert.deepEqual(m.habitats.flower, ['1,0']);
  assert.deepEqual(m.habitats.water, ['2,0']);
  assert.equal(m.links.length, 2);
  assert.deepEqual(m.activityCells, ['0,0', '2,0']);
  assert.ok(m.reasons.some(r => r.includes('三類皆參與連結')));
});

test('same kind and diagonal never link, reason explains', () => {
  const objects = map([['0,0', 'tree'], ['1,0', 'tree'], ['1,1', 'flower']]);
  const m = observationModel(objects);
  assert.equal(m.links.length, 1); // tree(1,0)-flower(1,1) only; diagonal tree(0,0)-flower not counted
  const diag = observationModel(map([['0,0', 'tree'], ['1,1', 'flower']]));
  assert.equal(diag.links.length, 0);
  assert.ok(diag.reasons.some(r => r.includes('沒有和鄰近棲地相鄰')));
});

test('missing kind reported with hint', () => {
  const m = observationModel(map([['0,0', 'tree'], ['1,0', 'flower']]));
  assert.ok(m.reasons.some(r => r.includes('還沒有濕地')));
  assert.equal(m.links.length, 1);
});

test('does not mutate objects', () => {
  const objects = map([['0,0', 'tree'], ['1,0', 'water'], ['2,0', 'rock']]);
  const before = [...objects];
  observationModel(objects, [{ cell: '0,0' }]);
  assert.deepEqual([...objects], before);
});

test('route activity cells and empty visitors', async () => {
  const { observationModel } = await import('../src/observation.js');
  const objects = new Map([['0,0','tree'],['1,0','flower']]);
  const routes = new Map([['bird:0,0',['0,0','1,0']]]);
  const m = observationModel(objects, [{id:'bird:0,0',kind:'bird',cell:'0,0'}], routes);
  assert.deepEqual(m.activityCells, ['0,0','1,0']);
  assert.deepEqual(observationModel(objects, [], routes).activityCells, []);
});

test('separated three kinds: links exist but not one component claim', () => {
  // Two separate clusters, each covering kinds; wording must not claim single component.
  const objects = map([['0,0','tree'],['1,0','flower'],['5,5','flower'],['6,5','water']]);
  const m = observationModel(objects);
  assert.equal(m.links.length, 2);
  assert.ok(!m.reasons.some(r => r.includes('彼此相連')));
});

test('deer with closed allowed area never drinks', async () => {
  const { makeRoute, visitorPose } = await import('../src/behavior.js');
  const objects = new Map([['0,0','tree'],['3,0','water']]);
  const route = makeRoute({kind:'deer',cell:'0,0'}, objects, {inHome:true, allowed:(x,z)=>x<=0&&z===0});
  assert.ok(!route.shore);
  for (const t of [0,3,5,6,9]) {
    const pose = visitorPose({kind:'deer',id:'d'}, route, t, new Map(), {time:'day',weather:'clear'});
    assert.notEqual(pose.posture, 'drink');
  }
});
