import { test } from "node:test";
import assert from "node:assert/strict";
import { partGeometry, partSteps } from "../src/engine/parts.ts";
import { packRows, unpackRows } from "../src/engine/pack.ts";
import { compact } from "../src/engine/corners.ts";

const style = { front: { bay: 3.095, inset: 0.27, sill: 0.2, frame: 0.18, brick: 1.8 } };
const house = (n, top = 22) => [top, 0, 0, 0, 0, n ? n + 5 : 4, "", "", 1, "w1", 0, 0, 24, 0, 24, 12, 0, 12];
const level = () => 0;
const build = (p, ground = level, kind = 1, doors, sills) => partGeometry([p], () => kind, ground, style, [], true, doors, sills);
function faces(g) {
  const { position: p, aTurn: turn, aWall: w } = g.attributes, rows = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = g.index.array.subarray(i, i + 3);
    if (turn.getZ(a) < 0.99 || w.getY(a) || w.getY(b) || w.getY(c) <= 0) continue;
    const value = Math.floor(turn.getW(a) * 32767 + 0.5);
    for (const j of [a, b, c]) assert.equal(value, turn.array[4 * j + 3]);
    const flags = value >> 5, detail = flags % 64;
    rows.push({ start: p.getX(a), end: p.getX(b), kind: (value >> 3) & 3, n: flags < 256 ? 0 : (flags >> 6) - 3,
      hidden: flags < 256 ? flags % 4 : Math.max(0, detail - 40), lift: flags < 256 ? flags >> 2 : detail > 40 ? 0 : detail });
  }
  return rows;
}

test("recorded window rows preserve the roof, the wall geometry, the bay spacing and picking", () => {
  for (const n of [1, 2, 3, 4]) for (const kind of [0, 1, 2]) {
    const plain = build(house(0), level, kind), mapped = build(house(n), level, kind);
    for (const attr of ["position", "aWall", "aLow", "aPaint"]) assert.deepEqual(mapped.attributes[attr].array, plain.attributes[attr].array);
    assert.deepEqual(mapped.index.array, plain.index.array);
    assert.deepEqual(faces(mapped), [{ start: 0, end: 12, kind, n, hidden: 0, lift: 0 }]);
    assert.equal(faces(plain)[0].n, 0);
  }
  assert.equal(faces(build(house(4, 25)))[0].n, 0);
  assert.equal(faces(build(house(4), level, 3))[0].n, 0);
});

test("a mapped doorway still hides exactly one row and a prepared sill uses the measured storey", () => {
  const doors = { w1: [[10.5, 0]] }, seen = {};
  const survey = { w1: (key, x, z, end, Z, foot, story) => {
    assert.ok(Math.abs(foot - 0.18) < 0.001);
    assert.ok(Math.abs(story - 2.45) < 0.001);
    if (z === 0 && Z === 0 && x === 0) seen[key] = 3;
  } };
  build(house(4), level, 1, doors, survey);
  const rows = faces(build(house(4), level, 1, doors, { w1: seen }));
  assert.equal(rows[0].lift, 3);
  assert.equal(rows.at(-1).hidden, 1);
  assert.ok(rows.every(r => r.n === 4 && r.kind === 1));
});

test("a steep bank can hide four rows without changing the level or sill fields", () => {
  const ground = (x) => Math.abs(x - 7.5) < 0.05 ? 11 : x / 100;
  const rows = faces(build(house(4), ground, 2));
  assert.ok(rows.some(r => r.hidden === 4));
  assert.ok(rows.every(r => r.n === 4 && r.lift === 0 && r.kind === 2));
});

test("recorded walls survive packing, subdivision, and direct preparation", () => {
  const p = house(4), rows = { b: [], p: [p], t: [] };
  const again = unpackRows(packRows(rows));
  assert.deepEqual(again.p, [p]);
  const jobs = partSteps(again.p, () => 1, level, style, true);
  jobs.prepare.forEach(fn => fn());
  const direct = build(p);
  for (const g of [jobs.make(), compact(partGeometry([p], () => 1, level, style))]) {
    for (const name in direct.attributes) assert.deepEqual(g.attributes[name].array, direct.attributes[name].array);
  }
});
