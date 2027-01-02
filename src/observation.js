// SW27-03: derived observation model. Pure function over existing habitat
// groups and SW27-01 links; invents no score, mutates nothing.
import { groups } from './terrain.js';
import { habitatLinks } from './connectivity.js';

const LABEL = { tree: '森林', flower: '草甸', water: '濕地' };
const KINDS = ['tree', 'flower', 'water'];

export function observationModel(objects, visitors = [], routes = null) {
  const habitats = {};
  for (const kind of KINDS) {
    habitats[kind] = groups(objects, kind).flat().sort();
  }
  const links = habitatLinks(objects);
  const activityCells = [...new Set(visitors.flatMap(v => routes?.get(v.id||v.kind+':'+v.cell) || [v.cell]).filter(Boolean))].sort();

  const present = KINDS.filter(k => habitats[k].length > 0);
  const linkedKinds = new Set(links.flatMap(l => l.kinds));
  const reasons = [];
  const hints = [];

  if (present.length === 0) {
    reasons.push('島上還沒有森林、草甸或濕地。');
    hints.push('先種下幾棵樹或一片花，棲地就會開始形成。');
  } else {
    for (const kind of KINDS) {
      if (!present.includes(kind)) {
        reasons.push(`還沒有${LABEL[kind]}。`);
        hints.push(`在現有棲地旁邊留一格給${LABEL[kind]}，相鄰就能連起來。`);
      } else if (present.length > 1 && !linkedKinds.has(kind)) {
        reasons.push(`${LABEL[kind]}還沒有和鄰近棲地相鄰。`);
        hints.push(`把${LABEL[kind]}延伸到其他棲地旁邊（上下左右相鄰，對角不算）。`);
      }
    }
    if (links.length > 0 && linkedKinds.size === present.length && present.length === 3) {
      reasons.push('森林、草甸與濕地三類皆參與連結。');
      hints.push('相鄰能形成生態連結，可觀察動物活動區。');
    } else if (links.length > 0) {
      reasons.push(`已有 ${links.length} 條生態連結。`);
    }
    if (activityCells.length === 0 && present.length > 0) {
      hints.push('棲地成形後，動物訪客會在這裡活動。');
    }
  }

  return { habitats, links, activityCells, reasons, hints };
}
