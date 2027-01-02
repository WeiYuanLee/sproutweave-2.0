import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENCOUNTER_ID, validateEncounter, evaluateEncounter, meetEncounter,
  chooseObserve, observeProgress, completeObserve,
  chooseShelter, shelterProgress, completeShelter, encounterRoute, journalKeys,
} from '../src/encounter.js';

const bio = (forest = 1, meadow = 1) => ({
  forest, meadow,
  forestCells: forest ? ['0,0'] : [], meadowCells: meadow ? ['1,0'] : [],
});
const bird = [{ id: 'fernfin', kind: 'bird', cell: '0,0' }];
const met = () => meetEncounter(null, 'spring');
const ev = (over = {}) => evaluateEncounter({ bio: bio(), season: 'spring', visitors: bird, state: null, ...over });

test('encounter id is stable', () => {
  assert.equal(ENCOUNTER_ID, 'returningBird');
});

test('present-first clues: torn forest, wrong season, bird away never fake presence', () => {
  const returned = completeObserve(chooseObserve(met(), { season: 'spring', time: 'day' }));
  // Forest torn down after the return: no "two birds answering" claim.
  const torn = ev({ bio: bio(0), state: returned });
  assert.equal(torn.clue, 'noForest');
  assert.equal(torn.companion, false, 'no forest, no companion claim');
  assert.equal(ev({ bio: bio(0), visitors: [], state: returned }).companion, false);
  // Wrong season outranks history.
  assert.equal(ev({ season: 'summer', state: returned }).clue, 'season');
  assert.equal(ev({ season: 'winter', state: met() }).clue, 'season');
  // Bird absent: away, for every stage, and nothing can be chosen/met.
  for (const state of [null, met(), chooseObserve(met(), { season: 'spring', time: 'day' }),
    chooseShelter(met(), { trees: 3, flowers: 2, cells: ['0,0'] }), returned]) {
    const r = ev({ visitors: [], state });
    assert.equal(r.clue, 'away');
    assert.equal(r.birdPresent, false);
    assert.equal(r.canMeet, false);
    assert.equal(r.canChoose, false);
    assert.equal(r.companion, false);
    assert.equal(r.crossHabitat, false);
  }
  // Other species do not count as the returning bird.
  assert.equal(ev({ visitors: [{ id: 'dewleaf', kind: 'frog', cell: '1,0' }] }).clue, 'away');
  assert.equal(ev({ visitors: [{ id: 'fernfin:companion', kind: 'bird', cell: '0,0' }] }).birdPresent, false);
});

test('feeding vs restless, canMeet and canChoose need the real bird now', () => {
  for (const season of ['spring', 'autumn']) {
    const fed = ev({ season });
    assert.equal(fed.clue, 'feeding', season);
    assert.equal(fed.canMeet, true, season);
    const hungry = ev({ season, bio: bio(1, 0) });
    assert.equal(hungry.clue, 'restless', 'forest without meadow is not feeding');
    assert.equal(hungry.canMeet, true, 'meeting still possible, clue just honest');
  }
  assert.equal(ev({ season: 'summer' }).canMeet, false);
  assert.equal(ev({ bio: bio(0) }).canMeet, false);
  const s = met();
  assert.equal(ev({ state: s }).clue, 'met');
  assert.equal(ev({ state: s }).canMeet, false);
  assert.equal(ev({ state: s }).canChoose, true);
  assert.equal(ev({ state: s, season: 'autumn' }).canChoose, true);
  assert.equal(ev({ state: s, season: 'summer' }).canChoose, false, 'wrong season blocks choice');
  assert.equal(ev({ state: s, bio: bio(0) }).canChoose, false, 'torn forest blocks choice');
  assert.equal(ev({ state: s, visitors: [] }).canChoose, false, 'absent bird blocks choice');
});

test('meet is idempotent and does not mutate', () => {
  const s = met();
  assert.deepEqual(s, { stage: 'met', choice: null, season: 'spring', baseline: null, mark: null, visits: 0 });
  assert.equal(meetEncounter(s, 'autumn'), s);
  assert.throws(() => meetEncounter(null, 'monsoon'), TypeError);
});

