import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { parkTest } from "../src/engine/explore/streets.ts";

const point = (x, y) => new THREE.Vector2(x, y);
const square = (w, s, e, n) => [w, s, e, s, e, n, w, n].map((v) => v * 2);
const far = Array.from({ length: 60 }, (_, i) => square(2500 + 300 * i, 50, 2508 + 300 * i, 64));

test("street parks keep their half-meter coordinates, including negative cells and points on a grid line", () => {
  const ring = square(-256.5, 255.5, 256, 512);
  for (const green of [[ring], [[], ...far, ring]]) {
    const inside = parkTest(green);
    for (const x of [-257, -256.5, -256, -0.5, 0, 255.5, 256, 257]) {
      for (const y of [-256, 255, 255.5, 256, 511.5, 512, 513]) {
        assert.equal(inside(point(x, y)), x >= -256.5 && x < 256 && y >= 255.5 && y < 512);
      }
    }
  }
  assert.equal(parkTest([])(point(0, 0)), false);
});

test("a park can surround a courtyard and another small park can lie inside the courtyard", () => {
  const outer = square(-500, -500, 500, 500), inner = square(-90, -90, 90, 90);
  const joined = [...outer, ...outer.slice(0, 2), ...inner, ...inner.slice(0, 2)];
  const inside = parkTest([joined, ...far, square(-10, -10, 10, 10)]);
  assert(inside(point(300, -20)));
  assert(!inside(point(40, 0)));
  assert(inside(point(0, 0)));
});

test("large forests and nearby parks are tested once in map order, skipping distant cells", () => {
  const checks = [], contains = THREE.Box2.prototype.containsPoint;
  const inside = parkTest([
    square(-50000, 50, 50000, 550), square(-20, 1, 0, 11),
    ...far, square(-40000, 30, 40000, 800), square(-10, -5, 10, 5), square(-5, -5, 5, 5),
  ]);
  THREE.Box2.prototype.containsPoint = function (p) { checks.push(this.min.x); return contains.call(this, p); };
  try {
    assert(inside(point(0, 0)));
    assert.deepEqual(checks, [-50000, -20, -40000, -10]);
    checks.length = 0;
    assert(inside(point(40000, 100)));
    assert.deepEqual(checks, [-50000]);
  } finally { THREE.Box2.prototype.containsPoint = contains; }
});
