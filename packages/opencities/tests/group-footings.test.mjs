import { test } from "node:test";
import assert from "node:assert/strict";
import { CONTRIBUTED } from "../src/engine/data.ts";
import { partGeometry } from "../src/engine/parts.ts";
import { solidsOf } from "../src/engine/pick.ts";

const slope = (x) => x / 2;
const wing = (x, group, id = "w1") => [8, 0, 0, 0, 0, 4, "", "", group, id, x, 0, x + 8, 0, x + 8, 8, x, 8];
const span = (parts, all = true) => solidsOf({ parts, buildings: [] }, slope, all).map((s) => {
  assert.equal(s.box.min.y, s.low);
  assert.equal(s.box.max.y, s.high);
  return [s.low, s.high];
});

test("touching wings on a hill use one roof datum in drawing, walking and picking", () => {
  const parts = [wing(0, 2), wing(8, 2)];
  const g = partGeometry(parts, () => 0, slope);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) assert.ok([0, 6].includes(pos.getY(i)));
  for (const all of [true, false]) assert.deepEqual(span(parts, all), [[0, 6], [0, 6]]);
  assert.deepEqual(span([parts[0], wing(8, 3)]), [[0, 5], [2, 7]]);
  assert.deepEqual(span([parts[0], wing(8, 2, 0)], false), [[0, 6]]);
});

test("a raised floor meets the wing below while a contributed tower never moves its footing", () => {
  for (const group of [7, CONTRIBUTED]) {
    const base = wing(0, group), tower = wing(8, group).with(1, 8).with(0, 18);
    const y = group === 7 ? 2 : 1;
    assert.deepEqual(span([tower, base]), [[y + 4, y + 9], [0, y + 4]]);
    assert.deepEqual(span([base, tower]), [[0, y + 4], [y + 4, y + 9]]);
    assert.deepEqual(span([tower]), [[7, 12]]);
  }
});

test("a tiny wing has the weight of its corners, even in a noncontiguous group", () => {
  const triangle = wing(8, 2).slice(0, -2);
  const top = 4 + (0 + 2 + 2 + 0 + 2 + 4 + 4) / 7;
  assert.deepEqual(span([wing(0, 2), wing(20, 1, "w2"), triangle]), [[0, top], [5, 10], [0, top]]);
});
