// SW28-H01~H04 returning-bird encounter: pure decision logic, no DOM.
// State is persisted by the caller inside the existing v8 profile; this
// module only validates transitions so save/rollback stays with main.js.
// History (journal) and the present clue are separate: evaluateEncounter
// always describes the island as it is now, never claims the bird is
// here when forest/season/visitor say otherwise.
export const ENCOUNTER_ID = 'returningBird';

const STAGES = ['met', 'waiting', 'sheltering', 'returned'];
const CHOICES = ['observe', 'shelter'];
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const MEET_SEASONS = ['spring', 'autumn'];
const TIMES = ['day', 'dusk', 'night'];
const CELL_RE = /^-?\d+,-?\d+$/;

const isIntIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function validMark(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!SEASONS.includes(raw.season) || !TIMES.includes(raw.time)) return null;
  return { season: raw.season, time: raw.time };
}

function validBaseline(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!isIntIn(raw.trees, 0, 200) || !isIntIn(raw.flowers, 0, 200)) return null;
  // Old baselines have no cells; normalize to an empty cluster snapshot.
  const cells = raw.cells === undefined ? [] : raw.cells;
  if (!Array.isArray(cells) || cells.length > 64) return null;
  if (cells.some(c => typeof c !== 'string' || !CELL_RE.test(c))) return null;
  return { trees: raw.trees, flowers: raw.flowers, cells: [...cells] };
}

// Old saves have no encounter field: undefined/null normalize to null.
// Anything present but malformed throws so profile validation can protect
// the original file instead of silently inventing history.
export function validateEncounter(raw) {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('encounter state must be an object');
  const { stage, choice, season, baseline, mark, visits } = raw;
  if (!STAGES.includes(stage)) throw new TypeError('encounter stage invalid');
  if (choice !== null && !CHOICES.includes(choice)) throw new TypeError('encounter choice invalid');
  if (!SEASONS.includes(season)) throw new TypeError('encounter season invalid');
  if (!isIntIn(visits, 0, 99)) throw new RangeError('encounter visits out of bounds');
  if (stage === 'met' && choice !== null) throw new TypeError('met encounter cannot have a choice');
  if (stage === 'waiting' && choice !== 'observe') throw new TypeError('waiting encounter needs observe choice');
  if (stage === 'sheltering' && choice !== 'shelter') throw new TypeError('sheltering encounter needs shelter choice');
  if (stage === 'returned' && !CHOICES.includes(choice)) throw new TypeError('returned encounter needs a choice');
  // mark records when quiet observation began; only waiting and the
  // returned-observe aftermath may carry one. Old returned-observe
  // states have none and normalize to null.
  const markAllowed = stage === 'waiting' || (stage === 'returned' && choice === 'observe');
  const normalizedMark = mark === null || mark === undefined ? null : validMark(mark);
  if (mark !== null && mark !== undefined && !normalizedMark) throw new TypeError('encounter mark invalid');
  if (!markAllowed && normalizedMark) throw new TypeError('encounter mark without observe choice');
  if (stage === 'waiting' && !normalizedMark) throw new TypeError('waiting encounter needs a mark');
  const needsBaseline = choice === 'shelter';
  const base = baseline === null || baseline === undefined ? null : validBaseline(baseline);
  if (needsBaseline && !base) throw new TypeError('shelter encounter needs a bounded baseline');
  if (!needsBaseline && baseline !== null && baseline !== undefined) throw new TypeError('encounter baseline without shelter choice');
  return { stage, choice, season, baseline: base, mark: normalizedMark, visits };
}

const birdPresentIn = visitors => Array.isArray(visitors) && visitors.some(v => v && v.id === 'fernfin');

// Present-first clue priority: torn-down forest, wrong season and an
// absent bird all outrank history, so the card never claims two birds
// are answering each other after the habitat is gone. Saved memory is
// untouched; only the description of now changes.
export function evaluateEncounter({ bio, season, visitors, state, routeInfo = null } = {}) {
  const forest = bio?.forest ?? 0;
  const meadow = bio?.meadow ?? 0;
  const birdPresent = birdPresentIn(visitors);
  const current = state ?? null;
  const meetSeason = MEET_SEASONS.includes(season);
  // World response follows the same present-valid rules as the clue:
  // no companion or crossing claim in the wrong season or without the
  // forest, and crossing needs a real connected route into a meadow of
  // at least 3 cells, not a distant or lone flower.
  const presentValid = meetSeason && forest >= 1 && birdPresent;
  const companion = current?.stage === 'returned' && current.choice === 'observe' && presentValid;
  const crossHabitat = current?.stage === 'returned' && current.choice === 'shelter' && presentValid
    && Array.isArray(routeInfo?.path) && routeInfo.path.length > 1
    && Number.isInteger(routeInfo?.meadowSize) && routeInfo.meadowSize >= 3;
  let clue;
  if (forest < 1) clue = 'noForest';
  else if (!meetSeason) clue = 'season';
  else if (!birdPresent) clue = 'away';
  else if (current?.stage === 'met') clue = 'met';
  else if (current?.stage === 'waiting') clue = 'waiting';
  else if (current?.stage === 'sheltering') clue = 'sheltering';
  else if (current?.stage === 'returned' && current.choice === 'observe') clue = 'returnedObserve';
  else if (current?.stage === 'returned' && current.choice === 'shelter') clue = crossHabitat ? 'returnedShelter' : 'restless';
  else clue = meadow >= 1 ? 'feeding' : 'restless';
  return {
    clue,
    canMeet: !current && presentValid,
    canChoose: current?.stage === 'met' && presentValid,
    birdPresent,
    waiting: current?.stage === 'waiting',
    companion,
    crossHabitat,
  };
}

