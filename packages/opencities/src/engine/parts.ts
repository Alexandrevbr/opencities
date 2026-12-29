import * as THREE from "three";
import { cornersOf } from "./corners.ts";
import { CONTRIBUTED } from "./data.ts";
import { bayOf, facadeOf, pairs, rollOf } from "./facades.ts";
import { footing, type Ground } from "./hills.ts";
import { houseRoof, type TilePalette } from "./house-roofs.ts";
import { FACADE, type Look } from "./shaders.ts";

/** One real section of a building, as OpenStreetMap or a contributor describes it. Heights are half meters. */
export type Part = [top: number, base: number, roof: number, rise: number, turn: number, look: number, wall: string, roofColor: string, group: number, id: string | 0, ...ring: number[]];
/** Mapped entrances by building, in meters east and south from the center. */
export type DoorSpots = Record<string, [x: number, z: number][]>;
/** Sparse corrections per house and oriented bay. The builder visits the
 * same bays as the viewer, then records only departures from bare terrain. */
export type Sills = Record<string, Record<string, number> | ((key: string, x: number, z: number, endX: number, endZ: number, foot: number, story: number, prior: number, away: boolean) => void)>;
export const ROOF = { point: 1, dome: 2, gable: 3, slope: 4, mansard: 5, arcade: 6 };
/** Moves the chosen sides of an outline inward, or outward when `by` is below 0. Null when it is too narrow for that. */
export function setBack(ring: THREE.Vector2[], free: boolean[], by: number) {
  // Plain numbers instead of vectors, because Paris has tens of thousands of these roofs and the opening view waits for them.
  const n = ring.length, sides = ring.map((a, i) => {
    const b = ring[(i + 1) % n], ux = b.x - a.x, uy = b.y - a.y, one = 1 / (Math.sqrt(ux * ux + uy * uy) || 1), dx = ux * one, dy = uy * one, k = free[i] ? by : 0;
    return { dx, dy, x: a.x - dy * k, y: a.y + dx * k };
  });
  const deck = ring.map((a, i) => {
    const s = sides[(i + n - 1) % n], t = sides[i], turn = s.dx * t.dy - s.dy * t.dx;
    // Where two sides run on in one line, the corner just moves with them.
    if (Math.abs(turn) < 0.12) return new THREE.Vector2(t.x, t.y);
    const k = ((t.x - s.x) * t.dy - (t.y - s.y) * t.dx) / turn, x = s.x + s.dx * k, y = s.y + s.dy * k, ox = x - a.x, oy = y - a.y;
    return Math.sqrt(ox * ox + oy * oy) > Math.abs(by) * 4 ? new THREE.Vector2(t.x, t.y) : new THREE.Vector2(x, y);
  });
  // A side that turned around means two slopes met, so that corner stays where it was.
  for (let again = 0; again < 3; again++) for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, q = deck[i], r = deck[j];
    if ((r.x - q.x) * sides[i].dx + (r.y - q.y) * sides[i].dy < -0.05) { q.copy(ring[i]); r.copy(ring[j]); }
  }
  return THREE.ShapeUtils.area(deck) < THREE.ShapeUtils.area(ring) * 0.3 ? null : deck;
}
const LOOKS = [null, FACADE.glass, FACADE.ribbon, FACADE.plain, FACADE.punched, FACADE.lit];
// Looks 6–9 are ordinary punched walls with one to four recorded levels.
// Keep the height of the roof and the horizontal spacing of the windows.
const recordedRows = (look: number) => look >= 6 && look <= 9 && Number.isInteger(look) ? look - 5 : 0;

export function mansardOf(ring: THREE.Vector2[], turn: number, rise: number) {
  const free = ring.map((_, i) => Math.floor(turn / 2 ** i) % 2 === 0);
  return { free, deck: setBack(ring, free, rise * 0.45) };
}

/** A group shares its window spacing even where one wing is lower. */
export function partFacade(part: Part, height: number, style?: Look) {
  const [, , , rise2, , look, wallColor, , group] = part;
  const guess = facadeOf(height, rollOf(group, 5), style?.glass);
  const likely = rise2 > 120 ? FACADE.piers : guess !== FACADE.glass ? guess : height < 80 ? FACADE.punched : wallColor ? FACADE.piers : guess;
  return recordedRows(look) ? FACADE.punched : LOOKS[look] ?? likely;
}

/** Whether someone on the street sees a cornice, attic windows and maybe a balcony on this mansard house, which `trim.ts` adds. `height` is its tallest part and `tall` its top above the ground. */
export function trimsAttic(part: Part, height: number, tall: number, style: Look) {
  const rise = part[3] / 2;
  if (rise <= 0 || tall < 8 || tall > 38 || tall - rise < 6 || part[1]) return false;
  const facade = partFacade(part, height, style);
  return facade === FACADE.punched || facade === FACADE.ribbon;
}

