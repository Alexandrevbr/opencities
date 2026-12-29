import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector2 } from "three";
import { prepareSills, sillAt } from "../src/builder/sills.mjs";
import { packRows, unpackRows } from "../src/engine/pack.ts";
import { fingerprint } from "../src/engine/road-facts.ts";
import { cut } from "../src/engine/squares.ts";
import { buildingGeometry } from "../src/engine/build.ts";
import { compact } from "../src/engine/corners.ts";
import { CONTRIBUTED } from "../src/engine/data.ts";
import { fitSills, partGeometry, partSteps } from "../src/engine/parts.ts";

const look = { front: { bay: 3.095, inset: 0.27, sill: 0.2, frame: 0.18, brick: 1.8 } };
const house = [12, 0, 0, 0, 0, 4, "", "", 1, "w1", 0, 0, 24, 0, 24, 12, 0, 12];
const slope = (x) => x / 15;
const doors = { w1: [[10.5, 0]] };
const draw = [
  (p = house, d = doors, g = slope, k = 1, pack = true) => partGeometry([p], () => k, g, look, [], pack, d),
  (p = house, d = doors, g = slope, k = 1, pack = true) => buildingGeometry({ buildings: [[p[9], p[0], ...p.slice(10)]], stadiums: [], doors: d }, g, () => k, look, [p[8]], false, pack),
];

function face(g) {
  const { position: p, aTurn: turn, aWall: w } = g.attributes, rows = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = g.index.array.subarray(i, i + 3);
    if (turn.getZ(a) < 0.99 || w.getY(a) || w.getY(b) || w.getY(c) <= 0) continue;
    const flags = turn.array[4 * a + 3];
    for (const j of [b, c]) assert.equal(turn.array[4 * j + 3], flags);
    assert.equal(Math.floor(turn.getW(a) * 32767 + 0.5), flags);
    rows.push([p.getX(a), p.getX(b), w.getX(a), w.getX(b), flags & 127, flags >> 7]);
  }
  return rows;
}

test("the sill beside a mapped door clears a raised walk without moving the jambs or skipping a row", () => {
  // 6.4 m wall, two 3.05 m floors. Ground at the upper end of the sill
  // is 56.4 cm above the foot. A 19 cm walk would cut into the glass.
  for (const make of draw) for (const kind of [0, 1, 2]) {
    const [low, high, door] = face(make(house, doors, slope, kind));
    assert.deepEqual(low, [0, 6, 0, 2, kind * 8, 0]);
    assert.deepEqual(high.slice(0, 5), [6, 9, 2, 3, kind * 8]);
    assert.deepEqual(door, [9, 12, 3, 4, kind * 8 + 32, 0]);
    const sill = (0.20 + high[5] * 0.005 - 0.09) * 3.05;
    assert.ok(sill > 0.564 + 0.19 && sill < 0.564 + 0.22);
  }
});

test("flat entrances, other walls, authored buildings and shopfronts have no raised sills", () => {
  for (const make of draw) for (const g of [
    make(house, doors, () => 1), make(house, {}), make(house, { w1: [[10.5, -6]] }),
    make(house, { w1: [[10.5, 0.03]] }), make(house.with(8, CONTRIBUTED)), make(house.with(0, 26)), make(house, doors, slope, 3),
  ]) assert.ok(face(g).every(row => !row[5]));
});

test("a bare slope by the entrance leaves a complete pane, while a buried row stays buried", () => {
  // A local bank at the middle of the third bay, with no sidewalk.
  const bank = (x) => Math.abs(x - 7.5) < 0.05 ? 0.64 : 0;
  const flat = face(draw[1](house, doors, bank));
  assert.ok(flat[1][5] > 0 && (0.82 - 0.2 - flat[1][5] * 0.005) * 2.85 >= 1);
  assert.deepEqual(face(draw[0](house, doors, (x) => bank(x) || x / 50)).at(-1), [6, 12, 2, 4, 40, 0]);
});

test("split and direct builds keep the same sill, row and frontage flags", () => {
  const g = compact(draw[0](house, doors, slope, 1, false));
  const jobs = partSteps([house], () => 1, slope, look, true, doors);
  for (const work of jobs.prepare) work();
  for (const built of [jobs.make(), jobs.make(), draw[0]()]) {
    assert.deepEqual(g.index.array, built.index.array);
    for (const [k, attr] of Object.entries(g.attributes)) assert.deepEqual(attr.array, built.attributes[k].array);
  }
  assert.deepEqual(face(compact(draw[1](house, doors, slope, 1, false))), face(draw[1]()));
});

