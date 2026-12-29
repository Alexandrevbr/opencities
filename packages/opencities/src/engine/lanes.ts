import type { Ground } from "./hills.ts";
import { KINDS } from "./fleet-kinds.ts";
import { type Body, type Car, clearAhead } from "./traffic.ts";

export type VehicleSpot = {
  x: number; y: number; z: number; sin: number; cos: number; pitch: number;
  long: number; wide: number; tall: number; kind: number; seed: number; rolled: number; brake: number;
};

export function spotOf(c: Car): VehicleSpot {
  const { long, wide, tall } = KINDS[c.kind];
  return { x: 0, y: -999, z: 0, sin: 0, cos: 1, pitch: 0, long, wide, tall, kind: c.kind, seed: c.seed, rolled: 0, brake: 0 };
}

type Point = { at: number; x: number; y: number; z: number; turn: number; tx: number; tz: number };
export type Steer = (line: Point[], side: number, offset: number) => void;
/** Keep distances along the road, even where the outside lane takes a longer way round. */
function lineOf(c: Car, side: number, steer?: Steer) {
  const line: Point[] = [], offset = side * c.offset;
  const add = (at: number, x: number, y: number, z: number) => line.push({ at, x, y, z, turn: 0, tx: 0, tz: 0 });
  let at = 0, last = 0, ux = 0, uz = 0;
  for (let i = 0; i < c.lengths.length; i++) {
    const length = c.lengths[i];
    if (!length) continue;
    const a = c.points[i], b = c.points[i + 1], dx = (b.x - a.x) / length, dz = (a.y - b.y) / length;
    const y = c.heights?.[i] ?? 0, end = c.heights?.[i + 1] ?? 0;
    if (!last) add(0, a.x - dz * offset, y, -a.y + dx * offset);
    else {
      // Rounding the inside corner takes the axles toward the curb. Leave room for that.
      const dot = ux * dx + uz * dz, cross = ux * dz - uz * dx, inside = cross * side > 0;
      const across = c.offset - (inside ? Math.max(0, c.offset - 2) * Math.abs(cross) : 0);
      // Leave a wheelbase between inside joins, or most of the piece on a tight hairpin.
      const short = Math.min(last, length);
      const limit = inside ? Math.max(0.12 * short, (short - 3) / 2) / Math.abs(cross) : Infinity;
      const k = side * Math.min(Math.min(across, limit) / Math.max(1, 1 + dot), 2.9);
      add(at, a.x - (uz + dz) * k, y, -a.y + (ux + dx) * k);
    }
    // A turn should not move a stop farther along the street.
    if (length > 20) for (const d of [10, length - 10]) add(at + d, a.x + d * dx - dz * offset, y + (end - y) * d / length, -a.y + d * dz + dx * offset);
    at += length; last = length; ux = dx; uz = dz;
    if (at === c.total) add(at, b.x - dz * offset, end, -b.y + dx * offset);
  }
  if (steer && c.lane && !c.heights) steer(line, side, c.offset);
  for (let i = 1; i + 1 < line.length; i++) {
    const a = line[i - 1], p = line[i], b = line[i + 1], before = p.at - a.at, after = b.at - p.at;
    // Round off a few meters either side with a parabola tangent to both lines.
    p.turn = Math.min(3.5, before / 2, after / 2);
    p.tx = ((b.x - p.x) / after - (p.x - a.x) / before) / (4 * p.turn);
    p.tz = ((b.z - p.z) / after - (p.z - a.z) / before) / (4 * p.turn);
  }
  return line;
}

type Axle = { x: number; y: number; z: number; segment: number };
function axle(line: Point[], at: number, out: Axle, ground: Ground, raised: boolean) {
  let i = out.segment;
  while (i && at < line[i].at) i--;
  while (i + 2 < line.length && at > line[i + 1].at) i++;
  out.segment = i;
  const a = line[i], b = line[i + 1], t = (at - a.at) / (b.at - a.at), p = t < 0.5 ? a : b;
  const ease = Math.max(0, p.turn - Math.abs(at - p.at)) ** 2;
  out.x = a.x + (b.x - a.x) * t + ease * p.tx;
  out.z = a.z + (b.z - a.z) * t + ease * p.tz;
  out.y = raised ? a.y + (b.y - a.y) * t : ground(out.x, out.z);
}

