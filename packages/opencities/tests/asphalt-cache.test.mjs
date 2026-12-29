import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { streetsOf } from "../src/engine/explore/streets.ts";

function make(ground = () => 0) {
  const scene = new THREE.Scene();
  const street = streetsOf(scene, [], [], ground, { defines: {}, uniforms: {} });
  const asphalt = scene.children.find((mesh) => mesh.material.uniforms.uWalk.value === 0);
  return { street, asphalt };
}

// Compare the packed index buffer to triangulating every patch from scratch.
function reference(patches) {
  const index = [];
  let before = 0;
  for (const flat of patches) {
    const ring = [];
    for (let i = 0; i < flat.length; i += 2) ring.push(new THREE.Vector2(Math.round(flat[i] * 100), Math.round(-flat[i + 1] * 100)));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring, [])) index.push(before + a, before + b, before + c);
    before += flat.length / 2;
  }
  return index;
}

test("asphalt retains both windings, centimeter collapses and the largest allowed outline", (t) => {
  const { street, asphalt } = make();
  const patches = [
    [-4, -4, 1, -3, -4, 1], [-4, -4, -4, 1, 1, -3],
    [0, 0, 5, 0, 4, 0.004], [0, 0, 0.004, 0.004, 6, 0],
    [0, 0.005, -3.015, 0.004, 2.035, -0.003],
    Array.from({ length: 64 }, (_, i) => [5 * Math.cos(i * Math.PI / 32), 5 * Math.sin(i * Math.PI / 32)]).flat(),
  ];
  const expected = reference(patches);
  const calls = t.mock.method(THREE.ShapeUtils, "triangulateShape");
  street.surface(patches);
  for (const x of [0, 70, 140]) {
    street.follow(x, 0, []);
    assert.deepEqual([...asphalt.geometry.index.array], expected);
  }
  assert.equal(calls.mock.callCount(), 1);
  street.dispose();
});

test("reusing asphalt indices follows the new origin, height and vertex offset, and forgets distant or replaced patches", (t) => {
  let level = 0;
  const { street, asphalt } = make(() => level);
  const triangle = [-260, 0, -258, 0, -260, 2], yard = [0, 0, 4, 0, 4, 2, 1, 1, 0, 2];
  const ramp = [0, -3, 0.2, 2, -3, 0.2, 0, -1, 0.2];
  const replacement = [2, 2, 2, 4, 4, 4, 4, 2];
  const both = reference([triangle, yard]), alone = reference([yard]), next = reference([replacement]);
  const calls = t.mock.method(THREE.ShapeUtils, "triangulateShape");
  street.surface([triangle, yard], [ramp]);
  const check = (x, expected, count) => {
    street.follow(x, 0, []);
    assert.equal(calls.mock.callCount(), count);
    assert.deepEqual([...asphalt.geometry.index.array], [0, 1, 2, ...expected.map((n) => n + 3)]);
    assert(Math.abs(street.floor(0.5, level, -2.5) - level - 0.2) < 0.001);
    const pos = asphalt.geometry.attributes.position, i = pos.count - yard.length / 2;
    assert.equal(asphalt.position.x + pos.getX(i) * asphalt.scale.x, yard[0]);
    assert(Math.abs(asphalt.position.y + pos.getY(i) * asphalt.scale.y - level - 0.03) < 0.001);
  };
  check(0, both, 1);
  level = 1.5;
  check(70, alone, 1);
  street.follow(600, 0, []);
  assert.equal(asphalt.geometry.index.count, 0);
  assert.equal(street.floor(0.5, level, -2.5), level);
  check(0, both, 2);
  // A new street file can use the same arrays in a different order.
  yard.splice(0, yard.length, ...replacement);
  street.surface([yard], [ramp]);
  check(0, next, 3);
  street.dispose();
});