test("an unsplit bay also clears a bank when a door lies on the next stretch", () => {
  const block = [...house.slice(0, 10), 0, 0, 6, 0, 12, 0, 12, 12, 0, 12];
  const next = { w1: [[4.5, 0]] }, slope = (x) => x <= 3 ? 0.53 : 0;
  // Only the second stretch is covered by the door. The first stretch
  // has no door split and still needs its lowest window clear of the slope.
  for (const make of draw) {
    const [window, door] = face(make(block, next, slope));
    assert.deepEqual(window.slice(0, 5), [0, 3, 0, 1, 8]);
    assert.ok(window[5] > 0);
    assert.deepEqual(door, [3, 6, 1, 2, 40, 0]);
  }
});

test("the fitted last pane leaves room below its ledge and samples only this side of the corner", () => {
  const block = [7, ...house.slice(1, 10), 0, 0, 9, 0, 9, 16, 0, 16];
  const entry = { w1: [[2, 0]] }, slope = (x) => x > 4.5 ? 2 : x > 3 && x < 4.5 ? 0.3 : 0;
  for (const make of draw) {
    const [door, end] = face(make(block, entry, slope));
    assert.deepEqual(door, [0, 3, 0, 1, 40, 0]);
    assert.deepEqual(end.slice(0, 5), [3, 4.5, 1, 2, 8]);
    assert.ok((0.20 + end[5] * 0.005 - 0.09) * 3.2 > 0.49);
  }
});

test("allow one more bay beyond five meters on either side of the door, only on the same rising wall", () => {
  for (const sign of [-1, 1]) for (const width of [2.4, 3, 3.9]) {
    const a = new Vector2(), b = new Vector2(sign * width, 0);
    const fit = (gap, z = 0, bank = 0.83) => fitSills(a, b, 0, 1, look.front, undefined, [[sign * (width + gap), z]], () => bank, 0, 9.4, false);
    for (const gap of [5.1, 6.75, 5 + width - 0.001]) {
      const row = fit(gap);
      assert.equal(row?.length, 1);
      const [{ end, skip, raise }] = row;
      assert.equal(end, 1);
      assert.equal(skip, 0);
      assert.ok(raise > 0 && raise <= 40);
      assert.ok((0.2 + 0.005 * raise - 0.09) * 4.1 > 0.83 + 0.19);
    }
    assert.equal(fit(5 + width + 0.001), undefined);
    assert.equal(fit(6.75, 0.021), undefined);
    assert.equal(fit(6.75, 0, 0.2), undefined);
    assert.equal(fit(6.75, 0, 1.9), undefined);
  }
});

test("a high bank under the third window from a door only lifts that sill on both kinds of wall", () => {
  const block = [...house.slice(0, 10), 0, 0, 30, 0, 30, 12, 0, 12];
  const entry = { w1: [[13.5, 0]] }, bank = (x) => x > 3 && x < 6 ? 0.51 : 0;
  for (const make of draw) {
    const [far, raised, level, door] = face(make(block, entry, bank));
    assert.deepEqual(far, [0, 3, 0, 1, 8, 0]);
    assert.deepEqual(raised.slice(0, 5), [3, 6, 1, 2, 8]);
    assert.ok(raised[5] > 0);
    assert.deepEqual(level, [6, 12, 2, 4, 8, 0]);
    assert.deepEqual(door, [12, 15, 4, 5, 40, 0]);
  }
});

test("follow a wall all the way to its door without reaching a separate distant wall", () => {
  for (const sign of [-1, 1]) for (const scale of [2.4, 3.2, 3.9]) {
    const length = 9 * scale, start = new Vector2(), end = new Vector2(0, sign * length);
    const fit = (position, z = 0) => fitSills(start, end, 0, 9, look.front, undefined, [[z, -sign * position]], (x, y) => Math.abs(y) < scale ? 0.83 : 0, 0, 9.4, false);
    const fitted = fit(8.5 * scale);
    assert.equal(fitted?.length, 2);
    const [first, rest] = fitted;
    assert.equal(first.end, 1);
    assert.equal(first.skip, 0);
    assert.ok(first.raise > 0 && first.raise <= 40);
    assert.deepEqual(rest, { end: 9, skip: 0 });
    assert.equal(fit(length + 0.01), undefined);
    assert.equal(fit(8.5 * scale, 0.021), undefined);
  }
});

test("two windows at the far end of an entrance wall clear the walk on both kinds of house", () => {
  const block = [...house.slice(0, 10), 0, 0, 54, 0, 54, 12, 0, 12];
  const entry = { w1: [[1.5, 0]] }, bank = (x) => x > 24 ? 0.51 : x > 21 ? 0.46 : 0;
  for (const make of draw) {
    const [door, level, first, last] = face(make(block, entry, bank));
    assert.deepEqual(door, [0, 3, 0, 1, 40, 0]);
    assert.deepEqual(level, [3, 21, 1, 7, 8, 0]);
    assert.deepEqual(first.slice(0, 5), [21, 24, 7, 8, 8]);
    assert.deepEqual(last.slice(0, 5), [24, 27, 8, 9, 8]);
    assert.ok(first[5] > 0 && last[5] > first[5]);
  }
});

