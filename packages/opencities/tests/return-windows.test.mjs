import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector2 } from "three";
import { buildingGeometry } from "../src/engine/build.ts";
import { CONTRIBUTED } from "../src/engine/data.ts";
import { fitsReturn, partGeometry, windowRows } from "../src/engine/parts.ts";

const look = { front: { bay: 3.095, inset: 0.27, sill: 0.2, frame: 0.18, brick: 1.8 } };
const flat = () => 0;

function bays(g) {
  const { position: p, aWall: w, aTurn: turn } = g.attributes, rows = [];
  for (let i = 0; i < g.index.count; i += 3) {
    const [a, b, c] = g.index.array.subarray(i, i + 3);
    if (turn.getY(a) || w.getY(a) !== w.getY(b) || w.getY(c) <= w.getY(a)) continue;
    rows.push([p.getX(a), p.getZ(a), w.getX(a), w.getX(b), turn.array[4 * a + 3] >> 5]);
  }
  g.dispose();
  return rows;
}

test("both turns of a short return can fit a full pane without changing the door or next wall", () => {
  for (const sign of [-1, 1]) {
    const x = 6 - 2 * sign, ring = [0, 0, 6, 4, x, 4 + sign, x, 18, 0, 18];
    const part = [12, 0, 0, 0, 0, 4, "", "", 1, "w1", ...ring], doors = { w1: [[1.5, -1]] };
    for (const g of [
      partGeometry([part], flat, flat, look, [], true, doors),
      buildingGeometry({ buildings: [["w1", 12, ...ring]], stadiums: [], doors }, flat, flat, look, [1], false, true),
    ]) {
      const row = bays(g);
      // The short wall was clipped at 1.202 and 1.575 bays. The glass now
      // occupies only the middle of that wall, still in bay number one.
      assert.deepEqual(row[0].slice(2), [0, 1, 1]);
      assert.deepEqual(row.find(([x, z]) => x === 3 && z === -2), [3, -2, 1, 2, 0]);
      assert.deepEqual(row.find(([a, b]) => a === x / 2 && b === -2 - sign / 2), [x / 2, -2 - sign / 2, 2, sign === 1 ? 4 : 5, 0]);
    }
    const original = bays(partGeometry([part.with(8, CONTRIBUTED)], flat, flat, look, [], true));
    assert.ok(original[1][3] - original[1][2] < 0.5);
  }
});

test("continuous glass on a curve or on two short walls stays shared", () => {
  const fits = (q, start, end) => fitsReturn([[0, -3], [0, 0], [1.2, 0], q].map(([x, y]) => new Vector2(x, y)), 1, 3, 1.2, start, end, 0.27);
  assert.equal(fits([1.2, 8], 1.2, 1.6), true);
  assert.equal(fits([1.2, 3], 1.2, 1.6), false);
  assert.equal(fits([10, 1], 1.2, 1.6), false);
  assert.equal(fits([1.2, 8], 1.1, 1.5), false);
  assert.equal(fits([1.2, 8], 1.4, 1.8), false);
});

test("a narrow ridge between samples can cross a sill near either jamb", () => {
  const rows = (ground) => windowRows(new Vector2(0, 0), new Vector2(6, 0), 6, 0, 2, 0.27, undefined, ground, 0.6, 3, 2, 0.6);
  for (const peak of [0.99, 2.01]) {
    const ridge = (x) => 0.606 - Math.abs(x - peak) * 0.08;
    assert.deepEqual(rows(ridge), [{ end: 1, skip: 1 }, { end: 2, skip: 0 }]);
    assert.equal(rows((x) => ridge(x) - 0.01), undefined);
  }
  let reads = 0;
  assert.equal(rows(() => { reads++; return 0.599; }), undefined);
  assert.equal(reads, 6);
});

test("the last pane beside a mapped doorway fits before the next corner in both wall builders", () => {
  for (const sign of [-1, 1]) {
    const ring = [0, 0, 9, 0, 9, 16 * sign, 0, 16 * sign];
    const part = [7, 0, 0, 0, 0, 4, "", "", 1, "w1", ...ring], doors = { w1: [[2, 0]] };
    for (const draw of [
      (d, g = flat, n = 1, height = 7) => partGeometry([part.with(8, n).with(0, height)], flat, g, look, [], true, d),
      (d, g = flat, n = 1, height = 7) => buildingGeometry({ buildings: [["w1", height, ...ring]], stadiums: [], doors: d }, g, flat, look, [n], false, true),
    ]) {
      const row = bays(draw(doors));
      assert.deepEqual(row.slice(0, 3).map(([x, , ...rest]) => [x, ...rest]), [[0, 0, 1, 1], [3, 1, 2, 0], [4.5, 2, 5, 0]]);
      assert.equal(bays(draw())[0][3], 1.5);
      assert.equal(bays(draw({ w1: [[2.55, 0]] }))[1][3], 1.5);
      assert.equal(bays(draw(doors, (x) => x > 3 && x < 4.5 ? 2 : 0))[1][3], 1.5);
      assert.equal(bays(draw(doors, flat, 1, 12))[1][3], 1.5);
      const authored = bays(draw(doors, flat, CONTRIBUTED + 2));
      assert.ok(authored.some(([, z, , end]) => z === 0 && end > 1 && end < 2));
    }
  }
});

test("a narrow fragment, a gentle turn and a pane shared with the next wall keep their old ends", () => {
  for (const [width, x, y] of [[7, 7, 16], [9, 24, 2], [9, 9, 8]]) {
    const ring = [0, 0, width, 0, x, y, 0, 16];
    const part = [7, 0, 0, 0, 0, 4, "", "", 1, "w1", ...ring];
    const row = bays(partGeometry([part], flat, flat, look, [], true, { w1: [[2, 0]] }));
    assert.equal(row[0][4], 1);
    assert.ok(Math.abs(row[1][3] - width / 6) < 1e-6);
  }
});
