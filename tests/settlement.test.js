import test from 'node:test';
import assert from 'node:assert/strict';
import { savedStars, pendingReward, settlementFailed, nextExpedition, allExpeditionsSettled, nextChallengeIndex } from '../src/settlement.js';
import { EXPEDITIONS } from '../src/expeditions.js';
import { claim, currency, fresh } from '../src/profile.js';

const profile = () => ({ challenges: {}, expeditions: {}, records: {} });
const challenge = (index, stars, complete = true) => ({ index, stars, complete, special: null });
const expedition = (id, stars, complete = true) => ({ index: 0, stars, complete, special: { kind: 'expedition', id } });
const journey = (id, stars, complete = true) => ({ index: 0, stars, complete, special: { kind: 'daily', id } });

test('pending is decided by saved best stars, so undo-improve can settle again', () => {
  const p = profile();
  assert.equal(pendingReward(p, challenge(0, 2)), true);
  p.challenges['0'] = { stars: 2, claimed: true };
  assert.equal(savedStars(p, challenge(0, 3)), 2);
  assert.equal(pendingReward(p, challenge(0, 2)), false, 'equal replay does not re-settle');
  assert.equal(pendingReward(p, challenge(0, 3)), true, 'improved result settles');
  p.challenges['0'].stars = 3;
  assert.equal(pendingReward(p, challenge(0, 2)), false, 'lower replay never overwrites best');
  assert.equal(pendingReward(p, challenge(0, 3, false)), false, 'incomplete never settles');
});

test('expedition and journey pending read their own saved records', () => {
  const p = profile();
  p.expeditions.maple = 2;
  p.records['daily-1'] = 3;
  assert.equal(pendingReward(p, expedition('maple', 3)), true);
  assert.equal(pendingReward(p, expedition('maple', 2)), false);
  assert.equal(pendingReward(p, journey('daily-1', 3)), false);
  assert.equal(pendingReward(p, journey('daily-2', 2)), true);
});

test('failure latch matches only the exact failed result', () => {
  const failed = { key: 'expedition:maple', stars: 2 };
  assert.equal(settlementFailed(failed, expedition('maple', 2)), true, 'render must not retry the same result');
  assert.equal(settlementFailed(failed, expedition('maple', 3)), false, 'improved result is a new attempt');
  assert.equal(settlementFailed(failed, expedition('stardew', 2)), false);
  assert.equal(settlementFailed(null, expedition('maple', 2)), false);
});

test('next expedition follows order, skips completed, needs three stars', () => {
  const p = profile();
  for (const e of EXPEDITIONS.slice(0, 5)) p.expeditions[e.id] = 3;
  p.expeditions.maple = 3;
  assert.equal(nextExpedition(p, EXPEDITIONS, 'maple', 3).id, 'stardew');
  p.expeditions.stardew = 3;
  assert.equal(nextExpedition(p, EXPEDITIONS, 'stardew', 3).id, 'oasis');
  assert.equal(nextExpedition(p, EXPEDITIONS, 'oasis', 2), null, 'no next-island push below three stars');
  p.expeditions.oasis = 3;
  assert.equal(nextExpedition(p, EXPEDITIONS, 'oasis', 3), null, 'all settled does not loop');
  assert.equal(allExpeditionsSettled(p, EXPEDITIONS), true);
});

test('next expedition skips a completed island earlier in the order', () => {
  const p = profile();
  p.expeditions.sunreef = 2;
  p.expeditions.fernveil = 3;
  assert.equal(nextExpedition(p, EXPEDITIONS, 'fernveil', 3).id, 'reedmirror');
  assert.equal(allExpeditionsSettled(p, EXPEDITIONS), false);
});

test('next challenge skips completed challenges and ends at home', () => {
  const p = profile();
  p.challenges = { '0': { stars: 3, claimed: true }, '1': { stars: 2, claimed: true } };
  assert.equal(nextChallengeIndex(p, 8, 0), 2);
  for (let i = 0; i < 8; i++) p.challenges[String(i)] = { stars: 3, claimed: true };
  assert.equal(nextChallengeIndex(p, 8, 7), null);
});

test('improving a saved lower best updates stars and pays the seed only once', () => {
  const p = fresh();
  p.challenges['0'] = { stars: 2, claimed: true };
  p.expeditions.maple = 2;
  assert.equal(currency(p), 2);
  assert.equal(claim(p, challenge(0, 3)), false, 'challenge improvement is not a first reward');
  assert.equal(claim(p, expedition('maple', 3)), false, 'expedition improvement is not a first reward');
  assert.equal(p.challenges['0'].stars, 3);
  assert.equal(p.expeditions.maple, 3);
  assert.equal(currency(p), 2, 'seed count unchanged by improvement');
  assert.equal(pendingReward(p, challenge(0, 3)), false);
});