export function meetEncounter(state, season) {
  if (state) return state;
  if (!SEASONS.includes(season)) throw new TypeError('encounter season invalid');
  return { stage: 'met', choice: null, season, baseline: null, mark: null, visits: 0 };
}

// Quiet observation is a promise to wait, not an instant reward: the
// choice and the season/time it was made are saved, and the companion
// only arrives on a later, inferable return (observeProgress).
export function chooseObserve(state, mark) {
  if (!state || state.stage !== 'met') return state ?? null;
  const normalized = validMark(mark);
  if (!normalized) throw new TypeError('observe mark invalid');
  return { ...state, stage: 'waiting', choice: 'observe', baseline: null, mark: normalized };
}

export function observeProgress(state, { season, time, birdPresent, observing } = {}) {
  if (!state || state.stage !== 'waiting' || !state.mark) return false;
  if (!MEET_SEASONS.includes(season)) return false;
  if (!birdPresent || !observing) return false;
  return season !== state.mark.season || time !== state.mark.time;
}

export function completeObserve(state) {
  if (!state || state.stage !== 'waiting') return state ?? null;
  return {
    ...state, stage: 'returned', baseline: null,
    mark: state.mark ? { ...state.mark } : null,
    visits: Math.min(99, state.visits + 1),
  };
}

export function chooseShelter(state, baselineInput) {
  if (!state || state.stage !== 'met') return state ?? null;
  const baseline = validBaseline(baselineInput);
  if (!baseline) throw new TypeError('shelter baseline invalid');
  return { ...state, stage: 'sheltering', choice: 'shelter', baseline, mark: null };
}

// Shelter completes only when the bird's own forest/meadow cluster gains
// a cell it did not have at choice time, that new cell belongs to the
// route's real meadow component (>=3 cells) or the forest cluster
// beside it, and the bird is actually present. A new cell from a
// different, unconnected group does not count, however it is listed.
export function shelterProgress(state, { birdPresent, clusterCells, meadowCells } = {}) {
  if (!state || state.stage !== 'sheltering' || !state.baseline) return false;
  if (!birdPresent || !Array.isArray(clusterCells) || !Array.isArray(meadowCells)) return false;
  if (meadowCells.length < 3) return false;
  const before = new Set(state.baseline.cells || []);
  const meadow = new Set(meadowCells);
  const anchors = [...before, ...meadow];
  const adjacentToCluster = cell => {
    const [x, z] = cell.split(',').map(Number);
    return anchors.some(a => {
      const [ax, az] = a.split(',').map(Number);
      return Math.abs(ax - x) + Math.abs(az - z) === 1;
    });
  };
  return clusterCells.some(c => typeof c === 'string' && !before.has(c)
    && (meadow.has(c) || adjacentToCluster(c)));
}

export function completeShelter(state) {
  if (!state || state.stage !== 'sheltering') return state ?? null;
  return {
    ...state, stage: 'returned', mark: null,
    baseline: state.baseline
      ? { ...state.baseline, cells: [...(state.baseline.cells || [])] }
      : null,
    visits: Math.min(99, state.visits + 1),
  };
}

// Real route from the bird's tree through adjacent tree/flower cells to
// a real meadow: only flower components of >=3 cells are valid targets.
// A nearer lone flower is walked past, never returned as the meadow and
// never blocks a farther valid group. BFS, 4-directional; returns the
// cell path including both ends, or null when no valid meadow is
// reachable from the bird's tree.
export function encounterRoute(objects, birdCell) {
  if (!(objects instanceof Map) || typeof birdCell !== 'string') return null;
  if (objects.get(birdCell) !== 'tree') return null;
  // Valid meadow keys: every flower in a connected component of >=3.
  const valid = new Set();
  const seenFlowers = new Set();
  for (const [cell, type] of objects) {
    if (type !== 'flower' || seenFlowers.has(cell)) continue;
    const component = [];
    const stack = [cell];
    seenFlowers.add(cell);
    while (stack.length) {
      const cur = stack.pop();
      component.push(cur);
      const [x, z] = cur.split(',').map(Number);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = `${x + dx},${z + dz}`;
        if (seenFlowers.has(next) || objects.get(next) !== 'flower') continue;
        seenFlowers.add(next);
        stack.push(next);
      }
    }
    if (component.length >= 3) for (const c of component) valid.add(c);
  }
  if (!valid.size) return null;
  const prev = new Map([[birdCell, null]]);
  const queue = [birdCell];
  while (queue.length) {
    const cur = queue.shift();
    const [x, z] = cur.split(',').map(Number);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = `${x + dx},${z + dz}`;
      if (prev.has(next)) continue;
      const type = objects.get(next);
      if (type !== 'tree' && type !== 'flower') continue;
      prev.set(next, cur);
      if (valid.has(next)) {
        const path = [next];
        let step = cur;
        while (step !== null) { path.unshift(step); step = prev.get(step); }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

export function journalKeys(state) {
  if (!state) return [];
  if (state.stage === 'met') return ['met'];
  if (state.stage === 'waiting') return ['met', 'observe'];
  if (state.stage === 'sheltering') return ['met', 'shelter'];
  if (state.stage === 'returned' && state.choice === 'observe') return ['met', 'observe', 'returnedObserve'];
  if (state.stage === 'returned' && state.choice === 'shelter') return ['met', 'shelter', 'returnedShelter'];
  return [];
}
