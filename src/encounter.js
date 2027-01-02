// SW28-H01~H04 returning-bird encounter: pure decision logic, no DOM.
// State is persisted by the caller inside the existing v8 profile; this
// module only validates transitions so save/rollback stays with main.js.
export const ENCOUNTER_ID = 'returningBird';

const STAGES = ['met', 'sheltering', 'returned'];
const CHOICES = ['observe', 'shelter'];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const MEET_SEASONS = ['spring', 'autumn'];

const isIntIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function validBaseline(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!isIntIn(raw.trees, 0, 200) || !isIntIn(raw.flowers, 0, 200)) return null;
  return { trees: raw.trees, flowers: raw.flowers };
}

// Old saves have no encounter field: undefined/null normalize to null.
// Anything present but malformed throws so profile validation can protect
// the original file instead of silently inventing history.
export function validateEncounter(raw) {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('encounter state must be an object');
  const { stage, choice, season, baseline, visits } = raw;
  if (!STAGES.includes(stage)) throw new TypeError('encounter stage invalid');
  if (choice !== null && !CHOICES.includes(choice)) throw new TypeError('encounter choice invalid');
  if (!SEASONS.includes(season)) throw new TypeError('encounter season invalid');
  if (!isIntIn(visits, 0, 99)) throw new RangeError('encounter visits out of bounds');
  if (stage === 'met' && choice !== null) throw new TypeError('met encounter cannot have a choice');
  if (stage === 'sheltering' && choice !== 'shelter') throw new TypeError('sheltering encounter needs shelter choice');
  if (stage === 'returned' && !CHOICES.includes(choice)) throw new TypeError('returned encounter needs a choice');
  const needsBaseline = choice === 'shelter';
  const base = baseline === null || baseline === undefined ? null : validBaseline(baseline);
  if (needsBaseline && !base) throw new TypeError('shelter encounter needs a bounded baseline');
  if (!needsBaseline && baseline !== null && baseline !== undefined) throw new TypeError('encounter baseline without shelter choice');
  return { stage, choice, season, baseline: base, visits };
}

const birdPresentIn = visitors => Array.isArray(visitors) && visitors.some(v => v && v.id === 'fernfin');

// Clue priority gives a true, non-spoiling environmental hint: missing
// forest first, then wrong season, then the bird simply is not here
// (restless traces), and feeding only when it can actually be met.
export function evaluateEncounter({ bio, season, visitors, state } = {}) {
  const forest = bio?.forest ?? 0;
  const meadow = bio?.meadow ?? 0;
  const birdPresent = birdPresentIn(visitors);
  const current = state ?? null;
  let clue;
  let canMeet = false;
  if (current?.stage === 'met') clue = 'met';
  else if (current?.stage === 'sheltering') clue = 'sheltering';
  else if (current?.stage === 'returned') clue = current.choice === 'shelter' ? 'returnedShelter' : 'returnedObserve';
  else if (forest < 1) clue = 'noForest';
  else if (!MEET_SEASONS.includes(season)) clue = 'season';
  else if (!birdPresent) clue = 'restless';
  else { clue = 'feeding'; canMeet = true; }
  return {
    clue,
    canMeet,
    birdPresent,
    companion: current?.stage === 'returned' && current.choice === 'observe' && birdPresent,
    crossHabitat: current?.stage === 'returned' && current.choice === 'shelter' && birdPresent && meadow >= 1,
  };
}

export function meetEncounter(state, season) {
  if (state) return state;
  if (!SEASONS.includes(season)) throw new TypeError('encounter season invalid');
  return { stage: 'met', choice: null, season, baseline: null, visits: 0 };
}

export function chooseObserve(state) {
  if (!state || state.stage !== 'met') return state ?? null;
  return { ...state, stage: 'returned', choice: 'observe', baseline: null, visits: Math.min(99, state.visits + 1) };
}

export function chooseShelter(state, counts) {
  if (!state || state.stage !== 'met') return state ?? null;
  const baseline = validBaseline(counts);
  if (!baseline) throw new TypeError('shelter baseline counts invalid');
  return { ...state, stage: 'sheltering', choice: 'shelter', baseline };
}

// Shelter completes only on a real improvement over the recorded baseline
// with forest and meadow actually linked; rearranging alone is not enough.
export function shelterProgress(state, { bio, counts, linked } = {}) {
  if (!state || state.stage !== 'sheltering' || !state.baseline) return false;
  if (!counts || !isIntIn(counts.trees, 0, 200) || !isIntIn(counts.flowers, 0, 200)) return false;
  const improved = counts.trees > state.baseline.trees || counts.flowers > state.baseline.flowers;
  return improved && (bio?.forest ?? 0) >= 1 && (bio?.meadow ?? 0) >= 1 && linked === true;
}

export function completeShelter(state) {
  if (!state || state.stage !== 'sheltering') return state ?? null;
  return { ...state, stage: 'returned', baseline: state.baseline ? { ...state.baseline } : null, visits: Math.min(99, state.visits + 1) };
}

export function journalKeys(state) {
  if (!state) return [];
  if (state.stage === 'met') return ['met'];
  if (state.stage === 'sheltering') return ['met', 'shelter'];
  if (state.stage === 'returned' && state.choice === 'observe') return ['met', 'observe', 'returnedObserve'];
  if (state.stage === 'returned' && state.choice === 'shelter') return ['met', 'shelter', 'returnedShelter'];
  return [];
}
