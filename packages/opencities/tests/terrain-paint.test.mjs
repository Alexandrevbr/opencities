import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { buildHills, paintFlat } from "../src/engine/hills.ts";

function drawing(fail = false) {
  const events = [], original = { name: "original" };
  const renderer = {
    capabilities: { getMaxAnisotropy: () => 4, maxTextureSize: 4096 },
    target: original, getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; },
    getClearColor: () => new THREE.Color("#444444"), getClearAlpha: () => 0.6,
    setClearColor(c, a) { this.alpha = a; }, clear() {}, xr: { enabled: true }, sortObjects: true,
    render(scene) {
      assert(!this.xr.enabled && !this.sortObjects);
      const colors = scene.children.map(({ material, frustumCulled }) => {
        assert(material.transparent && material.forceSinglePass && material.side === THREE.DoubleSide);
        assert(!material.depthWrite && !frustumCulled);
        material.addEventListener("dispose", () => events.push("material"));
        return material.color.getHexString();
      });
      events.push([this.target.width, ...colors]);
      if (fail) throw new Error("context lost");
    },
  };
  const layer = (color, over = false) => {
    const geometry = new THREE.PlaneGeometry();
    geometry.addEventListener("dispose", () => events.push(color));
    return { geometry, color, over };
  };
  return { events, renderer, original, layer };
}

test("the closer map adds sidewalks without uploading the overlapping buffers twice", () => {
  const { events, renderer, original, layer } = drawing();
  const ground = layer("#ff0000"), green = layer("#008000", true), street = layer("#0000ff", true), walk = layer("#999999", true);
  const close = { half: 4, walk: walk.color, paint: [ground, green, walk, street] };
  const hills = buildHills({ across: 2, half: 8, steps: [0, 0, 0, 0] }, [ground, green, street], {}, false, false, false, undefined, close);
  for (const small of [true, false]) {
    events.length = 0;
    hills.draw(renderer, small);
    const n = small ? 2048 : 4096;
    assert.deepEqual(events.slice(0, 2), [[n, "ff0000", "008000", "0000ff"], [n / 2, "ff0000", "008000", "999999", "0000ff"]]);
    assert.deepEqual(events.slice(2).filter(v => v !== "material"), [ground.color, green.color, street.color, walk.color]);
    assert.equal(events.filter(v => v === "material").length, 7);
    assert.equal(renderer.target, original);
  }
  hills.dispose();
  hills.mesh.geometry.dispose();
  hills.material.dispose();
});

test("even a failed standalone paint releases temporary buffers and restores the renderer", () => {
  const { events, renderer, original, layer } = drawing(true);
  assert.throws(() => paintFlat(renderer, [layer("#ff0000")], [-1, -1, 1, 1], 16), /context lost/);
  assert.equal(renderer.target, original);
  assert(renderer.xr.enabled && renderer.sortObjects);
  assert.equal(renderer.alpha, 0.6);
  assert.deepEqual(events, [[16, "ff0000"], "material", "#ff0000"]);
});
