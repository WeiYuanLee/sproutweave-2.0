// SW27-01: derived habitat connectivity. Pure function, no side effects,
// no save access. Only tree/flower/water, 4-directional adjacency,
// different kinds only; diagonals and same-kind pairs never link.
const HABITATS = new Set(['tree', 'flower', 'water']);
const DIRS = [[1, 0], [0, 1]]; // right/down only: each edge visited once

export function habitatLinks(objects) {
  const links = [];
  for (const [key, tool] of objects) {
    if (!HABITATS.has(tool)) continue;
    const [x, z] = key.split(',').map(Number);
    for (const [dx, dz] of DIRS) {
      const otherKey = `${x + dx},${z + dz}`;
      const other = objects.get(otherKey);
      if (!HABITATS.has(other) || other === tool) continue;
      const [a, b] = key < otherKey ? [key, otherKey] : [otherKey, key];
      links.push({ a, b, kinds: a === key ? [tool, other] : [other, tool] });
    }
  }
  links.sort((p, q) => (p.a < q.a ? -1 : p.a > q.a ? 1 : p.b < q.b ? -1 : p.b > q.b ? 1 : 0));
  return links;
}
