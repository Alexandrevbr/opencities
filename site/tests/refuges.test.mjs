import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { unpack } from "../../packages/opencities/src/engine/pack.ts";
import { makePlace } from "../scripts/place.mjs";

test("the base and whole scene carry the same lane guides even where there are no doors", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "opencities-refuges-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const id = "fr/test", write = (name, data) => writeFileSync(join(folder, name), JSON.stringify(data));
  write("place.json", { id, look: "city", center: [48, 0], landmarks: [], reach: 1000 });
  write("scene.json", { reach: 1000, buildings: [], stadiums: [], roads: [[11, -300, 0, 300, 0]], green: [], water: [], land: [], piers: [], islands: [] });
  const guide = [0, 2, 0, 4, 6.05, 8.12];
  const make = async (preview, refuges) => {
    write("street.json", { shops: [], refuges });
    const { files } = await makePlace({ id, folder, near: [], spans: [], preview });
    const read = (file) => JSON.parse(files.get(file));
    const { squares } = read("place.json");
    const root = "squares/" + squares.made;
    const base = read(root + "/base.json");
    if (!preview) assert.deepEqual(unpack(read(root + "/base-packed.json")), base);
    if (refuges?.length) {
      assert.deepEqual(base.refuges, [guide]);
      assert.deepEqual(read("scene.json").refuges, base.refuges);
    } else {
      assert.ok(!("refuges" in base));
      assert.ok(!files.has("scene.json"));
    }
    return squares.made;
  };
  const without = await make(false);
  assert.equal(await make(false, []), without);
  const withGuide = await make(false, [[...guide, 3, true]]);
  assert.notEqual(withGuide, without);
  assert.equal(await make(false, [[...guide, 4]]), withGuide);
  // The crossing type changes the paving, never the guides a driver sees.
  assert.equal(await make(false, [[...guide, "median"]]), withGuide);
  await make(true, [[...guide, "median"]]);
  await make(true, [[...guide, 3]]);
});