test("follow a partial sidewalk outside either side of the wall and keep room under the ledge", () => {
  for (const sign of [-1, 1]) {
    const fit = (walk, prior = 0) => sillAt(walk, look.front, 0, 0, sign * 3, 0, 0, 4, prior);
    // At 59 cm the glass clears even a raised pavement, but its frame does not.
    const apron = (x, z) => 0.59 + (sign * z > 0 && Math.abs(x) > 2.2 ? 0.19 : 0);
    const steps = fit(apron);
    assert.ok(steps > 0);
    const bottom = (look.front.sill + steps * 0.005 - 0.09) * 4;
    assert.ok(bottom >= 0.8 && bottom < 0.82);
    assert.equal(fit(() => 0.4), 0);
    assert.ok(fit(() => 0.59) > 0);
    assert.equal(fit(() => 0.1, 14), 0);
    assert.equal(fit(() => NaN, 14), 14);
    assert.equal(fit(() => 2, 14), 14);
    // The last 25 cm of a rising ramp count even when the frame already clears.
    assert.ok(fit((x, z) => 0.54 + Math.abs(z) / 2, 14) > fit(() => 0.54, 14));
  }
});

test("only the ground-floor bay with an exact plan and story accepts a prepared correction, including zero", () => {
  const a = new Vector2(), b = new Vector2(3, 0), entries = [[4, 0]];
  const keys = [];
  const fit = (y, plan) => fitSills(a, b, 0, 1, look.front, undefined, entries, () => 0.74, y, 9.4, false, plan);
  const old = fit(0, key => keys.push(key));
  assert.equal(keys.length, 1);
  assert.ok(old[0].raise > 0);
  assert.equal(fit(0, { [keys[0]]: 0 }), undefined);
  assert.deepEqual(fit(0.01, { [keys[0]]: 0 }), fit(0.01));
  assert.equal(fit(0, { [keys[0]]: 15 })[0].raise, 15);
});

test("the full map and packed squares both use measured paving beside a mapped entrance", () => {
  // A 1 in 15 slope. Building 0 was replaced, so this one must keep its number 1.
  const hills = { half: 60, across: 2, steps: [0, 80, -80, 80] };
  const place = { look, center: [47, -0.5], mappedSidewalks: {} };
  const known = () => 1;
  for (const simple of [false, true]) {
    const data = { hills, stadiums: [], roads: [[10, -120, -14, 120, -14]], doors, gone: [0], buildings: simple ? [["w1", 12, ...house.slice(10)]] : [], parts: simple ? [] : [house] };
    const squares = () => cut(data, place.center, undefined, known);
    const facts = side => ({ fits: fingerprint(data), names: [""], kinds: [{ sidewalk: [side, side] }], roads: { name: [0], kind: [0] }, decks: { name: [], kind: [] } });
    const prepare = (rows, file) => prepareSills(place, data, rows, {}, name => name === "road-facts.json" ? file : null);
    assert.equal(prepare(squares().rows, null), undefined);
    assert.equal(prepare(squares().rows, { ...facts(0), fits: "other roads" }), undefined);
    const { rows } = squares();
    const sills = prepare(rows, facts(0));
    const fallback = cut({ ...data, sills }, place.center, undefined, known);
    assert.equal(fallback.base.sills, undefined);
    const [key, row] = rows.entries().next().value;
    assert.deepEqual(row.sills, fallback.rows.get(key).sills);
    assert.deepEqual(Object.values(row.sills.w1), [4, 17]);
    const ground = (x) => 4 + x / 15;
    function geometry(r) {
      return simple ? buildingGeometry({ ...data, sills: r.sills }, ground, known, look, [1], false, true)
        : partSteps(r.p, known, ground, look, true, r.doors, r.sills).make();
    }
    const without = face(geometry(unpackRows(packRows(row))));
    const paved = squares();
    prepare(paved.rows, facts(1));
    const withCurb = face(geometry(paved.rows.get(key)));
    assert.deepEqual(without.at(-1), withCurb.at(-1));
    assert.deepEqual(without.map(w => w.slice(0, 5)), withCurb.map(w => w.slice(0, 5)));
    assert.deepEqual(without.map(w => w[5]), [0, 4, 17, 0]);
    assert.deepEqual(withCurb.map(w => w[5]), [3, 16, 29, 0]);
  }
});

