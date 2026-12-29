import { test } from "node:test";
import assert from "node:assert/strict";
import { CONTRIBUTED } from "../src/engine/data.ts";
import { partGeometry } from "../src/engine/parts.ts";
import { buildingFragment, buildingVertex } from "../src/engine/shaders.ts";

const style = { front: { bay: 3.05, inset: 0.27, sill: 0.2, frame: 0.18, brick: 1.8 } };
function walls(rows, top, doors, group = 1, kind = 1) {
  const part = [top, 0, 0, 0, 0, rows ? rows + 5 : 4, "", "", group, "w1", 0, 0, 24, 0, 24, 12, 0, 12];
  const g = partGeometry([part], () => kind, () => 0, style, [], true, doors);
  const { aTurn, aLow } = g.attributes, result = [];
  for (let i = 0; i < aTurn.count; i++) {
    if (aTurn.getZ(i) < 0.99) continue;
    const flags = Math.round(aTurn.getW(i) * 32767) >> 5;
    result.push({ height: aLow.getY(i), count: flags < 256 ? 0 : (flags >> 6) - 3, skip: Math.max(0, flags % 64 - 40) });
  }
  g.dispose();
  assert.ok(result.length);
  return result;
}

test("ceiling light restarts between recorded rows, while shops and authored walls keep the usual phase", () => {
  const [wall] = walls(4, 22);
  assert.equal(wall.count, 4);
  // A 3.5 m repeat would jump down inside panes in the second and third rows.
  const span = wall.height - 1.2, fraction = x => x - Math.floor(x);
  const phase = y => fraction((y - 0.18) / span * wall.count);
  for (const y of [3.5, 7]) {
    const below = phase(y - 0.001), above = phase(y + 0.001);
    assert.ok(below > style.front.sill && above < 0.82 && above > below && above - below < 0.001);
    assert.ok(fraction((y - 0.001) / 3.5) > fraction((y + 0.001) / 3.5));
  }
  for (const rows of [walls(0, 22), walls(4, 26), walls(4, 160), walls(4, 22, undefined, CONTRIBUTED), walls(4, 22, undefined, 1, 3)]) {
    assert.ok(rows.every(r => !r.count));
  }
  const code = buildingFragment.replace(/\s+/g, "");
  assert.ok(code.includes("lampPhase=recorded>0.0?within.y:fract(max(vWall.y,0.0)/3.5)"));
  assert.ok(code.indexOf("lamp*=") > code.lastIndexOf("lamp="));
  assert.ok(code.includes("smoothstep(0.0,1.0,lampPhase)"));
});

test("a doorway hides the last row completely but leaves upper rows visible", () => {
  const doors = { w1: [[10.5, 0]] };
  // When the two soft edges coincide, their product at the joint would be 0.25.
  const code = buildingVertex.replace(/\s+/g, "");
  assert.ok(code.includes("if(firstRow>=recorded)firstRow+=1.0;"));
  assert.ok(code.includes("vRows=vec3(firstRow,raise,recorded)"));
  for (const shader of [buildingVertex, buildingFragment]) assert.match(shader, /flat\s+varying\s+vec3\s+vRows\s*;/);
  for (const n of [1, 2, 3, 4]) {
    const rows = walls(n, n * 5 + 2, doors);
    assert.ok(rows.some(r => !r.skip));
    const door = rows.find(r => r.skip === 1);
    assert.equal(door.count, n);
    const start = door.skip >= n ? door.skip + 1 : door.skip;
    if (n === 1) assert.ok(start - 0.02 > n + 0.02);
    for (let j = 0; j < n; j++) assert.equal(j + 0.5 > start, j > 0);
  }
});