test('observe waits for an inferable return, then companion', () => {
  const s = met();
  const waiting = chooseObserve(s, { season: 'spring', time: 'day' });
  assert.deepEqual(waiting, {
    stage: 'waiting', choice: 'observe', season: 'spring', baseline: null,
    mark: { season: 'spring', time: 'day' }, visits: 0,
  }, 'no instant reward, visits unchanged');
  assert.equal(s.stage, 'met', 'input not mutated');
  assert.equal(chooseObserve(waiting, { season: 'autumn', time: 'dusk' }), waiting, 'idempotent');
  assert.throws(() => chooseObserve(met(), { season: 'spring', time: 'midnight' }), TypeError);
  assert.throws(() => chooseObserve(met(), null), TypeError);
  assert.deepEqual(journalKeys(waiting), ['met', 'observe']);
  const now = ev({ state: waiting });
  assert.equal(now.clue, 'waiting');
  assert.equal(now.waiting, true);
  assert.equal(now.companion, false, 'companion not yet');
  assert.equal(now.canChoose, false);

  const base = { season: 'spring', time: 'day', birdPresent: true, observing: true };
  assert.equal(observeProgress(waiting, base), false, 'same season+time is not a return');
  assert.equal(observeProgress(waiting, { ...base, time: 'dusk' }), true, 'later time of day');
  assert.equal(observeProgress(waiting, { ...base, season: 'autumn' }), true, 'later season');
  assert.equal(observeProgress(waiting, { ...base, time: 'dusk', birdPresent: false }), false, 'bird must be here');
  assert.equal(observeProgress(waiting, { ...base, time: 'dusk', observing: false }), false, 'must be observing');
  assert.equal(observeProgress(s, { ...base, time: 'dusk' }), false, 'only while waiting');

  const done = completeObserve(waiting);
  assert.equal(done.stage, 'returned');
  assert.equal(done.choice, 'observe');
  assert.equal(done.visits, 1);
  assert.deepEqual(done.mark, { season: 'spring', time: 'day' });
  assert.equal(waiting.stage, 'waiting', 'input not mutated');
  assert.equal(completeObserve(done), done, 'idempotent, visits not double counted');
  assert.equal(completeObserve({ ...waiting, visits: 99 }).visits, 99, 'visits bounded');
  assert.deepEqual(journalKeys(done), ['met', 'observe', 'returnedObserve']);
  const here = ev({ state: done });
  assert.equal(here.clue, 'returnedObserve');
  assert.equal(here.companion, true);
  assert.equal(here.waiting, false);
  assert.equal(chooseShelter(done, { trees: 3, flowers: 2, cells: [] }), done, 'no re-choice after return');
});

test('shelter completes only on a new cell in the bird cluster, bird present', () => {
  const s = met();
  const baseline = { trees: 3, flowers: 2, cells: ['0,0', '1,0', '2,0', '0,1'] };
  const sheltering = chooseShelter(s, baseline);
  assert.deepEqual(sheltering, {
    stage: 'sheltering', choice: 'shelter', season: 'spring',
    baseline, mark: null, visits: 0,
  });
  assert.notEqual(sheltering.baseline.cells, baseline.cells, 'cells copied');
  assert.equal(s.stage, 'met', 'input not mutated');
  assert.equal(chooseShelter(sheltering, { trees: 9, flowers: 9, cells: [] }), sheltering, 'baseline not rewritten');
  assert.equal(ev({ state: sheltering }).clue, 'sheltering');
  assert.deepEqual(journalKeys(sheltering), ['met', 'shelter']);

  const cluster = [...baseline.cells];
  assert.equal(shelterProgress(sheltering, { birdPresent: true, clusterCells: cluster }), false, 'unchanged cluster');
  assert.equal(shelterProgress(sheltering, { birdPresent: true, clusterCells: cluster.slice(1) }), false, 'shrinking is not improvement');
  assert.equal(shelterProgress(sheltering, { birdPresent: true, clusterCells: [...cluster, '1,1'], meadowCells: ['0,1', '-1,1', '1,1'] }), true, 'new adjacent cell + real meadow completes');
  assert.equal(shelterProgress(sheltering, { birdPresent: false, clusterCells: [...cluster, '1,1'] }), false, 'bird must be present');
  assert.equal(shelterProgress(sheltering, { birdPresent: true, clusterCells: null }), false);
  assert.equal(shelterProgress(s, { birdPresent: true, clusterCells: ['9,9'] }), false, 'only while sheltering');
  // Far-away planting never enters clusterCells, so it cannot complete:
  // the caller passes only the bird cluster, unchanged here.
  assert.equal(shelterProgress(sheltering, { birdPresent: true, clusterCells: cluster }), false, 'distant flower does not count');
});

