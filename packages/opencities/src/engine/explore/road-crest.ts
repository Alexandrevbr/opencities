import type { Refuge } from "./refuges.ts";
import { nearRoad } from "./sidewalk-width.ts";

type Point = { x: number; y: number };

/** Check the actual center line. The box of a diagonal road includes other streets. */
export function carriesMedian(medians: Refuge[], id: number[], line: Point[]) {
  const w = id[0];
  return medians.some(([x, z, bx, bz]) => {
    const u = (x + bx) / 2, v = (z + bz) / 2;
    if (!nearRoad(id, u, v, w / 2)) return false;
    return line.some((a, i) => {
      const b = line[i + 1];
      if (!b) return false;
      const dx = b.x - a.x, dy = b.y - a.y;
      const t = ((u - a.x) * dx - (v + a.y) * dy) / (dx * dx + dy * dy);
      return t >= 0 && t <= 1 && Math.hypot(u - a.x - t * dx, v + a.y + t * dy) < w / 2;
    });
  });
}

/** Asphalt is 3 cm above ground. Look for less than 5 mm of clearance
 * in the middle and less than 1 cm on both edges. Leave isolated bumps
 * and large jumps near retaining walls alone. */
export function fullCrest(ground: (x: number, z: number) => number, a: Point, b: Point, side: Point, half: number, outer: number) {
  function lift(u: number) {
    const x = side.x * u, z = -side.y * u;
    const chord = (ground(a.x + x, -a.y + z) + ground(b.x + x, -b.y + z)) / 2;
    return ground((a.x + b.x) / 2 + x, -(a.y + b.y) / 2 + z) - chord;
  }
  const center = lift(0);
  if (!(center > .025 && center < .1)) return false;
  for (const sign of [-1, 1]) {
    const edge = lift(sign * half);
    if (!(edge > .02 && edge < .1) || Math.abs(lift(sign * outer)) >= .1) return false;
  }
  return true;
}

type Surface = { position: number[]; index: number[]; road: number[]; lie: number[]; way: number[] };

/** Refine an asphalt strip on a convex slope. Only lift a midpoint where
 * the linear surface clears the terrain by less than 5 mm. Never change
 * an old vertex or paint coordinate. A split is shared by adjacent faces. */
export function coverCrests(
  surface: Surface, start: number, ground: (x: number, z: number) => number,
  allowed: (x: number, z: number, side: number) => boolean,
) {
  const { position: p, index: ids, road, lie, way } = surface;
  const count = p.length / 3, mids = new Map<number, number>();
  const average = (a: number[], stride: number, u: number, v: number) => {
    for (let i = 0; i < stride; i++) a.push((a[u * stride + i] + a[v * stride + i]) / 2);
  };
  const split = (u: number, v: number) => {
    const a = u * 3, b = v * 3;
    const x = (p[a] + p[b]) / 2, z = (p[a + 2] + p[b + 2]) / 2;
    const across = road[u * 4 + 1], edge = across === road[v * 4 + 1] && Math.abs(across) === road[u * 4 + 2];
    if (!allowed(x, z, edge ? across : 0)) return -1;
    const key = Math.min(u, v) * count + Math.max(u, v);
    const prev = mids.get(key);
    if (prev !== undefined) return prev;
    const y = ground(x, z) + .03;
    const lift = y - (p[a + 1] + p[b + 1]) / 2;
    // Large discontinuities can be intentional (retaining walls).
    if (!(lift > .025 && lift < .1)) { mids.set(key, -1); return -1; }
    const i = p.length / 3;
    p.push(x, y, z);
    average(road, 4, u, v);
    average(lie, 3, u, v);
    average(way, 3, u, v);
    mids.set(key, i);
    return i;
  };
  // The two triangles of each strip cell have their unsplit cross
  // section on the first and last edge respectively. Rotate the second
  // triangle so only the two edges meeting c can need a midpoint.
  const triangles = ids.splice(start);
  for (let i = 0; i < triangles.length; i += 3) {
    const u = triangles[i], v = triangles[i + 1], w = triangles[i + 2];
    const second = road[u * 4] !== road[v * 4];
    const a = second ? w : u, b = second ? u : v, c = second ? v : w;
    const bc = split(b, c), ca = split(c, a);
    if (bc < 0 && ca < 0) ids.push(u, v, w);
    else if (bc < 0) ids.push(c, ca, b, ca, a, b);
    else if (ca < 0) ids.push(b, bc, a, bc, c, a);
    else ids.push(c, ca, bc, a, b, ca, ca, b, bc);
  }
}