/** Gives small, simple, low buildings a pitched tile roof. Typical of the place, not recorded for each building. `numbers` holds each building's number, which picks its roof, and comes back for the buildings that stay flat. */
export function pitched(buildings: [id: string | 0, height: number, ...ring: number[]][], palette: TilePalette, numbers = buildings.map((_, i) => i)) {
  const tiles = Array.isArray(palette) ? palette : palette.colors;
  const flat: typeof buildings = [], kept: number[] = [], tiled: Part[] = [];
  buildings.forEach((b, nth) => {
    const index = numbers[nth], [id, height, ...outline] = b, ring = pairs(outline), area = Math.abs(THREE.ShapeUtils.area(ring));
    let long = 0, along = new THREE.Vector2(1, 0);
    ring.forEach((a, i) => { const d = ring[(i + 1) % ring.length].clone().sub(a), l = d.length(); if (l > long) [long, along] = [l, d.divideScalar(l)]; });
    const span = (axis: THREE.Vector2) => { const at = ring.map((p) => p.dot(axis)); return Math.max(...at) - Math.min(...at); };
    const [l, w] = [span(along), span(new THREE.Vector2(-along.y, along.x))], narrow = Math.min(l, w);
    // A ridge only fits an outline close to a rectangle.
    if (height > 20 || area > 1100 || narrow > 26 || area < l * w * 0.78 || rollOf(index, 7) > 0.85) return void (flat.push(b), kept.push(index));
    const rise = Math.round(Math.min(3.4, narrow * 0.2) * 2);
    const own = !Array.isArray(palette) && houseRoof(id, index, height, area, l, w, along.angle(), palette.clay);
    if (own) {
      // Never higher than the usual roof would make the same house.
      const low = Math.min(own.rise, rise);
      return void tiled.push([height + low, 0, ROOF[own.roof], low, own.turn, 0, "", own.color, 100_000 + index, id, ...outline]);
    }
    tiled.push([height + rise, 0, ROOF.point, rise, 0, 0, "", tiles[Math.floor(rollOf(index, 8) * tiles.length)], 100_000 + index, id, ...outline]);
  });
  return { flat, tiled, numbers: kept };
}

/** Whether a spot lies inside an outline. */
const within = (p: THREE.Vector2, ring: THREE.Vector2[]) => { let on = false; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) on = !on; }); return on; };

type Spot = readonly [x: number, y: number, up: number];

/** Real setbacks, tapers, domes and spires, in their real colors where someone recorded them. */
export function partGeometry(parts: Part[], known: (id: string | 0) => number, ground: Ground, style?: Look, beside: Part[] = [], packed = false, doors?: DoorSpots, sills?: Sills) {
  return partWriter(parts, known, ground, style, beside, doors, sills).finish(packed);
}

// Every slice shares the complete footing, paint and corner accumulator.
// Only the finished geometry is published. A later collision rebuild starts from scratch.
export function partSteps(parts: Part[], known: (id: string | 0) => number, ground: Ground, style?: Look, packed = false, doors?: DoorSpots, sills?: Sills) {
  const size = 260;
  let writer: ReturnType<typeof partWriter> | undefined;
  const prepare: (() => void)[] = [];
  for (let end = size; end < parts.length; end += size) {
    prepare.push(() => (writer ??= partWriter(parts, known, ground, style, [], doors, sills)).append(end));
  }
  const make = () => {
    if (!writer) return partGeometry(parts, known, ground, style, [], packed, doors, sills);
    const current = writer;
    writer = undefined;
    return current.finish(packed);
  };
  return { prepare, make };
}

/** A long wall restarts the pattern, leaving a clipped pane on a short
 * return. Only center it between sharp turns, and only if the new pane
 * fits inside the old fragment and remains at least 40 cm wide. */
export function fitsReturn(ring: THREE.Vector2[], i: number, bay: number, len: number, from: number, to: number, inset: number) {
  const edge = inset + 0.03, first = from - Math.floor(from), count = to - from;
  if (len * (1 - 2 * edge) < 0.4 - 1e-8 || first > inset - 0.03 || first + count >= 1 - edge || first + count * edge < edge) return false;
  return sharpReturn(ring, i, bay, len);
}

function sharpReturn(ring: THREE.Vector2[], i: number, bay: number, len: number) {
  const n = ring.length, a = ring[(i + n - 1) % n], b = ring[i], c = ring[(i + 1) % n], d = ring[(i + 2) % n];
  const next = c.distanceTo(d), prev = a.distanceTo(b);
  if (next < 0.01 || prev < 0.01 || (i + 1 < n && next <= 1.5 * bay)) return false;
  const x = c.x - b.x, y = c.y - b.y;
  return (b.x - a.x) * x + (b.y - a.y) * y <= prev * len / 2 && (d.x - c.x) * x + (d.y - c.y) * y <= next * len / 2;
}