test('completeShelter returns once, crossHabitat needs bird and meadow now', () => {
  const sheltering = chooseShelter(met(), { trees: 3, flowers: 2, cells: ['0,0'] });
  const done = completeShelter(sheltering);
  assert.equal(done.stage, 'returned');
  assert.equal(done.choice, 'shelter');
  assert.equal(done.visits, 1);
  assert.deepEqual(done.baseline, { trees: 3, flowers: 2, cells: ['0,0'] });
  assert.equal(sheltering.stage, 'sheltering', 'input not mutated');
  assert.equal(completeShelter(done), done, 'idempotent');
  assert.equal(completeShelter({ ...sheltering, visits: 99 }).visits, 99, 'visits bounded');
  assert.deepEqual(journalKeys(done), ['met', 'shelter', 'returnedShelter']);
  const here = ev({ state: done, routeInfo: { path: ['0,0', '0,1'], meadowSize: 3 } });
  assert.equal(here.clue, 'returnedShelter');
  assert.equal(here.crossHabitat, true);
  assert.equal(here.companion, false);
  const noMeadow = ev({ bio: bio(1, 0), state: done });
  assert.equal(noMeadow.clue, 'restless', 'meadow gone, no crossing claim');
  assert.equal(noMeadow.crossHabitat, false);
});

test('encounterRoute walks adjacent tree/flower cells to a valid >=3 meadow', () => {
  const objects = new Map([
    ['0,0', 'tree'], ['1,0', 'tree'], ['2,0', 'tree'],
    ['2,1', 'flower'], ['2,2', 'flower'], ['1,2', 'flower'],
    ['0,1', 'rock'], ['5,5', 'flower'],
  ]);
  assert.deepEqual(encounterRoute(objects, '0,0'), ['0,0', '1,0', '2,0', '2,1']);
  assert.deepEqual(encounterRoute(objects, '2,0'), ['2,0', '2,1'], 'adjacent flower');
  // Diagonal flower is not reachable.
  const diagonal = new Map([['0,0', 'tree'], ['1,1', 'flower']]);
  assert.equal(encounterRoute(diagonal, '0,0'), null);
  // Rock/water/decor block the way.
  const blocked = new Map([['0,0', 'tree'], ['1,0', 'rock'], ['2,0', 'flower']]);
  assert.equal(encounterRoute(blocked, '0,0'), null);
  // Start must be a tree; unknown cell has no route.
  assert.equal(encounterRoute(objects, '2,1'), null, 'start on flower');
  assert.equal(encounterRoute(objects, '9,9'), null);
  assert.equal(encounterRoute(null, '0,0'), null);
  // A nearer lone flower neither wins nor blocks a farther valid
  // meadow (>=3 connected flowers); the path steps 4-directionally.
  const two = new Map([
    ['0,0', 'tree'], ['1,0', 'tree'], ['2,0', 'tree'], ['3,0', 'tree'],
    ['0,1', 'flower'],
    ['3,1', 'flower'], ['3,2', 'flower'], ['2,2', 'flower'],
  ]);
  const path = encounterRoute(two, '0,0');
  assert.deepEqual(path, ['0,0', '1,0', '2,0', '3,0', '3,1']);
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1].split(',').map(Number);
    const [bx, bz] = path[i].split(',').map(Number);
    assert.equal(Math.abs(ax - bx) + Math.abs(az - bz), 1, `step ${i} is 4-directional`);
  }
  // Dismantling the valid meadow to 2 cells leaves only the lone
  // flower: no route. Restoring the third flower brings it back.
  two.delete('2,2');
  assert.equal(encounterRoute(two, '0,0'), null, 'meadow of 2 is not a meadow');
  two.set('2,2', 'flower');
  assert.deepEqual(encounterRoute(two, '0,0'), path, 'restored meadow routes again');
  // Lone flower alone is explicitly not a route target.
  assert.equal(encounterRoute(new Map([['0,0', 'tree'], ['0,1', 'flower']]), '0,0'), null);
});

