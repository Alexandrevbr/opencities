import assert from "node:assert/strict";
import { test } from "node:test";
import { compact } from "../src/engine/corners.ts";
import { CONTRIBUTED } from "../src/engine/data.ts";
import { partGeometry, partSteps, ROOF } from "../src/engine/parts.ts";

const style = { front: { bay: 3, inset: 0.27, sill: 0.2, frame: 0.18, brick: 1.8 } };
const house = [12, 0, 0, 0, 0, 4, "", "", 1, "w1", 0, 0, 24, 0, 24, 12, 0, 12];
const uphill = (x) => x / 10;
const build = (slope = uphill, part = house, k = 1, look = style) => partGeometry([part], () => k, slope, look, [], true);
const flags = (g, i) => g.attributes.aTurn.array[i * 4 + 3];
const panels = (g) => {
  const { position: p, aWall: w, aTurn: turn } = g.attributes, out = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = g.index.array.subarray(i, i + 3);
    if (turn.getZ(a) < 0.99 || w.getY(a) !== 0 || w.getY(b) !== 0 || w.getY(c) <= 0) continue;
    assert.equal(flags(g, a), flags(g, b));
    assert.equal(flags(g, a), flags(g, c));
    out.push([p.getX(a), p.getX(b), w.getX(a), w.getX(b), flags(g, a)]);
  }
  return out;
};

test("a slope crossing the sills leaves the uphill ground floor solid, with the same bays above", () => {
  // Sills at 0.63 m. At x = 6 the wall changes between bays, not halfway across a pane.
  const g = build();
  assert.deepEqual(panels(g), [[0, 6, 0, 2, 8], [6, 12, 2, 4, 40]]);
  const { aWall, aLow } = g.attributes;
  for (let i = 0; i < aWall.count; i++) {
    assert.ok(Math.abs(aLow.getY(i) - 6.6) < 1e-5);
    if (aWall.getY(i) < 0) assert.equal(flags(g, i), 8);
    assert.equal(flags(g, i) & 31, 8);
  }
  assert.deepEqual(panels(build((x) => 1.2 - uphill(x))), [[0, 6, 0, 2, 40], [6, 12, 2, 4, 8]]);
});

test("one high jamb is enough and alternating solid bays never swallow a clear one", () => {
  const terrain = (x) => x === 12 || Math.abs(x - 2.1) < 0.1 || Math.abs(x - 7.5) < 0.1 ? 1 : 0;
  assert.deepEqual(panels(build(terrain)), [[0, 3, 0, 1, 40], [3, 6, 1, 2, 8], [6, 9, 2, 3, 40], [9, 12, 3, 4, 8]]);
});

test("flat walls, known sections, glass, raised floors and shopfronts retain their layout", () => {
  for (const g of [build(() => 2), build(uphill, house, 3), build(uphill, house, 1, {}),
    ...[[8, CONTRIBUTED], [5, 1], [1, 4], [0, 26]].map(([i, value]) => build(uphill, house.with(i, value)))]) {
    for (let i = 0; i < g.attributes.position.count; i++) assert.ok(flags(g, i) < 32);
  }
});

test("ridge ends and slope flags stay identical when packed later or built in steps", () => {
  const parts = Array.from({ length: 270 }, (_, i) => house.with(0, 18).with(2, ROOF.gable).with(3, 6).with(8, i));
  const args = [parts, () => 2, uphill, style], a = compact(partGeometry(...args)), b = partSteps(...args, true);
  for (const prepare of b.prepare) prepare();
  const g = b.make();
  assert.ok(g.attributes.aTurn.array.some((v, i) => i % 4 === 3 && v === 48));
  for (const [k, attr] of Object.entries(a.attributes)) assert.deepEqual(g.attributes[k].array, attr.array);
  assert.deepEqual(g.index.array, a.index.array);
});

test("the side of a hill can hide two rows without losing the windows uphill or down", () => {
  // At 8.5 m the two sills are at 0.73 m and 4.38 m. Only the two middle bays lose both.
  const h = (x) => x === 12 ? 1 : x < 3 ? 0 : x < 9 ? 4.6 : 1;
  for (const kind of [0, 1, 2]) {
    const p = panels(build(h, house.with(0, 16), kind));
    assert.deepEqual(p, [[0, 3, 0, 1, kind * 8], [3, 9, 1, 3, kind * 8 + 64], [9, 12, 3, 4, kind * 8 + 32]]);
  }
});

test("one high jamb may hide a third row but never invents a fourth story", () => {
  const h = (x) => x === 12 ? 1 : Math.abs(x - 7.5) < 0.1 || Math.abs(x - 2.1) < 0.1 ? 18 : 0;
  for (const [height, rows] of [[6, 1], [12, 2], [20, 3]]) {
    assert.deepEqual(panels(build(h, house.with(0, height))).map((p) => p[4]), [8 + 32 * rows, 8, 8 + 32 * rows, 8]);
  }
});

test("on a steep hill both packing paths keep window counts separate from facade and lookup flags", () => {
  const h = (x) => x === 12 ? 2 : x < 3 ? 0 : x < 9 ? 5 : 1;
  const args = [[house.with(0, 16)], () => 2, h, style];
  const later = compact(partGeometry(...args)), direct = partGeometry(...args, [], true);
  assert.deepEqual(panels(later).map(r => r[4]), [16, 80, 48]);
  for (const [k, attr] of Object.entries(later.attributes)) assert.deepEqual(direct.attributes[k].array, attr.array);
  assert.deepEqual(direct.index.array, later.index.array);
});

test("a low average rise can still reach a window beside a bank", () => {
  // 10 cm average rise at the four corners, but the right jamb of bay one meets the bank.
  const reads = [];
  const bank = (x) => {
    reads.push(x);
    return x === 12 ? 0.2 : Math.abs(x - 1.5) < 0.01 ? 0.32 : Math.abs(x - 2.1) < 0.01 ? 0.8 : 0;
  };
  assert.deepEqual(panels(build(bank)), [[0, 3, 0, 1, 40], [3, 12, 1, 4, 8]]);
  assert.ok(reads.some((x) => Math.abs(x - 2.1) < 0.01));
  assert.ok(!reads.some((x) => Math.abs(x - 5.1) < 0.01));
});