/** One line per side of each road. Each axle remembers the last piece it was on. */
export function placement(cars: Car[], ground: Ground, left = false, steer?: Steer) {
  const lines = new Map<number, Point[]>();
  const paths = cars.map((c) => {
    const way = Math.sign(c.speed), side = (c.lane ?? way) * (left ? -1 : 1), key = (c.route + 1) * side;
    let line = lines.get(key);
    if (!line) lines.set(key, line = lineOf(c, side, steer));
    return { line, way, front: { x: 0, y: 0, z: 0, segment: 0 }, rear: { x: 0, y: 0, z: 0, segment: 0 }, at: c.at };
  });
  return (i: number, spot: VehicleSpot, dt: number, who?: Body[]) => {
    const c = cars[i], path = paths[i], { line, way, front, rear } = path, body = KINDS[c.kind];
    axle(line, c.at + way * body.front, front, ground, !!c.heights);
    axle(line, c.at - way * body.rear, rear, ground, !!c.heights);
    const dx = front.x - rear.x, dy = front.y - rear.y, dz = front.z - rear.z, run = Math.hypot(dx, dz), t = body.rear / (body.front + body.rear);
    const x = rear.x + dx * t, y = rear.y + dy * t, z = rear.z + dz * t;
    // Starting the road again doesn't turn the wheels all the way back.
    if (dt) c.rolled += Math.abs(c.at - path.at) > c.total / 2 ? c.now * dt : Math.hypot(x - spot.x, y - spot.y, z - spot.z);
    path.at = c.at;
    spot.x = x; spot.y = y; spot.z = z; spot.pitch = Math.atan2(dy, run);
    if (run) { spot.sin = dx / run; spot.cos = dz / run; }
    spot.rolled = c.rolled; spot.brake = c.brake;
    if (who) c.clear = clearAhead(who, x, y, z, spot.sin, spot.cos, spot.long, spot.wide, spot.tall);
  };
}

/** Kerbs and tip distances alone, available before the street mesh. */
export type RefugeGuide = [x: number, z: number, bx: number, bz: number, left: number, right: number];

/** Prepare once per one-way lane. Keep route distances and stop positions,
 * easing the inside lane towards the road axis alongside the island. */
export function aroundRefuges(rows: RefugeGuide[]): Steer {
  return (line, side, offset) => {
    const spans: [number, number][] = [];
    for (const [x, z, bx, bz, left, right] of rows) {
      const width = Math.hypot(bx - x, bz - z), mx = (x + bx) / 2, mz = (z + bz) / 2;
      for (let i = 1; i < line.length; i++) {
        const a = line[i-1], b = line[i], length = Math.hypot(b.x - a.x, b.z - a.z);
        if (!length) continue;
        const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
        const aligned = (dz * (bx - x) - dx * (bz - z)) / width;
        if (Math.abs(aligned) < .9) continue;
        const along = (mx - a.x) * dx + (mz - a.z) * dz;
        const across = ((mz - a.z) * dx - (mx - a.x) * dz) * side;
        if (along < 0 || along > length || Math.abs(across) > width / 2 + 2.2) continue;
        const at = a.at + (b.at - a.at) * along / length;
        const [back, ahead] = aligned > 0 ? [left, right] : [right, left];
        spans.push([at - back - 3, at + ahead + 3]);
      }
    }
    if (!spans.length) return;
    // Keep the original corners. Long straight approaches need extra control
    // points so the lane returns to its normal position after the crossing.
    const ease = 20;
    for (let i = line.length - 1; i > 0; i--) {
      const a = line[i-1], b = line[i];
      if (!spans.some(([u,v]) => u - ease < b.at && v + ease > a.at)) continue;
      const n = Math.ceil((b.at - a.at) / 4);
      for (let j = n - 1; j > 0; j--) {
        const t = j / n, at = a.at + (b.at - a.at) * t;
        if (spans.some(([u,v]) => u - ease - 5 < at && at < v + ease + 5))
          line.splice(i, 0, { ...a, at, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      }
    }
    const shifted = line.map((p, i) => {
      let amount = 0;
      for (const [a,b] of spans) amount = Math.max(amount, 1 - Math.max(0, a - p.at, p.at - b) / ease);
      if (amount <= 0) return p;
      const a = line[Math.max(0, i-1)], b = line[Math.min(i+1, line.length-1)];
      const dx = b.x - a.x, dz = b.z - a.z;
      // Keep 20 cm on this side of the axis, whatever the lane width.
      const k = side * Math.max(0, offset - .2) * amount * amount * (3 - 2 * amount) / (Math.hypot(dx,dz) || 1);
      return { ...p, x: p.x + dz * k, z: p.z - dx * k };
    });
    for (let i = 0; i < line.length; i++) line[i] = shifted[i];
  };
}
