import assert from "node:assert/strict";
import test from "node:test";
import { finerOf } from "../src/engine/fine.ts";
import { buildHills, terrainInSteps } from "../src/engine/hills.ts";
import { terrainGrid } from "../src/engine/terrain.ts";

const across = 101, last = across - 1, shape = { half: 800, across };
const heights = Float32Array.from({ length: across ** 2 }, (_, i) => (i % 23) * 0.5);
const steps = Array.from(heights, (h, i) => 10 * (h - (heights[i - 1] ?? 0)));
const fine = { across: 4, squares: [0, 1, 100, 3333, 6664], steps: Array.from({ length: 5 * 16 }, (_, i) => i % 5 - 2) };
const bounds = { x0: 0, z0: 0, x1: last, z1: last };
const same = (left, right) => {
  for (const k of ["position", "normal"]) assert.deepEqual(left.attributes[k].array, right.attributes[k].array);
  assert.deepEqual(left.index.array, right.index.array);
};

test("a whole terrain and its steps agree at the first and last refined cells, even out of order", () => {
  const data = { ...shape, fine }, cells = finerOf(data, heights);
  const a = terrainGrid(data, heights, cells), b = terrainGrid(data, heights, new Map([...cells].reverse()));
  const whole = a.exact(bounds), staged = b.exactSteps(bounds);
  let count = 0;
  for (;;) {
    const next = staged.next();
    if (next.done) { same(next.value, whole); break; }
    count++;
  }
  assert.ok(count >= 3);
  assert.equal(whole.index.count, 6 * (last ** 2 + 5 * 15));
  const edge = { ...bounds, x0: 68, z0: 68 };
  same(a.exact(edge, true), b.exact(edge, true));
});

test("only a non-streaming city prepares its full terrain and hands that same geometry to the mesh", async () => {
  for (const grid of [{ ...shape, steps }, { ...shape, steps, fine }]) {
    const rest = async () => {};
    assert.equal(await terrainInSteps(grid, true, rest), undefined);
    const prepared = await terrainInSteps(grid, false, rest);
    const city = buildHills(grid, [], {}, false, false, false, undefined, undefined, false, prepared);
    assert.equal(city.mesh.geometry, prepared);
    same(prepared, terrainGrid(grid, heights, finerOf(grid, heights)).exact(bounds));
    city.dispose();
  }
});