/** Leave a curve alone. A window that would fold around two sharp corners
 * of a short step instead leaves a plain wall on all three faces. Bits 1 and
 * 2 mark this face's first and last bay. The next bay still starts as before. */
export function foldedBays(ring: THREE.Vector2[], i: number, bay: number, from: number, to: number, inset: number) {
  function crosses(j: number, f: number, after: boolean) {
    if (j < 1 || j + 1 >= ring.length) return false;
    const a = ring[j - 1], b = ring[j], c = ring[j + 1], d = ring[(j + 2) % ring.length];
    const middle = b.distanceTo(c), left = after ? f - middle / bay : f, right = after ? f : f + middle / bay;
    // Both turns lie inside even the narrowest pane, with the entire sill
    // on these three faces. Longer walls start a fresh run of whole bays.
    if (middle < 0.01 || left <= inset + 0.03 || right >= 1 - inset - 0.03) return false;
    const first = a.distanceTo(b), last = c.distanceTo(d);
    if (first > 1.5 * bay || last > 1.5 * bay || left - first / bay > inset - 0.09 || right + last / bay < 1 - inset + 0.09) return false;
    const x = c.x - b.x, y = c.y - b.y;
    return (b.x - a.x) * x + (b.y - a.y) * y <= first * middle / 2 && (d.x - c.x) * x + (d.y - c.y) * y <= last * middle / 2;
  }
  function folds(j: number, u: number) {
    const f = u - Math.floor(u);
    return f > inset + 0.03 && f < 1 - inset - 0.03 && (crosses(j, f, false) || crosses(j - 1, f, true));
  }
  return (folds(i, from) ? 1 : 0) | (folds(i + 1, to) ? 2 : 0);
}

/** Ground-floor bays covered by the door frame or its jambs. Work in the same
 * bay coordinates as the shader, including partial bays on short walls. */
function doorBays(a: THREE.Vector2, b: THREE.Vector2, len: number, from: number, to: number, inset: number, entries: [number, number][]) {
  const dx = (b.x - a.x) / len, dz = (a.y - b.y) / len, width = len / (to - from);
  let covered: Set<number> | undefined;
  for (const [x, z] of entries) {
    const east = x - a.x, south = z + a.y;
    if (Math.abs(east * dz - south * dx) > 0.02) continue;
    const center = east * dx + south * dz;
    // Half the frame is 81 cm. Leave 5 cm clear, and allow for the widest
    // opening (3% of a bay) and the stone reveal (another 6%).
    const left = Math.max(from, from + (center - 0.86) / width), right = Math.min(to, from + (center + 0.86) / width);
    if (left >= right) continue;
    for (let k = Math.floor(left); k < right; k++) {
      if (k + inset - 0.09 <= right && k + 1 - inset + 0.09 >= left) (covered ??= new Set()).add(k);
    }
  }
  return covered;
}

/** First visible window row in each run of bays. Read the slope inside complete
 * bays only. A door hides just the bottom row, even on a steep hill. */
export function windowRows(a: THREE.Vector2, b: THREE.Vector2, len: number, from: number, to: number, inset: number, entries?: [number, number][], ground?: Ground, sill = 0, story = 1, floors = 1, lift = 0, folds = 0) {
  const covered = entries && doorBays(a, b, len, from, to, inset, entries);
  if (!ground && !covered && !folds) return;
  const jamb = inset + 0.03;
  const count = to - from, dx = (b.x - a.x) / count, dz = (a.y - b.y) / count;
  const above = (t: number) => ground!(a.x + dx * t, -a.y + dz * t) - sill;
  let runs: { end: number; skip: number; raise?: number }[] | undefined;
  let skip = 0;
  for (let k = Math.floor(from); k < to; k++) {
    const j = k - from;
    // A small rise and plenty of clearance at the center rarely need two
    // extra readings. Always check both jambs on steeper ground.
    const middle = ground ? above(j + 0.5) : 0;
    let high = middle;
    if (ground && (lift > 0.4 || middle >= -0.4)) {
      const left = above(j + jamb), right = above(j + 1 - jamb);
      high = Math.max(left, middle, right);
      // A ridge can pass between samples. Refine only where the ground
      // bends up into the narrowest pane and comes within 5 mm of its sill.
      if (high <= 0 && high >= -0.005 && 2 * middle > left + right) {
        for (let n = 1; n < 20 && high <= 0; n++) if (n !== 10) high = Math.max(high, above(j + jamb + (1 - 2 * jamb) * n / 20));
      }
    }
    const folded = folds && ((folds & 1) && j <= 0 || (folds & 2) && k + 1 >= to);
    const next = folded ? floors : high > 0 ? Math.min(floors, Math.ceil(high / story)) : covered?.has(k) ? 1 : 0;
    if (next === skip) continue;
    runs ??= [];
    if (j > 0) runs.push({ end: j, skip });
    skip = next;
  }
  if (runs) runs.push({ end: count, skip });
  return runs;
}

