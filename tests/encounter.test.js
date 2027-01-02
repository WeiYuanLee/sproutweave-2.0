import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENCOUNTER_ID, validateEncounter, evaluateEncounter, meetEncounter,
  chooseObserve, chooseShelter, shelterProgress, completeShelter, journalKeys,
} from '../src/encounter.js';

const bio = (forest = 1, meadow = 1) => ({
  forest, meadow,
  forestCells: forest ? ['0,0'] : [], meadowCells: meadow ? ['1,0'] : [],
});
const bird = [{ id: 'fernfin', kind: 'bird', cell: '0,0' }];
const met = () => meetEncounter(null, 'spring');

test('encounter id is stable', () => {
  assert.equal(ENCOUNTER_ID, 'returningBird');
});

test('non-trigger clues: no forest, wrong season, bird absent', () => {
  assert.deepEqual(
    evaluateEncounter({ bio: bio(0), season: 'spring', visitors: bird, state: null }),
    { clue: 'noForest', canMeet: false, birdPresent: true, companion: false, crossHabitat: false });
  assert.equal(evaluateEncounter({ bio: bio(), season: 'summer', visitors: bird, state: null }).clue, 'season');
  assert.equal(evaluateEncounter({ bio: bio(), season: 'winter', visitors: bird, state: null }).canMeet, false);
  const absent = evaluateEncounter({ bio: bio(), season: 'autumn', visitors: [], state: null });
  assert.equal(absent.clue, 'restless');
  assert.equal(absent.canMeet, false);
  assert.equal(absent.birdPresent, false);
  // Other species do not count as the returning bird.
  assert.equal(evaluateEncounter({ bio: bio(), season: 'spring', visitors: [{ kind: 'frog', cell: '1,0' }], state: null }).canMeet, false);
});

test('true trigger in spring and autumn only', () => {
  for (const season of ['spring', 'autumn']) {
    const r = evaluateEncounter({ bio: bio(), season, visitors: bird, state: null });
    assert.equal(r.clue, 'feeding', season);
    assert.equal(r.canMeet, true, season);
    assert.equal(r.birdPresent, true, season);
  }
});

test('meet is idempotent and does not mutate', () => {
  const s = met();
  assert.deepEqual(s, { stage: 'met', choice: null, season: 'spring', baseline: null, visits: 0 });
  assert.equal(meetEncounter(s, 'autumn'), s);
  assert.equal(evaluateEncounter({ bio: bio(), season: 'spring', visitors: bird, state: s }).clue, 'met');
  assert.equal(evaluateEncounter({ bio: bio(), season: 'spring', visitors: bird, state: s }).canMeet, false);
  assert.throws(() => meetEncounter(null, 'monsoon'), TypeError);
});

test('observe choice returns as companion only while bird present', () => {
  const s = met();
  const done = chooseObserve(s);
  assert.deepEqual(done, { stage: 'returned', choice: 'observe', season: 'spring', baseline: null, visits: 1 });
  assert.equal(s.stage, 'met', 'input not mutated');
  assert.equal(chooseObserve(done), done, 'idempotent');
  assert.equal(chooseShelter(done, { trees: 3, flowers: 2 }), done, 'no re-choice after return');
  const here = evaluateEncounter({ bio: bio(), season: 'summer', visitors: bird, state: done });
  assert.equal(here.clue, 'returnedObserve');
  assert.equal(here.companion, true);
  assert.equal(here.crossHabitat, false);
  const gone = evaluateEncounter({ bio: bio(), season: 'summer', visitors: [], state: done });
  assert.equal(gone.companion, false, 'bird still comes and goes freely');
  assert.deepEqual(journalKeys(done), ['met', 'observe', 'returnedObserve']);
});

