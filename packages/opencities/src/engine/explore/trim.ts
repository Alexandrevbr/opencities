import * as THREE from "three";
import { bayOf, facadeOf, rollOf } from "../facades.ts";
import { mansardOf, partFacade, trimsAttic } from "../parts.ts";
import { holds, type Solid } from "../pick.ts";
import { FACADE, type Look } from "../shaders.ts";
import type { World } from "./collide.ts";
import type { Roads } from "./roads.ts";
import type { Door, YardGate } from "./shops.ts";
import type { Post } from "./things.ts";
import { reach } from "./fronts.ts";

const FADE = 96, STEP = 10;
const vertex = /* glsl */ `
  varying vec3 vOut, vPaint, vPosition, vReveal, vSun;
  attribute vec3 reveal;
  uniform vec3 uSun;
  void main() {
    // Meters from the middle of the lintel's lower edge, in the door's frame.
    vReveal = vSun = vec3(0.0);
    if (reveal.z > 0.0 && normal.z > 0.5) {
      vec3 across = instanceMatrix[0].xyz, outwards = instanceMatrix[2].xyz;
      vReveal = reveal + position * vec3(length(across), instanceMatrix[1].y, length(outwards));
      vSun = vec3(dot(normalize(across), uSun), uSun.y, dot(normalize(outwards), uSun));
    }
    vOut = normalize(mat3(instanceMatrix) * normal);
    vPaint = instanceColor;
    vPosition = (instanceMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPosition, 1.0);
  }`;
const fragment = /* glsl */ `
  uniform vec3 uSun, uBeam, uShade;
  uniform float uStorm, uSnow;
  varying vec3 vOut, vPaint, vPosition, vReveal, vSun;
  void main() {
    float range = distance(cameraPosition, vPosition);
    float fade = smoothstep(72.0, ${FADE.toFixed(1)}, range);
    if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < fade) discard;
    vec3 paint = mix(vPaint, vec3(1.14, 1.13, 1.12), uSnow * max(vOut.y, 0.0) * 0.92);
    float ambient = 0.6 + 0.12 * vOut.y;
    float sun = max(dot(vOut, uSun), 0.0);
    if (vReveal.z > 0.0 && abs(vReveal.x) < 0.58 && vReveal.y < 0.0 && range < 36.0) {
      float detail = 1.0 - smoothstep(16.0, 36.0, range);
      float rim = min(0.58 - abs(vReveal.x), -vReveal.y);
      ambient *= 1.0 - 0.30 * detail * (1.0 - smoothstep(0.0, 0.085, rim));
      // Project to the front planes of the jambs and lintel. At grazing
      // angles the direct beam is already weak. Leave skylight alone.
      if (vSun.z > 0.0) {
        vec2 ray = vSun.xy / max(vSun.z, 0.001);
        vec2 hit = vReveal.xy + ray * (vec2(0.136, 0.144) - vReveal.z);
        float edge = min(0.58 - abs(hit.x), -hit.y);
        float penumbra = 0.008 + 0.0012 * range;
        sun *= mix(1.0, smoothstep(-penumbra, penumbra, edge), detail);
      }
    }
    vec3 light = uShade * ambient + uBeam * 0.62 * sun * (1.0 - uStorm * 0.75);
    gl_FragColor = vec4(paint * light, 1.0);
  }`;

/** A low vent needs a clear patch of roof. A bounding box alone can put it over a courtyard. */
function fits(ring: THREE.Vector2[], x: number, z: number) {
  if (!holds(ring, x, -z)) return false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b.x - a.x, dz = a.y - b.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z + a.y) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - a.x - t * dx, z + a.y - t * dz) < 1.2) return false;
  }
  return true;
}