/** A mapped entrance already split this low wall into a full bay and
 * the start of another. Give that clipped pane its own two jambs, without
 * moving the division or changing a window upstairs. */
export function fitsBesideDoor(ring: THREE.Vector2[], i: number, bay: number, len: number, front: NonNullable<Look["front"]>, runs: ReturnType<typeof windowRows>, entries: [number, number][], ground: Ground, foot: number, tall: number) {
  if (runs?.length !== 2 || runs[0].end !== 1 || runs[0].skip !== 1 || runs[1].skip) return false;
  if (tall - 0.3 >= 1.5 * 3.5) return false; // The shader would draw at least two rows.
  const rest = len - bay, edge = front.inset + 0.03;
  if (rest <= bay * edge || rest * (1 - 2 * edge) < 0.4 || !sharpReturn(ring, i, bay, len)) return false;
  const b = ring[(i + 1) % ring.length], start = ring[i].clone().lerp(b, bay / len);
  if (doorBays(start, b, rest, 0, 1, front.inset, entries)) return false;
  const sill = foot + front.sill * Math.max(2.6, tall - 0.3);
  for (let k = 0; k <= 10; k++) {
    const t = k / 10;
    if (ground(start.x + (b.x - start.x) * t, -start.y + (start.y - b.y) * t) >= sill) return false;
  }
  return true;
}

/** Check complete, visible ground-floor bays. Without a prepared measurement,
 * allow for a 19 cm curb plus a centimeter only beside a mapped door.
 * Leave the lintel and upper rows fixed. */
export function fitSills(a: THREE.Vector2, b: THREE.Vector2, from: number, to: number, front: NonNullable<Look["front"]>, runs: ReturnType<typeof windowRows>, entries: [number, number][], ground: Ground, foot: number, tall: number, finish: boolean, sills?: Sills[string], rows = 0) {
  const span = Math.max(2.6, tall - (tall > 7 ? 1.2 : 0.3)), story = span / (rows || Math.max(1, Math.round(span / 3.5)));
  const len = a.distanceTo(b), dx = (b.x - a.x) / len, dz = (a.y - b.y) / len, width = len / (to - from);
  // Follow the whole wall with an entrance. On another stretch in the
  // same plane, keep the search within five meters plus one bay.
  const reach = 5 + width, fitted: NonNullable<typeof runs> = [];
  let start = 0;
  for (const run of runs ?? [{ end: to - from, skip: 0 }]) {
    // When the last bay was fitted into the end of the wall, sample its
    // real length, keeping the fractional boundary used by the mesh.
    if (!run.skip) for (let j = Math.ceil(from + start) - from; j < run.end; j++) {
      if (j + 1 > run.end && !finish) break;
      const end = Math.min(j + 1, run.end), left = j * width, right = end * width;
      const beside = entries.some(([x, z]) => {
        const east = x - a.x, south = z + a.y, along = east * dx + south * dz;
        if (Math.abs(east * dz - south * dx) > 0.02) return false;
        return (along >= 0 && along <= len) || (along >= left - reach && along <= right + reach);
      });
      if (!beside && !sills) continue;
      // The ledge projects 6% beyond the widest pane on both sides.
      let high = foot;
      const edge = front.inset - 0.09;
      if (beside) for (let k = 0; k <= 10; k++) {
        const d = left + (right - left) * (edge + (1 - 2 * edge) * k / 10);
        high = Math.max(high, ground(a.x + dx * d, -a.y + dz * d));
      }
      const gap = foot + front.sill * story - high;
      // Without a prepared walk, keep the estimate on rising ground.
      // Half-percent steps of one floor, stored above the row flags.
      let raise = high > foot + 0.05 && gap < 0.2 + (finish ? 0.09 * story : 0) ? Math.ceil(200 * (0.09 + (0.2 - gap) / story)) : 0;
      // The pavement can reach the stone even on a level footprint.
      if (sills) {
        const x = a.x + dx * left, z = -a.y + dz * left, X = a.x + dx * right, Z = -a.y + dz * right;
        const key = [x, z, X, Z, foot, story].map(v => Math.round(v * 1000)).join(",");
        if (typeof sills === "function") sills(key, x, z, X, Z, foot, story, raise, !beside);
        else raise = sills[key] ?? raise;
      }
      // Keep at least a meter of glass and avoid oversized corrections.
      if (raise <= 0 || raise > 40 || (0.82 - front.sill - raise * 0.005) * story < 1) continue;
      if (j > start) fitted.push({ end: j, skip: 0 });
      fitted.push({ end, skip: 0, raise });
      start = end;
    }
    if (start < run.end) fitted.push(run);
    start = run.end;
  }
  return runs || fitted.some((r) => r.raise) ? fitted : undefined;
}

