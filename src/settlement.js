// SW28-U01~U03 pure settlement decisions. The saved profile is the only
// authority for whether a result still needs settling: a lower or equal
// replay never re-settles, and improving a saved lower score always can.
export function savedStars(profile, game) {
  if (!game) return 0;
  if (game.special?.kind === 'expedition') return profile.expeditions?.[game.special.id] || 0;
  if (game.special) return profile.records?.[game.special.id] || 0;
  return profile.challenges?.[game.index]?.stars || 0;
}

export function rewardKey(game) {
  if (!game) return null;
  return game.special ? game.special.kind + ':' + game.special.id : 'challenge:' + game.index;
}

export function pendingReward(profile, game) {
  return !!game?.complete && savedStars(profile, game) < game.stars;
}

// A failed attempt is latched to the exact result that failed. Rendering
// again must not retry it; improving to a different star count is a new
// result and may settle automatically, as may an explicit retry.
export function settlementFailed(failed, game) {
  return !!failed && !!game?.complete && failed.key === rewardKey(game) && failed.stars === game.stars;
}

// Next expedition to recommend after a three-star settlement: the first
// island in the established order with no saved result, skipping every
// completed island. When all islands have a result there is no next
// island to loop to; the caller offers the home island instead.
export function nextExpedition(profile, expeditions, currentId, currentStars) {
  if (currentStars < 3) return null;
  return expeditions.find(e => e.id !== currentId && !profile.expeditions?.[e.id]) || null;
}

export function allExpeditionsSettled(profile, expeditions) {
  return expeditions.every(e => !!profile.expeditions?.[e.id]);
}

// Next ordinary challenge in order, skipping completed ones.
export function nextChallengeIndex(profile, count, currentIndex) {
  for (let i = 0; i < count; i++) {
    if (i !== currentIndex && !profile.challenges?.[i]) return i;
  }
  return null;
}