test('validateEncounter: old-state compatibility, normalization, bounds', () => {
  assert.equal(validateEncounter(undefined), null, 'old v8 save without field');
  assert.equal(validateEncounter(null), null);
  // Old returned-observe: no mark field at all.
  const oldObserve = { stage: 'returned', choice: 'observe', season: 'spring', baseline: null, visits: 1 };
  assert.deepEqual(validateEncounter(oldObserve), { ...oldObserve, mark: null });
  // Old shelter baseline: no cells.
  const oldShelter = { stage: 'sheltering', choice: 'shelter', season: 'autumn', baseline: { trees: 3, flowers: 2 }, visits: 0 };
  const normalized = validateEncounter(oldShelter);
  assert.deepEqual(normalized, { ...oldShelter, baseline: { trees: 3, flowers: 2, cells: [] }, mark: null });
  assert.notEqual(normalized, oldShelter, 'fresh copy');
  assert.notEqual(normalized.baseline, oldShelter.baseline, 'baseline copied');
  // New waiting state round-trips.
  const waiting = chooseObserve(met(), { season: 'autumn', time: 'night' });
  assert.deepEqual(validateEncounter(structuredClone(waiting)), waiting);
  assert.deepEqual(validateEncounter(met()), met());

  assert.throws(() => validateEncounter('met'), TypeError);
  assert.throws(() => validateEncounter({ ...met(), stage: 'gone' }), TypeError);
  assert.throws(() => validateEncounter({ ...met(), choice: 'observe' }), TypeError);
  assert.throws(() => validateEncounter({ ...met(), season: 'monsoon' }), TypeError);
  assert.throws(() => validateEncounter({ stage: 'returned', choice: null, season: 'spring', baseline: null, visits: 1 }), TypeError);
  assert.throws(() => validateEncounter({ stage: 'waiting', choice: 'shelter', season: 'spring', baseline: null, mark: { season: 'spring', time: 'day' }, visits: 0 }), TypeError);
  assert.throws(() => validateEncounter({ stage: 'waiting', choice: 'observe', season: 'spring', baseline: null, visits: 0 }), TypeError, 'waiting needs mark');
  assert.throws(() => validateEncounter({ ...waiting, mark: { season: 'spring', time: 'midnight' } }), TypeError);
  assert.throws(() => validateEncounter({ ...met(), mark: { season: 'spring', time: 'day' } }), TypeError, 'mark only for observe aftermath');
  assert.throws(() => validateEncounter({ stage: 'sheltering', choice: 'shelter', season: 'spring', baseline: null, visits: 0 }), TypeError);
  assert.throws(() => validateEncounter({ ...met(), visits: 100 }), RangeError);
  assert.throws(() => validateEncounter({ ...met(), visits: -1 }), RangeError);
  assert.throws(() => validateEncounter({ ...met(), visits: 1.5 }), RangeError);
  assert.throws(() => validateEncounter({
    stage: 'sheltering', choice: 'shelter', season: 'spring',
    baseline: { trees: 201, flowers: 0, cells: [] }, visits: 0,
  }), TypeError);
  assert.throws(() => validateEncounter({
    stage: 'sheltering', choice: 'shelter', season: 'spring',
    baseline: { trees: 3, flowers: 2, cells: Array.from({ length: 65 }, (_, i) => `${i},0`) }, visits: 0,
  }), TypeError, 'cells bounded at 64');
  assert.throws(() => validateEncounter({
    stage: 'sheltering', choice: 'shelter', season: 'spring',
    baseline: { trees: 3, flowers: 2, cells: ['not-a-cell'] }, visits: 0,
  }), TypeError);
  assert.throws(() => chooseShelter(met(), { trees: -1, flowers: 0, cells: [] }), TypeError);
});

test('journalKeys follows history, empty before meeting', () => {
  assert.deepEqual(journalKeys(null), []);
  assert.deepEqual(journalKeys(undefined), []);
  assert.deepEqual(journalKeys(met()), ['met']);
});

test('v8 profile compatibility: old save without encounters, bounded new state', async () => {
  const { fresh, validate } = await import('../src/profile.js');
  const old = fresh(); delete old.encounters;
  assert.deepEqual(validate(structuredClone(old)).encounters, {});
  const p = fresh();
  p.encounters.returningBird = {
    stage: 'returned', choice: 'observe', season: 'spring', baseline: null,
    mark: { season: 'spring', time: 'day' }, visits: 1,
  };
  assert.deepEqual(validate(structuredClone(p)).encounters, p.encounters);
  const bad = fresh(); bad.encounters = { unknownBird: p.encounters.returningBird };
  assert.throws(() => validate(bad));
});