test('shelter choice needs real improvement plus linked habitats', () => {
  const s = met();
  const sheltering = chooseShelter(s, { trees: 3, flowers: 2 });
  assert.deepEqual(sheltering, {
    stage: 'sheltering', choice: 'shelter', season: 'spring',
    baseline: { trees: 3, flowers: 2 }, visits: 0,
  });
  assert.equal(s.stage, 'met', 'input not mutated');
  assert.equal(chooseShelter(sheltering, { trees: 9, flowers: 9 }), sheltering, 'baseline not rewritten');
  assert.equal(evaluateEncounter({ bio: bio(), season: 'spring', visitors: bird, state: sheltering }).clue, 'sheltering');
  assert.deepEqual(journalKeys(sheltering), ['met', 'shelter']);

  const same = { bio: bio(), counts: { trees: 3, flowers: 2 }, linked: true };
  assert.equal(shelterProgress(sheltering, same), false, 'no improvement, no completion');
  assert.equal(shelterProgress(sheltering, { ...same, counts: { trees: 2, flowers: 2 } }), false, 'shrinking is not improvement');
  assert.equal(shelterProgress(sheltering, { bio: bio(), counts: { trees: 4, flowers: 2 }, linked: false }), false, 'unlinked habitats do not count');
  assert.equal(shelterProgress(sheltering, { bio: bio(1, 0), counts: { trees: 4, flowers: 2 }, linked: true }), false, 'meadow required');
  assert.equal(shelterProgress(sheltering, { bio: bio(0, 1), counts: { trees: 3, flowers: 3 }, linked: true }), false, 'forest required');
  assert.equal(shelterProgress(sheltering, { bio: bio(), counts: { trees: 3, flowers: 3 }, linked: true }), true, 'more flowers completes');
  assert.equal(shelterProgress(sheltering, { bio: bio(), counts: { trees: 4, flowers: 0 }, linked: true }), true, 'more trees completes');
  assert.equal(shelterProgress(s, { bio: bio(), counts: { trees: 9, flowers: 9 }, linked: true }), false, 'only while sheltering');
});

test('completeShelter returns once, crossHabitat needs bird and meadow', () => {
  const sheltering = chooseShelter(met(), { trees: 3, flowers: 2 });
  const done = completeShelter(sheltering);
  assert.equal(done.stage, 'returned');
  assert.equal(done.choice, 'shelter');
  assert.equal(done.visits, 1);
  assert.deepEqual(done.baseline, { trees: 3, flowers: 2 });
  assert.equal(sheltering.stage, 'sheltering', 'input not mutated');
  assert.equal(completeShelter(done), done, 'idempotent, visits not double counted');
  assert.deepEqual(journalKeys(done), ['met', 'shelter', 'returnedShelter']);
  const here = evaluateEncounter({ bio: bio(1, 1), season: 'winter', visitors: bird, state: done });
  assert.equal(here.clue, 'returnedShelter');
  assert.equal(here.crossHabitat, true);
  assert.equal(here.companion, false);
  assert.equal(evaluateEncounter({ bio: bio(1, 0), season: 'winter', visitors: bird, state: done }).crossHabitat, false, 'no meadow, no crossing');
  assert.equal(evaluateEncounter({ bio: bio(1, 1), season: 'winter', visitors: [], state: done }).crossHabitat, false, 'bird absent');
  const capped = completeShelter({ ...sheltering, visits: 99 });
  assert.equal(capped.visits, 99, 'visits bounded');
});

test('validateEncounter: old saves, normalization, illegal and bounds', () => {
  assert.equal(validateEncounter(undefined), null, 'old v8 save without field');
  assert.equal(validateEncounter(null), null);
  const raw = { stage: 'sheltering', choice: 'shelter', season: 'autumn', baseline: { trees: 3, flowers: 2 }, visits: 0 };
  const normalized = validateEncounter(raw);
  assert.deepEqual(normalized, raw);
  assert.notEqual(normalized, raw, 'fresh copy');
  assert.notEqual(normalized.baseline, raw.baseline, 'baseline copied');
  assert.deepEqual(validateEncounter(met()), met());
  assert.throws(() => validateEncounter('met'), TypeError);
  assert.throws(() => validateEncounter({ ...met(), stage: 'gone' }), TypeError);
  assert.throws(() => validateEncounter({ ...met(), choice: 'observe' }), TypeError);
  assert.throws(() => validateEncounter({ ...met(), season: 'monsoon' }), TypeError);
  assert.throws(() => validateEncounter({ stage: 'returned', choice: null, season: 'spring', baseline: null, visits: 1 }), TypeError);
  assert.throws(() => validateEncounter({ stage: 'sheltering', choice: 'shelter', season: 'spring', baseline: null, visits: 0 }), TypeError);
  assert.throws(() => validateEncounter({ ...met(), visits: 100 }), RangeError);
  assert.throws(() => validateEncounter({ ...met(), visits: -1 }), RangeError);
  assert.throws(() => validateEncounter({ ...met(), visits: 1.5 }), RangeError);
  assert.throws(() => validateEncounter({
    stage: 'sheltering', choice: 'shelter', season: 'spring',
    baseline: { trees: 201, flowers: 0 }, visits: 0,
  }), TypeError);
  assert.throws(() => chooseShelter(met(), { trees: -1, flowers: 0 }), TypeError);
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
  p.encounters.returningBird = { stage: 'returned', choice: 'observe', season: 'spring', baseline: null, visits: 1 };
  assert.deepEqual(validate(structuredClone(p)).encounters, p.encounters);
  const bad = fresh(); bad.encounters = { unknownBird: p.encounters.returningBird };
  assert.throws(() => validate(bad));
});