/** Whether this wall is one that gets the details below, so nothing else is drawn on it. */
export function takesTrim({ ring, low, high, flat, mansard }: Solid, look: Look) {
  if (mansard) {
    const { part, group } = mansard;
    return ring.length <= 50 && trimsAttic(part, group.height, group.sum / group.count + part[0] / 2 - group.foot, look);
  }
  const tall = high - low;
  return Boolean(flat) && ring.length <= 24 && tall >= 8 && tall <= 38 && Math.abs(THREE.ShapeUtils.area(ring)) >= 45 && facadeOf(flat![2] / 2, rollOf(flat![0], 1), look.glass) === FACADE.punched;
}

/** One reusable batch for the street. Only freestanding gate leaves need collisions. */
export function trimOf(scene: THREE.Scene, world: World, roads: Roads, look: Look, uniforms: Record<string, THREE.IUniform>, small: boolean) {
  const limit = small ? 192 : 384, material = new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, limit), seat = new THREE.Object3D();
  const stone = new THREE.Color(0.73, 0.7, 0.64), metal = new THREE.Color(0.43, 0.45, 0.46);
  const iron = new THREE.Color(0.19, 0.2, 0.21);
  const reveal = new THREE.InstancedBufferAttribute(new Float32Array(limit * 3), 3);
  mesh.geometry.setAttribute("reveal", reveal);
  mesh.setColorAt(0, stone);
  mesh.count = 0;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const wall = (a: THREE.Vector2, b: THREE.Vector2, turn: number) => {
    const length = a.distanceTo(b), nx = (b.y - a.y) / length * turn, nz = (b.x - a.x) / length * turn;
    const x = (a.x + b.x) / 2, z = -(a.y + b.y) / 2;
    seat.rotation.set(0, Math.atan2(nx, nz), 0, "YXZ");
    const box = (along: number, y: number, off: number, w: number, h: number, d: number, color = stone) => {
      seat.position.set(x + nz * along + nx * off, y, z - nx * along + nz * off);
      seat.scale.set(w, h, d);
      seat.updateMatrix();
      reveal.setXYZ(mesh.count, 0, 0, 0);
      mesh.setMatrixAt(mesh.count, seat.matrix);
      mesh.setColorAt(mesh.count++, color);
    };
    return { box, length, x, z, nx, nz };
  };
  let gates: YardGate[] | undefined, guard: ((list: Post[]) => void) | undefined;
  // Only the opening was surveyed. Show plain leaves folded back along the
  // two real walls. Omit the pair if either corner or return has changed.
  const gate = ([a, ax, az, b, bx, bz]: YardGate, rail: Post[]) => {
    const span = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / span, uz = (bz - az) / span;
    const length = span / 2 - 0.19, walls = world.near(ax, az, span + 2);
    function side(id: string, x: number, z: number, sign: number) {
      for (const s of walls) {
        if (s.id !== id || s.open || s.rough || s.site || s.contributed || s.gates) continue;
        const i = s.ring.findIndex((v) => v.x === x && v.y === -z);
        if (i < 0) continue;
        for (const step of [-1, 1]) {
          const q = s.ring[(i + s.ring.length + step) % s.ring.length];
          const d = Math.hypot(q.x - x, -q.y - z);
          if (d < length + 0.3) continue;
          const dx = (q.x - x) / d, dz = (-q.y - z) / d;
          if (dz * ux - dx * uz < 0.98) continue;
          const start = new THREE.Vector2(x + sign * ux * 0.13 + dx * 0.10, -z - sign * uz * 0.13 - dz * 0.10);
          const end = new THREE.Vector2(start.x + dx * length, start.y - dz * length);
          const height = (p: THREE.Vector2) => world.floor(p.x, world.ground(p.x, -p.y), -p.y);
          const y = height(start), tip = height(end);
          if (Math.abs(tip - y) > 0.32 || s.low > y + 0.4 || s.high < y + 2) continue;
          if (walls.some((w) => !w.open && w.low < y + 1.8 && w.high > y && (holds(w.ring, start.x, start.y) || holds(w.ring, end.x, end.y)))) continue;
          return { start, end, y: Math.max(y, tip) };
        }
      }
    }
    const left = side(a, ax, az, 1), right = side(b, bx, bz, -1);
    if (!left || !right) return;
    for (const { start, end, y } of [left, right]) {
      const { box } = wall(start, end, 1);
      const hinge = -length / 2;
      box(hinge, y + 0.87, 0, 0.18, 2.24, 0.18, metal);
      box(hinge, y + 2.01, 0, 0.21, 0.06, 0.21, iron);
      box(0.06, y + 0.98, 0, length - 0.12, 1.77, 0.05, metal);
      for (const h of [0.11, 1.86]) box(0.06, y + h, 0, length - 0.09, 0.07, 0.09, iron);
      for (const p of [hinge + 0.135, -hinge]) box(p, y + 0.985, 0, 0.07, 1.69, 0.09, iron);
      rail.push({ x: start.x, z: -start.y, r: 0.11, tall: 2.25 }, { x: start.x, z: -start.y, to: { x: end.x, z: -end.y }, r: 0.06, tall: 2.10 });
    }
  };
  const balcony = ({ box, length, nx, nz, x, z }: ReturnType<typeof wall>, bay: number, foot: number, tall: number, ceiling: number) => {
    if (!look.front?.balconies || tall < 14 || tall > 30 || length < 9 || length > 32 || Math.hypot(x - px, z - pz) > FADE + STEP) return;
    // Match whole wall bays, not the unrounded spacing on a sloping roof.
    const count = Math.round(length / bay), width = (2 + count % 2) * length / count - 0.6;
    // Two bays is the narrowest balcony, so a wall with one window has none.
    if (count < 2) return;
    const span = tall - 5.8, floor = span / Math.round(span / 3.5);
    const rows = Math.floor((ceiling - foot - 4.6 - 0.35) / floor + 0.18);
    if (rows < 2) return;
    const sill = THREE.MathUtils.lerp(look.front.sill, 0.28, THREE.MathUtils.smoothstep(tall, 24, 40));
    const deck = foot + 4.6 + (rows - 1 + sill) * floor - 0.1;
    // The whole slab, two front rails, two returns and every upright fit, or none go up.
    const half = width / 2 - 0.08, gaps = Math.ceil(2 * half / 0.65);
    if (mesh.count + 5 + gaps + 1 > limit) return;
    // A broad boulevard can be far from the facade. Its center line must actually cross the outward ray.
    let street = Infinity;
    for (const r of roads.near(x, z, 40)) {
      const parallel = nz * r.dx - nx * r.dz;
      if (Math.abs(parallel) < 0.85) continue;
      const t = ((x - r.ax) * nz - (z - r.az) * nx) / parallel;
      if (t < 0 || t > r.long) continue;
      const d = (r.ax + t * r.dx - x) * nx + (r.az + t * r.dz - z) * nz;
      if (d > 1.2 && d <= Math.min(40, 10 + 2 * r.width)) street = Math.min(street, d);
    }
    if (!Number.isFinite(street)) return;
    const walls = world.between(x, z, x + street * nx, z + street * nz);
    for (const along of [-width / 2, 0, width / 2]) {
      const ax = x + nz * along + 0.02 * nx, az = z - nx * along + 0.02 * nz;
      if (walls.some((s) => s.low <= deck && s.high >= deck && holds(s.ring, ax, -az)) || reach(walls, ax, deck, az, nx, nz) < street) return;
    }
    box(0, deck - 0.1, 0.49, width, 0.2, 1.08);
    for (const h of [0.28, 1]) box(0, deck + h, 0.94, half * 2 + 0.06, 0.07, 0.07, iron);
    for (const side of [-1, 1]) box(side * half, deck + 1, 0.47, 0.07, 0.07, 0.94, iron);
    for (let i = 0; i <= gaps; i++) box(half * (2 * i / gaps - 1), deck + 0.5, 0.94, 0.055, 1, 0.055, iron);
  };
  const attic = (ring: THREE.Vector2[], { part, group }: NonNullable<Solid["mansard"]>) => {
    const rise = part[3] / 2, top = group.sum / group.count + part[0] / 2, tall = top - group.foot, eave = top - rise;
    const facade = partFacade(part, group.height, look);
    const { free, deck } = mansardOf(ring, part[4], rise);
    if (!deck) return;
    const bay = bayOf(FACADE.punched, 0, group.height, (part[8] * 7.31) % 97, look.front);
    // The final row of separate panes in buildingFragment. Leave room for its per-building inset variation.
    const span = tall - (tall > 12 ? 4.6 : 0) - 1.2, floor = span / Math.round(span / 3.5);
    const local = 1 - THREE.MathUtils.smoothstep(tall, 24, 40);
    const sill = top - 1.2 - floor * (1 - THREE.MathUtils.lerp(0.28, look.front?.sill ?? 0.28, local));
    const head = top - 1.2 - floor * (0.2 - 0.02 * local);
    const half = bay * (0.5 - THREE.MathUtils.lerp(0.27, (look.front?.inset ?? 0.27) - 0.03, local));
    for (let i = 0; i < ring.length && mesh.count + 2 <= limit; i++) {
      const j = (i + 1) % ring.length, a = ring[i], b = ring[j];
      if (!free[i] || a.distanceTo(b) < 5) continue;
      const face = wall(a, b, 1), { box, length, nx, nz, x, z } = face;
      // Reserve the batch for visible sides, with room for the chase camera and the next step.
      if ((px - x) * nx + (pz - z) * nz < -STEP - 10) continue;
      if (Math.hypot(x - px, z - pz) > FADE + STEP + length / 2) continue;
      box(0, eave - 0.09, 0.14, length, 0.18, 0.34);
      box(0, eave - 0.26, 0.06, length, 0.16, 0.18);
      if (facade !== FACADE.punched) continue;
      balcony(face, bay, group.foot, tall, eave);
      if (sill < eave) continue;
      // The two triangles share a diagonal from the start of the eave to the far deck corner.
      // Interpolate their actual bay coordinates, but skip creased or collapsed setbacks.
      const p = deck[i].clone().sub(a), q = deck[j].clone().sub(b);
      if ([p, q].some((v) => Math.abs(v.y * nz - v.x * nx - rise * 0.45) > 0.02)) continue;
      const left = p.x * nz + p.y * nx, right = q.x * nz + q.y * nx;
      if (length + right - left < length * 0.7) continue;
      const at = (u: number, y: number) => {
        const v = (y - eave) / rise;
        return u - length / 2 + right * Math.min(u / length, v) + left * Math.max(0, v - u / length);
      };
      seat.rotation.x = -Math.atan(0.45);
      const jamb = (u: number, side: number, from: number, to: number) => {
        const mid = (from + to) / 2, along = at(u, to) - at(u, from), up = (to - from) * Math.hypot(1, 0.45);
        seat.rotation.z = -Math.atan2(along, up);
        box(at(u, mid) + side * 0.08, mid, 0.08 - (mid - eave) * 0.45, 0.14, Math.hypot(up, along), 0.25);
      };
      for (let u = bay / 2; u + half + 0.22 < length && mesh.count + 5 <= limit; u += bay) {
        for (const side of [-1, 1]) {
          const edge = u + side * half, split = eave + rise * edge / length;
          if (split > sill && split < head && Math.abs(right - left) > 0.01) {
            jamb(edge, side, sill, split);
            jamb(edge, side, split, head);
          } else jamb(edge, side, sill, head);
        }
        seat.rotation.z = 0;
        const start = at(u - half, head), end = at(u + half, head);
        box((start + end) / 2, head + 0.09, 0.11 - (head + 0.09 - eave) * 0.45, end - start + 0.42, 0.2, 0.32);
      }
    }
  };
  // Bind the surveyed point to the current wall. If an outline changes, an old
  // entrance must never stand by itself or migrate to another building.
  let doors: Map<string, Door[]> | undefined;
  const wood = new THREE.Color(0.13, 0.18, 0.20), panel = new THREE.Color(0.18, 0.24, 0.26);
  const glass = new THREE.Color(0.31, 0.39, 0.44), brass = new THREE.Color(0.65, 0.51, 0.29);
  const entrance = ({ ring, low, high }: Solid, [, x, z, left = -0.81, right = 0.81, top = 2.68]: Door) => {
    const turn = Math.sign(THREE.ShapeUtils.area(ring));
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], length = a.distanceTo(b);
      if (length < 1.8) continue;
      const face = wall(a, b, turn), { nx, nz, box } = face;
      const dx = x - face.x, dz = z - face.z, along = dx * nz - dz * nx;
      if (Math.abs(dx * nx + dz * nz) > 0.02 || along + left < -length / 2 + 0.05 || along + right > length / 2 - 0.05) continue;
      const y = world.ground(x + nx * 0.16, z + nz * 0.16);
      if (low > y + 0.2 || high < y + top + 0.05) continue;
      // Only the position is surveyed. Shorten the lower decorative panel
      // over a raised sidewalk. Do not lift the door or create a step.
      let rise = 0;
      for (const side of [-0.455, 0, 0.455]) {
        const sx = x + nx * 0.099 + nz * side, sz = z + nz * 0.099 - nx * side;
        const base = world.ground(sx, sz), level = world.floor(sx, base, sz);
        if (level - base <= 0.30) rise = Math.max(rise, level - y);
      }
      const cut = THREE.MathUtils.clamp(rise + 0.08 - 0.17, 0, 0.25);
      const drop = Math.max(0, 2.68 - top);
      const inset = (offset: number, height: number, off: number, w: number, h: number, d: number, color: THREE.Color) => {
        box(along + offset, y + height, off, w, h, d, color);
        reveal.setXYZ(mesh.count - 1, offset, height - (2.48 - drop), off);
      };
      inset((left + right) / 2, (top - 0.16) / 2, 0.024, right - left, top + 0.16, 0.06, stone);
      inset(0, 1.17 - drop / 2, 0.056, 1.16, 2.48 - drop, 0.05, wood);
      for (const side of [-1, 1]) box(along + side * 0.68, y + 1.19 - drop / 2, 0.086, 0.20, 2.58 - drop, 0.10);
      box(along, y + 2.58 - drop, 0.084, 1.62, 0.20, 0.12);
      inset(0, 2.23 - drop * 0.6, 0.084, 1, 0.23 - drop * 0.8, 0.016, glass);
      inset(0, 0.59 + cut / 2, 0.088, 0.91, 0.84 - cut, 0.022, panel);
      inset(0, 1.56, 0.088, 0.91, 0.84, 0.022, panel);
      box(along + 0.38, y + 1.08, 0.12, 0.04, 0.19, 0.05, brass);
      return true;
    }
    return false;
  };
  const draw = ({ ring, low, high, flat }: Solid, hasDoor: boolean) => {
    const [index, , height] = flat!, tall = high - low, area = THREE.ShapeUtils.area(ring), turn = Math.sign(area);
    const bay = bayOf(FACADE.punched, 0, height / 2, (index * 7.31) % 97, look.front);
    let front = -1, nearest = 12, bays = 0, middle = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], length = a.distanceTo(b);
      if (length <= bay * 1.5) { bays += length / bay; continue; }
      // Match the whole window bays in buildingGeometry and the two-bay panes in the wall shader.
      const start = Math.ceil(bays), count = Math.round(length / bay);
      bays = start + count;
      if (length < 7 || length > 38) continue;
      const nx = (b.y - a.y) / length * turn, nz = (b.x - a.x) / length * turn;
      const distance = roads.edge((a.x + b.x) / 2 + nx * 2, -(a.y + b.y) / 2 + nz * 2);
      if (distance < nearest) {
        front = i; nearest = distance;
        middle = (Math.floor((start + count / 2) / 2) * 2 + 1 - start) / count;
      }
    }
    if (front < 0) return;
    const face = wall(ring[front], ring[(front + 1) % ring.length], turn), { box, length, nx, nz, x, z } = face;
    box(0, high - 0.18, 0.12, length, 0.24, 0.3);
    box(0, high - 0.39, 0.06, length, 0.18, 0.17);
    // Leave glazing open and stay below the signs, whose lower edge is 3.705 m above the street.
    const along = (middle - 0.5) * length * turn, ground = world.ground(x + nz * along + nx, z - nx * along + nz);
    if (!hasDoor && tall > 12 && Math.abs(ground - low) < 0.5 && Math.abs(along) + 1.2 < length / 2) {
      for (const side of [-1, 1]) box(along + side, ground + 1.45, 0.06, 0.16, 3, 0.18);
      box(along, ground + 3.06, 0.11, 2.32, 0.22, 0.28);
    }
    // Larger roofs already have plant. The flat deck is one meter below the parapet.
    if (Math.abs(area) < 260 && fits(ring, x - nx * 2.5, z - nz * 2.5)) {
      box(0, high - 0.72, -2.5, 1.2, 0.56, 0.8, metal);
      box(0, high - 0.39, -2.5, 1.38, 0.1, 0.98);
    }
    balcony(face, bay, low, tall, high - 1.2);
  };
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4(), forward = new THREE.Vector3(), facing = new THREE.Vector3();
  let px = Infinity, py = Infinity, pz = Infinity, previous: Solid[] | undefined;
  return {
    yards(rows: YardGate[], stand: (list: Post[]) => void) {
      gates = rows;
      guard = stand;
      previous = undefined;
    },
    pavingChanged() {
      if (doors?.size || gates?.length) previous = undefined;
    },
    entrances(rows: Door[]) {
      doors = new Map();
      for (const row of rows) {
        const list = doors.get(row[0]);
        if (list) list.push(row);
        else doors.set(row[0], [row]);
      }
      previous = undefined;
    },
    follow(view: THREE.PerspectiveCamera | THREE.Vector3, contact: Solid[]) {
      // A chase camera sees past the avatar. Rank what it can see first, keeping all directions for a headset.
      const camera = view instanceof THREE.PerspectiveCamera ? view : null;
      const eye = view instanceof THREE.Vector3 ? view : view.position;
      const { x, y, z } = eye;
      if (camera) forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      if (previous === contact && Math.hypot(x - px, y - py, z - pz) < STEP && (!camera || forward.dot(facing) > 0.97)) return;
      px = x; py = y; pz = z; previous = contact;
      if (camera) {
        facing.copy(forward);
        frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      }
      mesh.count = 0;
      if (gates && guard) {
        const rail: Post[] = [];
        for (const row of gates) if (mesh.count + 14 <= limit && Math.hypot(row[1] - x, row[2] - z) <= FADE + STEP) gate(row, rail);
        guard(rail);
      }
      const nearby = [];
      for (const s of world.near(x, z, FADE + STEP)) {
        const distance = s.box.distanceToPoint(eye);
        if (distance > FADE + STEP) continue;
        const mapped = doors && !s.rough && !s.open && !s.contributed && !s.site && !s.gates ? doors.get(s.id) : undefined;
        const detailed = takesTrim(s, look);
        if (mapped || detailed) nearby.push({ s, mapped, detailed, rank: distance + (camera && !frustum.intersectsBox(s.box) ? FADE + STEP : 0) });
      }
      nearby.sort((a, b) => a.rank - b.rank);
      for (const { s, mapped, detailed } of nearby.slice(0, small ? 64 : 128)) {
        let hasDoor = false;
        if (mapped) for (const row of mapped) {
          if (mesh.count + 9 > limit) break;
          if (Math.hypot(row[1] - x, row[2] - z) <= FADE + STEP && entrance(s, row)) hasDoor = true;
        }
        if (mesh.count + 7 > limit) break;
        if (!detailed) continue;
        if (s.mansard) attic(s.ring, s.mansard);
        else draw(s, hasDoor);
      }
      reveal.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() { guard?.([]); scene.remove(mesh); mesh.dispose(); mesh.geometry.dispose(); material.dispose(); },
  };
}