/** One height reference for the walls, taps and collisions of every wing of a building. */
export function partFootings(whole: Part[], ground: Ground) {
  // Sections of one building share its footing, or they would step apart on a slope.
  const rings = new Map(whole.map((p) => [p, pairs(p.slice(10) as number[])])), outlines = new Map<number, THREE.Vector2[]>(), feet = new Map<number, ReturnType<typeof footing>>();
  // Contributed towers don't count, so adding one never moves the building.
  for (const p of whole) if (p[8] < CONTRIBUTED || !p[1]) { const own = outlines.get(p[8]); if (own) own.push(...rings.get(p)!); else outlines.set(p[8], [...rings.get(p)!]); }
  for (const p of whole) if (!outlines.has(p[8])) outlines.set(p[8], rings.get(p)!);
  for (const [group, ring] of outlines) feet.set(group, footing(ground, ring));
  return { rings, feet };
}

function partWriter(parts: Part[], known: (id: string | 0) => number, ground: Ground, style: Look | undefined, rest: Part[], doors?: DoorSpots, sills?: Sills) {
  const all = cornersOf({ position: 3, normal: 3, aWall: 2, aBuild: 4, aPaint: 3 });
  const tops = new Map<number, number>();
  // `rest` holds the rest of the same buildings, when that is already drawn. They share its footing.
  const whole = rest.length ? [...rest, ...parts] : parts;
  for (const p of whole) tops.set(p[8], Math.max(tops.get(p[8]) ?? 0, p[0] / 2));

  const { rings, feet } = partFootings(whole, ground);
  // The other sections of a house, for roof overhangs and shared walls.
  const beside = new Map<number, { ring: THREE.Vector2[]; top: number; base: number; eaves: number }[]>();
  for (const p of whole) if (p[8] < CONTRIBUTED) {
    const own = { ring: rings.get(p)!, top: p[0] / 2, base: p[1] / 2, eaves: (p[0] - p[3]) / 2 }, all = beside.get(p[8]);
    if (all) all.push(own); else beside.set(p[8], [own]);
  }

  // Neighbors share a few colors, so each is read once.
  const colors = new Map<string, number[]>([["", [-1, -1, -1]]]), rgb = (c: string) => { let own = colors.get(c); if (!own) colors.set(c, (own = new THREE.Color(c).toArray())); return own; };
  let cursor = 0;
  const append = (end: number) => {
    while (cursor < end) {
    const p = parts[cursor++];
    const [top2, base2, roof, rise2, turn, , wallColor, roofColor, group, id] = p;
    const { foot, rise: lift } = feet.get(group)!;
    const ring = rings.get(p)!, top = top2 / 2 + lift, base = base2 ? base2 / 2 + lift : 0, rise = rise2 / 2, eaves = top - rise;
    // Nobody recorded glass, so anything short of a tower, or with a wall color, gets windows in a wall. Pyramid towers have tall piers.
    const facade = partFacade(p, tops.get(group)!, style);
    const kind = known(id);
    // A single window pane is glass up to its top edge, and has its own lights after dark instead of sharing them with its whole floor.
    let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9];
    if (facade === FACADE.glass) for (const { x, y } of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const single = facade === FACADE.glass && Math.hypot(x1 - x0, y1 - y0) < 2.5 && top - base < 3.5;
    // Floors are counted up to the gutter, because no window fits where a roof cuts through it.
    const pitch = roof === ROOF.point || roof === ROOF.gable || roof === ROOF.slope, seed = (group * 7.31) % 97, drawn = [seed, kind, facade, single ? top + (top > 5.8 ? 1.2 : 0.3) : pitch && rise <= 12 ? Math.max(eaves, 2) : top];
    const bay = bayOf(facade, kind, tops.get(group)!, seed, style?.front);
    const wallPaint = rgb(wallColor), roofPaint = roofColor ? rgb(roofColor) : roof ? wallPaint : rgb("");
    const put = ([x, y, up]: Spot, n: number[], u: number, v: number, color: number[], back?: number, about = drawn) => all.put(x, up + foot, -y, n[0], n[1], n[2], u, v, about, color, back);
    const c = ring.reduce((m, p) => m.add(p), new THREE.Vector2()).divideScalar(ring.length);

    /** A sloping face. A steep one on a tall building is really a wall, so it has windows. `low` and `peak` are where its slope starts and ends, so its tiles lie in rows between a gutter and a ridge. */
    const face = (a: Spot, b: Spot, d: Spot, low = 0, peak = low) => {
      const n = new THREE.Vector3(b[0] - a[0], b[2] - a[2], a[1] - b[1]).cross(new THREE.Vector3(d[0] - a[0], d[2] - a[2], a[1] - d[1]));
      if (n.lengthSq() < 1e-6) return;
      n.normalize();
      const away = n.x * ((a[0] + b[0] + d[0]) / 3 - c.x) - n.z * ((a[1] + b[1] + d[1]) / 3 - c.y);
      if (Math.abs(n.y) > 0.02 ? n.y < 0 : away < 0) n.negate();
      const steep = n.y < 0.5 && rise > 12 && roof !== ROOF.dome && facade !== FACADE.plain;
      const side = Math.hypot(n.x, n.z) || 1;
      for (const p of [a, b, d]) put(p, [n.x, n.y, n.z], steep ? (p[0] * -n.z - p[1] * n.x) / side / bay : peak > low ? peak - p[2] : 0, steep ? p[2] : peak > low ? low - p[2] - 1 : -1, steep ? wallPaint : roofPaint);
    };
    const cover = (points: THREE.Vector2[], up: (p: THREE.Vector2) => number) => {
      if (points.length < 3) return;
      const ups = points.map(up), low = Math.min(...ups), peak = Math.max(...ups);
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(points, [])) face([points[i].x, points[i].y, ups[i]], [points[j].x, points[j].y, ups[j]], [points[k].x, points[k].y, ups[k]], low, peak);
    };

    // The longest wall sets which way a ridge runs.
    let along = new THREE.Vector2(1, 0), longest = 0;
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], x = b.x - a.x, y = b.y - a.y, l = Math.sqrt(x * x + y * y); if (l > longest) { longest = l; along.set(x, y).divideScalar(l); } });
    const reach = (axis: THREE.Vector2) => { const at = ring.map((p) => p.dot(axis)); return [Math.min(...at), Math.max(...at)]; };
    let across = new THREE.Vector2(-along.y, along.x);
    if ((roof === ROOF.gable || roof === ROOF.point) && (reach(across)[1] - reach(across)[0] > reach(along)[1] - reach(along)[0]) !== (turn === 1 && roof === ROOF.gable)) [along, across] = [across, along];

    // A pitched roof reaches a little past the walls, except where another section of the house goes on. A contributor's own shape stays as it is.
    const by = Math.min(0.4, Math.sqrt(Math.abs(THREE.ShapeUtils.area(ring))) * 0.05), outer = new Set<THREE.Vector2>();
    const reached = (uphill?: THREE.Vector2) => {
      if (group >= CONTRIBUTED || base2 || rise < 0.8 || rise > 12 || eaves > 25) return ring;
      const others = beside.get(group)!, free = ring.map((a, i) => {
        const b = ring[(i + 1) % ring.length], d = b.clone().sub(a).normalize(), out = new THREE.Vector2(d.y, -d.x), q = a.clone().add(b).multiplyScalar(0.5).addScaledVector(out, 0.6);
        return !(uphill && out.dot(uphill) > 0.3) && !others.some((o) => o.top > eaves - 0.3 && within(q, o.ring));
      });
      const wide = free.includes(true) ? setBack(ring, free, -by) : null;
      wide?.forEach((q, i) => { if (q.distanceTo(ring[i]) > 0.02) outer.add(q); });
      return wide ?? ring;
    };
    // A hair lower out there, so it never flickers on the roof of the house next door.
    const sink = (p: THREE.Vector2) => (outer.has(p) ? 0.06 : 0);

    let outline = ring;
    let upTo: (p: THREE.Vector2) => number = () => eaves;
    if (roof === ROOF.slope) {
      const bearing = (turn * Math.PI) / 180, down = new THREE.Vector2(Math.sin(bearing), Math.cos(bearing)), [low, high] = reach(down);
      upTo = (p) => eaves + (rise * (high - p.dot(down))) / (high - low || 1);
      cover(reached(down.clone().negate()), (p) => upTo(p) - sink(p));
    } else if (roof === ROOF.gable) {
      const [low, high] = reach(across), ridge = (low + high) / 2, half = (high - low) / 2 || 1, off = (p: THREE.Vector2) => p.dot(across) - ridge;
      upTo = (p) => eaves + rise * (1 - Math.abs(off(p)) / half);
      // Split the outline where the ridge crosses it, so both slopes stay flat.
      const split = (list: THREE.Vector2[]) => list.flatMap((a, i) => { const b = list[(i + 1) % list.length], p = off(a), q = off(b); if (p * q >= -1e-6) return [a]; const c = a.clone().lerp(b, p / (p - q)); if (outer.has(a) && outer.has(b)) outer.add(c); return [a, c]; });
      outline = split(ring);
      const wide = split(reached());
      for (const s of [1, -1]) cover(wide.filter((p) => off(p) * s > -1e-3), (p) => upTo(p) - sink(p));
    } else if (roof === ROOF.point) {
      const [l0, l1] = reach(along), [w0, w1] = reach(across), long = (l1 - l0) / 2, wide = (w1 - w0) / 2, ridge = long > wide * 1.4 ? long - wide : 0;
      const tip = (p: THREE.Vector2): Spot => {
        if (!ridge) return [c.x, c.y, top];
        const q = along.clone().multiplyScalar((l0 + l1) / 2 + Math.max(-ridge, Math.min(ridge, p.dot(along) - (l0 + l1) / 2))).add(across.clone().multiplyScalar((w0 + w1) / 2));
        return [q.x, q.y, top];
      };
      const over = reached(), fall = 0.06 + (by * rise) / (Math.min(long, wide) || 1), low = (p: THREE.Vector2) => (outer.has(p) ? eaves - fall : eaves), least = Math.min(...over.map(low));
      ring.forEach((p, i) => { const j = (i + 1) % ring.length, [a, b] = [over[i], over[j]], ta = tip(p), tb = tip(ring[j]); face([a.x, a.y, low(a)], [b.x, b.y, low(b)], tb, least, top); face([a.x, a.y, low(a)], tb, ta, least, top); });
    } else if (roof === ROOF.mansard) {
      // Steep on the sides that face a street or courtyard, with nearly flat metal above. Walls shared with a neighbor go straight up.
      const { free, deck } = mansardOf(ring, turn, rise);
      if (deck) {
        upTo = () => eaves;
        ring.forEach((a, i) => {
          const j = (i + 1) % ring.length, b = ring[j], p = deck[i], q = deck[j], len = a.distanceTo(b);
          if (len < 0.01) return;
          const out = [(b.y - a.y) / len, 0, (b.x - a.x) / len], n = free[i] ? [out[0] * 0.9, 0.42, out[2] * 0.9] : out;
          // The lowest attic floor has windows, like the walls under it.
          const corner = (s: THREE.Vector2, up: number, u: number) => all.put(s.x, up + foot, -s.y, n[0], n[1], n[2], u / bay, free[i] ? up : -1, drawn, roofPaint);
          const first = corner(a, eaves, 0);
          corner(b, eaves, len);
          const over = corner(q, top, len);
          all.again(first);
          all.again(over);
          corner(p, top, 0);
        });
        all.cover(THREE.ShapeUtils.triangulateShape(deck, []), (i) => all.put(deck[i].x, top + foot, -deck[i].y, 0, 1, 0, 0, -1, drawn, roofPaint, ring.length));
      } else {
        upTo = () => top;
        for (const t of THREE.ShapeUtils.triangulateShape(ring, [])) for (const i of t) put([ring[i].x, ring[i].y, top], [0, 1, 0], 0, -1, roofPaint, ring.length);
      }
    } else if (roof === ROOF.dome) {
      const at = (p: THREE.Vector2, k: number): Spot => { const t = (k / 7) * (Math.PI / 2), q = c.clone().lerp(p, Math.cos(t)); return [q.x, q.y, eaves + rise * Math.sin(t)]; };
      for (let k = 0; k < 7; k++) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; face(at(a, k), at(b, k), at(b, k + 1)); face(at(a, k), at(b, k + 1), at(a, k + 1)); });
    } else {
      // A flat roof sits a little below the top of a wide wall.
      const deck = top - base > 6 && longest > 9 && facade !== FACADE.plain ? top - 1 : top;
      all.cover(THREE.ShapeUtils.triangulateShape(ring, []), (i) => all.put(ring[i].x, deck + foot, -ring[i].y, 0, 1, 0, 0, -1, drawn, roofPaint, ring.length));
    }

    // People walk under the floors of an arcade, so these have a ceiling.
    if (roof === ROOF.arcade) for (const t of THREE.ShapeUtils.triangulateShape(ring, [])) for (const i of [t[0], t[2], t[1]]) put([ring[i].x, ring[i].y, base], [0, -1, 0], 0, -1, [0.62, 0.6, 0.56]);

    // Match the first complete window row under the gutter in buildingFragment.
    // Towers have shops, and recorded sections and short, shared bays keep their own layout.
    const tall = drawn[3], span = Math.max(2.6, tall - (tall > 7 ? 1.2 : 0.3));
    const front = style?.front;
    const ordinary = front && !base2 && group < CONTRIBUTED && kind < 3 && facade === FACADE.punched && tall >= 2.6 && tall <= 12;
    const entries = ordinary && id ? doors?.[id] : undefined;
    const check = ordinary && lift > 0.05;
    const rows = ordinary ? recordedRows(p[5]) : 0;
    const floors = rows || Math.max(1, Math.round(span / 3.5)), story = span / floors;
    // Leave a low plinth above the paving. Even the shallowest cap
    // has 30 cm to spare, so the top row stays below the roof.
    const start = rows ? foot + 0.18 : foot;
    const sill = check ? start + front.sill * story : 0;
    const attic = pitch && group < CONTRIBUTED && !base2 && eaves > 2 && (facade === FACADE.punched || facade === FACADE.ribbon || facade === FACADE.piers);
    // Stacked sections can overlap at a parapet. Stop the lower wall where the
    // next one starts, but only on matching edges facing the same way.
    const above = !roof && top2 / 2 < tops.get(group)! ? beside.get(group)?.filter((o) => o.base > base2 / 2 && o.base < top2 / 2 && o.eaves >= top2 / 2) : undefined;
    let bays = single ? Math.floor(Math.abs(x0 * 31 + y0 * 17)) % 97 : 0;
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length], len = a.distanceTo(b);
      if (len < 0.01) return;
      const nx = (b.y - a.y) / len, nz = (b.x - a.x) / len, whole = len > bay * 1.5;
      let from = whole ? Math.ceil(bays) : bays, to = from + (whole ? Math.round(len / bay) : len / bay);
      const centered = ordinary && !whole && fitsReturn(outline, i, bay, len, from, to, front.inset);
      if (centered) {
        from = Math.floor(from);
        to = from + 1;
      }
      let ha = upTo(a), hb = upTo(b);
      if (above) for (const o of above) {
        if (o.ring.some((q, j) => q.equals(a) && o.ring[(j + 1) % o.ring.length].equals(b))) ha = hb = Math.min(ha, o.base + lift);
      }
      const low = base + foot;
      const slope = check && (whole || centered) ? ground : undefined;
      const folds = ordinary && !whole ? foldedBays(outline, i, bay, from, to, front.inset) : 0;
      let runs = front && (slope || entries || folds) ? windowRows(a, b, len, from, to, front.inset, entries, slope, sill, story, floors, lift, folds) : undefined;
      const finish = entries && front && !whole && rows <= 1 && fitsBesideDoor(outline, i, bay, len, front, runs, entries, ground, start, tall);
      if (entries && front) runs = fitSills(a, b, from, to, front, runs, entries, ground, start, tall, !!finish, sills?.[id], rows);
      let ax = a.x, az = -a.y, left = from, high = ha;
      for (let j = 0; j < (runs?.length ?? 1); j++) {
        const run = runs?.[j], last = !run || run.end === to - from;
        const t = last ? 1 : run.end / (to - from);
        const bx = last ? b.x : a.x + (b.x - a.x) * t, bz = last ? -b.y : -a.y + (a.y - b.y) * t;
        const right = last ? (finish ? Math.ceil(to) : to) : from + run.end, up = last ? hb : ha + (hb - ha) * t;
        // For recorded levels, a bay either hides up to four rows or lifts
        // its sill by up to 40 steps. Keep the old bits for unmarked walls.
        const flags = rows ? 4 * (256 + 64 * (rows - 1) + (run?.skip ? 40 + run.skip : run?.raise ?? 0))
          : run && (4 * run.skip + 16 * (run.raise ?? 0));
        const wall = flags ? [seed, kind + flags, facade, tall] : drawn;
        const first = all.put(ax, low, az, nx, 0, nz, left, base, wall, wallPaint);
        all.put(bx, low, bz, nx, 0, nz, right, base, wall, wallPaint);
        const over = all.put(bx, up + foot, bz, nx, 0, nz, right, up, wall, wallPaint);
        all.again(first);
        all.again(over);
        all.put(ax, high + foot, az, nx, 0, nz, left, high, wall, wallPaint);
        ax = bx; az = bz; left = right; high = up;
      }
      bays = to;
      // Windows under the roof, in a gable that is otherwise a bare wall: on each side of the ridge, and further out and up where a large one has room.
      const [crest, side, up, foot2] = ha > hb ? [a, b, ha, hb] : [b, a, hb, ha], fall = (up - foot2) / len;
      if (!attic || up - foot2 < 2.6 || len < 2.4) return;
      const at = (d: number) => crest.clone().lerp(side, d / len).add(new THREE.Vector2(nx, -nz).multiplyScalar(0.04)), room = up - fall * 1.5 - 1.5 - foot2;
      for (let sill = foot2 + Math.min(1.1, room); room >= 0.3 && up - fall * 1.5 >= sill + 1.49; sill += 3) for (let d = 0.6; d + 1.2 < len && up - fall * (d + 0.9) >= sill + 1.49; d += 2.8) {
        const [p, q] = [at(d), at(d + 0.9)], pane = [seed, kind, FACADE.glass, sill + 1.2 + (sill > 4.6 ? 1.2 : 0.3)];
        for (const [s, z, u] of [[p, sill, 0], [q, sill, 1], [q, sill + 1.2, 1], [p, sill, 0], [q, sill + 1.2, 1], [p, sill + 1.2, 0]] as const) put([s.x, s.y, z], [nx, 0, nz], u, z, wallPaint, undefined, pane);
      }
    });
  }
  };
  return { append, finish(packed = false) { append(parts.length); return all.done(packed); } };
}