test("the stone can meet a raised courtyard even when the facade's footing is level", () => {
  const a = new Vector2(), b = new Vector2(3, 0), entries = [[4, 0]];
  const fit = plan => fitSills(a, b, 0, 1, look.front, undefined, entries, () => 0, 0, 9.4, false, plan);
  // No road data: the flat footprint alone should not lift a window.
  assert.equal(fit(), undefined);
  const plan = {};
  fit((key, ...bay) => {
    plan[key] = sillAt((x, z) => z > 0.2 ? 0.48 : 0, look.front, ...bay);
  });
  const [{ raise }] = fit(plan);
  assert.ok((0.2 - 0.09 + raise * 0.005) * 4.1 >= 0.5);
  assert.ok((0.2 - 0.09 + (raise - 1) * 0.005) * 4.1 < 0.5);
});

test("a narrow high point clears the ledge between samples on a wide bay", () => {
  for (const sign of [-1, 1]) {
    const fit = walk => sillAt(walk, look.front, 0, 0, sign * 4, 0, 0, 4, 0);
    // The highest 12 mm of this ramp lie between the old 40 mm samples.
    const steps = fit(x => Math.max(0, 0.49 - 6 * Math.abs(Math.abs(x) - 0.74)));
    assert.ok((0.2 - 0.09 + steps * 0.005) * 4 > 0.49);
    for (const thickness of [0.022, 0.036]) {
      const height = (0.2 - thickness) * 4 + 0.01;
      const correction = fit(() => height);
      assert.ok((0.2 - 0.09 + correction * 0.005) * 4 >= height + 0.02);
    }
  }
});

test("a missing or different level keeps the fallback and a zero adjustment survives packing", () => {
  const fit = walk => sillAt(walk, look.front, 0, 0, 3, 0, 0, 4, 14);
  assert.equal(fit((x, z) => z > 0.2 ? NaN : 0.48), 14);
  assert.equal(sillAt(() => 0, look.front, 0, 0, 0, 0, 0, 4, 14), 14);
  assert.equal(prepareSills({ look }, { roads: [[10, 0, 0, 2, 0]], doors }, new Map(), null, () => null), undefined);
  const data = { stadiums: [], roads: [], doors, buildings: [], parts: [house] };
  const [row] = cut(data, [47, -0.5], undefined, () => 1).rows.values();
  row.sills = { w1: { "0,0,3000,0,0,4000": 0 } };
  assert.deepEqual(unpackRows(packRows(row)).sills, row.sills);
});

test("away from a door the pane itself must be cut at all three depths", () => {
  for (const sign of [-1, 1]) {
    const fit = walk => sillAt(walk, look.front, 0, 0, 3 * sign, 0, 0, 4, 0, true);
    assert.equal(fit(() => 0.805), 0);
    assert.equal(fit(() => 0.81), 20);
    assert.equal(fit(x => Math.abs(x) < 0.85 ? 0.97 : 0), 0);
    for (const gap of [0.001, 0.01, 0.03]) {
      assert.equal(fit((x, z) => Math.abs(sign * z - gap) < 0.0001 ? 0 : 0.92), 0);
    }
    assert.equal(fit((x, z) => sign * z > 0.2 ? NaN : 0.91), 0);
    assert.equal(fit(() => 1.24), 0);
  }
});

test("on another wall only a prepared record can lift the complete pane", () => {
  const a = new Vector2(), b = new Vector2(3, 0);
  const at = plan => fitSills(a, b, 0, 1, look.front, undefined, [[1, 1]], () => 1, 0, 12.3, false, plan);
  assert.equal(at(), undefined);
  const plan = {};
  at((key, ...bay) => {
    assert.equal(bay.at(-1), true);
    assert.equal(bay.at(-2), 0);
    plan[key] = sillAt(() => 0.84, look.front, ...bay);
  });
  assert.equal(Object.keys(plan).length, 1);
  assert.equal(at({}), undefined);
  assert.ok(at(plan)[0].raise > 0);
});

test("a guard on pane height limits the change outside entrance walls", () => {
  const fit = away => sillAt(() => 0.82, look.front, 0, 0, 3, 0, 0, 3.05, 0, away);
  assert.ok(fit(false) > 0);
  assert.equal(fit(true), 0);
});

test("separate bumps in front of a window must not look like buried glass", () => {
  for (const sign of [-1, 1]) {
    const fit = walk => sillAt((x, z) => walk(sign * x, sign * z), look.front, 0, 0, 3 * sign, 0, 0, 4, 0, true);
    assert.equal(fit((x, z) => Math.abs(x - (z < 0.006 ? 1 : z < 0.02 ? 1.5 : 2)) < 0.055 ? 0.89 : 0), 0);
    assert.equal(fit(x => Math.abs(x - 1.6) < 0.055 ? 0.89 : 0), 24);
  }
});