test('present-valid world response: season, route and meadow size gates', () => {
  const observed = completeObserve(chooseObserve(met(), { season: 'spring', time: 'day' }));
  const sheltered = completeShelter(chooseShelter(met(), { trees: 3, flowers: 2, cells: ['0,0'] }));
  const route = { path: ['0,0', '1,0', '1,1'], meadowSize: 3 };
  // Wrong season: clue says the bird is away for the season, and no
  // companion/crossing is claimed either.
  for (const season of ['summer', 'winter']) {
    assert.equal(ev({ season, state: observed }).companion, false, season);
    assert.equal(ev({ season, state: sheltered, routeInfo: route }).crossHabitat, false, season);
  }
  assert.equal(ev({ state: observed }).companion, true, 'spring companion');
  assert.equal(ev({ bio: bio(0), state: observed }).companion, false, 'forest gone');
  // Crossing needs the real connected route into a >=3-cell meadow.
  assert.equal(ev({ state: sheltered }).crossHabitat, false, 'no routeInfo');
  assert.equal(ev({ state: sheltered, routeInfo: null }).clue, 'restless');
  assert.equal(ev({ state: sheltered, routeInfo: { path: null, meadowSize: 5 } }).crossHabitat, false, 'route failed');
  assert.equal(ev({ state: sheltered, routeInfo: { path: ['0,0'], meadowSize: 5 } }).crossHabitat, false, 'path too short');
  for (const meadowSize of [1, 2]) {
    const r = ev({ state: sheltered, routeInfo: { path: route.path, meadowSize } });
    assert.equal(r.crossHabitat, false, `lone/small meadow ${meadowSize}`);
    assert.equal(r.clue, 'restless', `no forest-meadow claim at ${meadowSize}`);
  }
  const crossed = ev({ state: sheltered, routeInfo: route });
  assert.equal(crossed.crossHabitat, true, 'meadowSize 3 crosses');
  assert.equal(crossed.clue, 'returnedShelter');
  // A distant full meadow (bio.meadow) without the route does not count.
  assert.equal(ev({ bio: bio(1, 2), state: sheltered }).crossHabitat, false, 'distant meadow ignored');
});

test('observeProgress and shelterProgress season/meadow gates', () => {
  const waiting = chooseObserve(met(), { season: 'spring', time: 'day' });
  const base = { time: 'dusk', birdPresent: true, observing: true };
  assert.equal(observeProgress(waiting, { ...base, season: 'summer' }), false, 'no return in wrong season');
  assert.equal(observeProgress(waiting, { ...base, season: 'winter' }), false);
  assert.equal(observeProgress(waiting, { ...base, season: 'autumn' }), true, 'return season works');
  const sheltering = chooseShelter(met(), { trees: 3, flowers: 2, cells: ['0,0', '1,0', '2,0', '0,1', '-1,1'] });
  const cluster = ['0,0', '1,0', '2,0', '0,1', '-1,1', '1,1'];
  for (const meadowCells of [undefined, ['1,1'], ['0,1', '1,1']]) {
    assert.equal(shelterProgress(sheltering, { birdPresent: true, clusterCells: cluster, meadowCells }), false, `meadowCells ${meadowCells}`);
  }
  assert.equal(shelterProgress(sheltering, { birdPresent: true, clusterCells: cluster, meadowCells: ['0,1', '-1,1', '1,1'] }), true);
  // A new cell from a different, unconnected group does not count even
  // when listed in clusterCells; a new forest-cluster cell beside the
  // baseline does.
  assert.equal(shelterProgress(sheltering, {
    birdPresent: true, clusterCells: [...cluster.slice(0, 5), '9,9'],
    meadowCells: ['0,1', '-1,1', '1,1'],
  }), false, 'different-group new cell');
  assert.equal(shelterProgress(sheltering, {
    birdPresent: true, clusterCells: [...cluster.slice(0, 5), '3,0'],
    meadowCells: ['0,1', '-1,1', '1,1'],
  }), true, 'new tree beside the forest cluster');
});
