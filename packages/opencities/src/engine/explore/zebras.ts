/** Repeat distance and offset of a white stripe from the middle of the road.
 * Offset is positive to the left when looking out from the junction. */
export type Bands = [period: number, offset: number];

/** End of a street, its next point, and the center of the marked crossing on that arm, in meters east and south.
 * A crossing past the first bend also records the next point beyond that bend. */
export type Zebra = [x: number, z: number, nextX: number, nextZ: number, paintX: number, paintZ: number, ...extension: [] | [Bands] | [number, number] | [number, number, Bands]];
type Road = [width: number, ...line: number[]];

/** The shader paints from 1 to 4 m past the junction and the curb starts rising at 4.
 * Move both together. Allow half a meter of rounding or simplification at a bend. */
export function zebraOffset([x, z, a, b, px, pz, u, v]: Zebra) {
  let start = 0;
  if (typeof u === "number" && v !== undefined) {
    start = Math.hypot(a - x, b - z);
    if (!start) return;
    x = a; z = b; a = u; b = v;
  }
  const dx = a - x, dz = b - z, len = Math.hypot(dx, dz);
  const at = ((px - x) * dx + (pz - z) * dz) / len;
  if (at >= 0 && at <= len + .5 && start + at >= 3 && start + at <= 20 &&
      Math.abs((px - x) * dz - (pz - z) * dx) <= .5 * len) return start + at - 2.5;
}

/** Match a surveyed approach in either street direction, never by its number in a particular build. */
export function markedEnds(lines: Road[], survey: Zebra[]) {
  type Hit = { road: Road; side: "first" | "last" };
  const keys = new Map<string, { offset: number; row: Zebra; hits: Hit[] }>(), xs = new Set<number>();
  for (const row of survey) {
    const [x, z, a, b] = row, offset = zebraOffset(row);
    if (offset === undefined) continue;
    xs.add(2 * x);
    keys.set([2 * x, -2 * z, 2 * a, -2 * b].join(), { offset, row, hits: [] });
  }
  for (const r of lines) {
    const n = r.length;
    if (xs.has(r[1])) keys.get([r[1], r[2], r[3], r[4]].join())?.hits.push({ road: r, side: "first" });
    if (xs.has(r[n-2])) keys.get([r[n-2], r[n-1], r[n-4], r[n-3]].join())?.hits.push({ road: r, side: "last" });
  }
  // An old survey must not move a crossing onto an ambiguous or missing arm.
  const ends = new Map<Road, { first?: number; last?: number; firstBands?: Bands; lastBands?: Bands }>();
  for (const { offset, row, hits } of keys.values()) if (hits.length === 1) {
    const [{ road, side }] = hits, end = ends.get(road) ?? {};
    if (typeof row[6] === "number" && row[7] !== undefined) {
      const i = side === "first" ? 5 : road.length - 6;
      if (road.length < 7 || road[i] !== 2 * row[6] || road[i+1] !== -2 * row[7]) continue;
    }
    end[side] = offset;
    const pattern = Array.isArray(row[6]) ? row[6] : row[8];
    if (pattern) {
      if (side === "first") end.firstBands = pattern;
      else end.lastBands = [pattern[0], -pattern[1]];
    }
    ends.set(road, end);
  }
  return ends;
}
