// SW28-01 B: objectives for the three new archipelago islands.
// Pure derived checks over existing groups(); no new score/save/rules.
import { groups } from './terrain.js';

const largest = (objects, type) => Math.max(0, ...groups(objects, type).map(g => g.length));
const adjacentKinds = (objects, a, b) => {
  const cellsB = new Set([...objects].filter(([, t]) => t === b).map(([k]) => k));
  return [...objects].some(([k, t]) => {
    if (t !== a) return false;
    const [x, z] = k.split(',').map(Number);
    return [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz]) => cellsB.has(`${x+dx},${z+dz}`));
  });
};

export function expedition28Objective(id, objects) {
  if (id === 'maple-glow') { // 楓霞之境: two forest groups + food source adjacent
    const forests = groups(objects, 'tree').filter(g => g.length >= 2).length;
    const food = adjacentKinds(objects, 'tree', 'flower');
    return { complete: forests >= 2 && food, detail: `森林群 ${forests}/2，食源相鄰 ${food ? '是' : '否'}` };
  }
  if (id === 'stardew-night') { // 星露夜島: connected wetland + shore vegetation (frog habitat)
    const wetland = largest(objects, 'water');
    const shore = adjacentKinds(objects, 'water', 'flower');
    return { complete: wetland >= 3 && shore, detail: `連通濕地 ${wetland}/3，岸邊植被 ${shore ? '是' : '否'}` };
  }
  if (id === 'sand-oasis') { // 流砂綠洲: limited connected water + vegetation belt adjacent
    const water = largest(objects, 'water');
    const belt = adjacentKinds(objects, 'water', 'tree') && adjacentKinds(objects, 'water', 'flower');
    return { complete: water >= 2 && water <= 4 && belt, detail: `連通水源 ${water}（2–4），綠帶 ${belt ? '是' : '否'}` };
  }
  return { complete: false, detail: '未知島嶼' };
}
