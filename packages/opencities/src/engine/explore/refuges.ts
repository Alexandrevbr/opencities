import type { RefugeGuide } from "../lanes.ts";
export { aroundRefuges } from "../lanes.ts";

/** Two lowered kerbs across the island (east, south), distances from that
 * crossing to the two tips along the left and right normals, and clear width.
 * A square end on the right joins a continuing median. For a solid island,
 * give two opposite points at mid-length and mark the opening as "median". */
export type Refuge = [...RefugeGuide, opening: number | "median", square?: boolean];

export function fitsRefuge([x, z, bx, bz, left, right, opening, square]: Refuge) {
  const width = Math.hypot(bx - x, bz - z);
  if (width < 1 || width > 5 || Math.max(left, right) > 35) return false;
  if (opening === "median") return square === undefined && Math.min(left, right) >= width / 2 + .2;
  return opening >= 1 && opening <= 6 && Math.min(left, right) >= (width + opening) / 2 + .2;
}

/** Lay a continuous footway between two carriageways. The heights, stone
 * widths, transitions and rounding are estimates, like the adjoining walks. */
export function paveRefuge(
  [x, z, bx, bz, left, right, opening, square]: Refuge,
  vertex: (x: number, z: number, rise: number, along: number, edge: number) => number,
  index: number[],
) {
  const width = Math.hypot(bx - x, bz - z), r = width / 2, inner = r - .18;
  const dx = (bx - x) / width, dz = (bz - z) / width;
  const point = (u: number, v: number, rise: number, edge: number) =>
    vertex(x + dx * (r + u) - dz * v, z + dz * (r + u) + dx * v, rise, v, edge);
  const join = (a: number[], b: number[]) => {
    for (let i = 1; i < a.length; i++) index.push(a[i-1], a[i], b[i-1], b[i-1], a[i], b[i]);
  };
  // The sides, kerb stones and centre meet at the same vertices, even on a slope.
  const row = (v: number, rise: number) => [
    point(-r, v, 0, 0), point(-r, v, rise, 0), point(-inner, v, rise, .36),
    point(0, v, rise, .36 + inner), point(inner, v, rise, .36), point(r, v, rise, 0), point(r, v, 0, 0),
  ];
  const half = opening === "median" ? 0 : opening / 2;
  const middle = row(0, half ? .02 : .11);
  for (const sign of [-1, 1]) {
    const end = sign < 0 ? left - r : square ? right : right - r;
    let last = middle;
    if (half) {
      last = row(sign * half, .02);
      join(middle, last);
    }
    const start = half ? Math.min(end, half + .75) : 0;
    const steps = Math.ceil((end - start) / 1.5);
    for (let k = half ? 0 : 1; k <= steps; k++) {
      const current = row(sign * (start + (end - start) * k / (steps || 1)), .11);
      join(last, current);
      last = current;
    }
    if (sign > 0 && square) {
      // The median continues in the same direction, without a rounded nose.
      const base = row(end, 0);
      join(last.slice(1, 6), base.slice(1, 6));
      continue;
    }
    const center = last[3];
    let prev = last.slice(0, 3);
    for (let k = 1; k <= 10; k++) {
      const a = k * Math.PI / 10;
      const arc = (u: number, lift: number, edge: number) =>
        point(-Math.cos(a) * u, sign * (end + Math.sin(a) * u), lift, edge);
      const next = k === 10 ? last.slice(4).reverse() : [arc(r, 0, 0), arc(r, .11, 0), arc(inner, .11, .36)];
      join(prev, next);
      index.push(prev[2], next[2], center);
      prev = next;
    }
  }
}
