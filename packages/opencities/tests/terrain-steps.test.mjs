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

for (const refined of [false, true]) test(`large ${refined ? "refined" : "ordinary"} terrain keeps every triangle in order with half the index bytes`, async t => {
  const across = 257, last = across - 1;
  const heights = Float32Array.from({ length: across ** 2 }, (_, i) => (i % 23) * 0.5);
  const steps = Array.from(heights, (h, i) => 10 * (h - (heights[i - 1] ?? 0)));
  // Refine neighbors on either side of row boundaries, and the very first and last cells.
  const cells = [0, ...[127, 128, 253, 254, 255].map(z => z * across + 21), 255 * across + 255];
  const squares = cells.map((k, i) => k - (cells[i - 1] ?? 0));
  const fine = refined ? { across: 4, squares, steps: Array.from({ length: cells.length * 16 }, (_, i) => i % 5 - 2) } : undefined;
  const grid = { half: 1024, across, steps, fine }, rest = async () => {};
  assert.equal(await terrainInSteps(grid, true, rest), undefined);
  const prepared = await terrainInSteps(grid, false, rest);
  assert.ok(Array.isArray(prepared) && prepared.length > 1);
  const city = buildHills(grid, [], {}, false, false, false, undefined, undefined, false, prepared);
  t.after(city.dispose);
  const whole = terrainGrid(grid, heights, finerOf(grid, heights)).exact({ x0: 0, z0: 0, x1: last, z1: last });
  assert.equal(whole.index.count, 6 * (last ** 2 + (refined ? 15 * cells.length : 0)));
  let count = 0, bytes = 0, pieces = 0;
  city.mesh.traverse(mesh => {
    if (!mesh.isMesh) return;
    const g = mesh.geometry, indices = g.index.array;
    assert.equal(g, prepared[pieces++]);
    assert.ok(indices instanceof Uint16Array && !indices.includes(65535));
    assert.equal(indices.length % 3, 0);
    for (const key of ["position", "normal"]) {
      const actual = g.attributes[key].array, expected = whole.attributes[key].array;
      for (let i = 0; i < indices.length; i++) {
        const a = indices[i] * 3, b = whole.index.array[count + i] * 3;
        for (let d = 0; d < 3; d++) assert.equal(actual[a + d], expected[b + d]);
      }
    }
    count += indices.length;
    bytes += indices.byteLength;
  });
  assert.equal(pieces, prepared.length);
  assert.equal(count, whole.index.count);
  assert.equal(bytes * 2, whole.index.array.byteLength);
});
