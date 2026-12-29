import assert from "node:assert/strict";
import { test } from "node:test";
import { buildingGeometry } from "../src/engine/build.ts";
import { CONTRIBUTED } from "../src/engine/data.ts";
import { partGeometry } from "../src/engine/parts.ts";

const look = { front: { bay: 3.095, inset: 0.27, sill: 0.2, frame: 0.18, brick: 1.8 } };
const ring = [0, 0, 8, 0, 8, 1, 10, 1, 10, 18, 0, 18];
const flat = () => 0;
const part = [12, 0, 0, 0, 0, 4, "", "", 1, "w1", ...ring];
const rows = (g) => {
  const { aWall: w, aTurn: turn } = g.attributes, out = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = g.index.array.subarray(i, i + 3);
    if (turn.getY(a) || w.getY(a) !== w.getY(b) || w.getY(c) <= w.getY(a)) continue;
    const skip = turn.array[4 * a + 3] >> 5;
    for (const j of [b, c]) assert.equal(turn.array[4 * j + 3] >> 5, skip);
    out.push([Math.round(6 * w.getX(a)), Math.round(6 * w.getX(b)), skip]);
  }
  g.dispose();
  return out;
};

test("a step through one pane fills all three pieces on both floors and leaves a nearby door alone", () => {
  const doors = { w1: [[1.5, 0]] };
  for (const g of [
    partGeometry([part], flat, flat, look, [], true, doors),
    buildingGeometry({ buildings: [["w1", 12, ...ring]], stadiums: [], doors }, flat, flat, look, [1], false, true),
  ]) {
    // The local bay is 3 m. The 50 cm step crosses the second pane at 1/3 and 1/2.
    assert.deepEqual(rows(g).slice(0, 5), [[0, 6, 1], [6, 8, 2], [8, 9, 2], [9, 11, 2], [12, 30, 0]]);
  }
});

test("curves, a single turn, authored walls, shops, glass and places without local windows retain their bays", () => {
  const draw = (p, style = look, kind = flat) => rows(partGeometry([p], kind, flat, style, [], true));
  const clear = (walls) => assert.ok(walls.length && walls.every(([, , n]) => n === 0));
  for (const p of [part.with(8, CONTRIBUTED), part.with(5, 1), part.with(0, 26), part.with(1, 4)]) clear(draw(p));
  clear(draw(part, {}));
  clear(draw(part, look, () => 3));
  clear(draw([...part.slice(0, 10), 0, 0, 8, 0, 8, 1, 8, 3, 10, 18, 0, 18]));
  clear(draw([...part.slice(0, 10), 0, 0, 8, 0, 9, 0, 11, 1, 10, 18, 0, 18]));
});
