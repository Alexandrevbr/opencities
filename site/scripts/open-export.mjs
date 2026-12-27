// TRIAL, not used by the site. Turns one place into two open 3D formats, so other 3D maps can use it without our viewer:
//   OGC 3D Tiles 1.1 with glTF 2.0 tiles, for globes such as CesiumJS, and CityJSON 2.0, for GIS and city-model tools.
//   node site/scripts/open-export.mjs us/hanover /tmp/out --geoid -27.9
//
// What it keeps: the ground, every building and building part with the viewer's own shapes and roofs, and the credit.
// What it leaves out for now: photos on the ground and roofs, streets, water, trees, bridges, 3D landmark models and colors by style.
// `--geoid` is how far the Earth's ellipsoid is below the sea at the place, in meters. Our heights count from the sea, and 3D Tiles
// count from the ellipsoid (WGS 84), so without it everything stands that far too high or too low.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildingGeometry } from "../../packages/opencities/src/engine/build.ts";
import { applyEdits } from "../../packages/opencities/src/engine/data.ts";
import { tileOf } from "../../packages/opencities/src/engine/grid.ts";
import { groundOf } from "../../packages/opencities/src/engine/hills.ts";
import { partGeometry } from "../../packages/opencities/src/engine/parts.ts";
import { zeroOf } from "../../packages/opencities/src/engine/sea.mjs";
import { FULL } from "../../packages/opencities/src/engine/world-format.mjs";

const M = 111320, A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F);
const json = (f) => JSON.parse(readFileSync(f, "utf8"));

/** Degrees and meters above the ellipsoid to Earth-centered meters (EPSG:4978). */
function ecef(lon, lat, h) {
  const a = (lat * Math.PI) / 180, o = (lon * Math.PI) / 180, n = A / Math.sqrt(1 - E2 * Math.sin(a) ** 2);
  return [(n + h) * Math.cos(a) * Math.cos(o), (n + h) * Math.cos(a) * Math.sin(o), (n * (1 - E2) + h) * Math.sin(a)];
}
/** East, north and up at a spot, as Earth-centered directions. */
function axes(lon, lat) {
  const a = (lat * Math.PI) / 180, o = (lon * Math.PI) / 180;
  return [[-Math.sin(o), Math.cos(o), 0], [-Math.sin(a) * Math.cos(o), -Math.sin(a) * Math.sin(o), Math.cos(a)], [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)]];
}

/** The smallest glTF 2.0 file: one mesh, one plain material, colors per corner. Positions are y-up, as glTF wants. */
function glb({ position, normal, color, index }, copyright) {
  const parts = [], views = [], accessors = [];
  let length = 0;
  const add = (array, type, component, target, minmax) => {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - (bytes.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, target });
    parts.push(bytes, Buffer.alloc(pad));
    length += bytes.length + pad;
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], acc = { bufferView: views.length - 1, componentType: component, count: array.length / size, type };
    if (minmax) {
      acc.min = [Infinity, Infinity, Infinity]; acc.max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < array.length; i++) { acc.min[i % 3] = Math.min(acc.min[i % 3], array[i]); acc.max[i % 3] = Math.max(acc.max[i % 3], array[i]); }
    }
    accessors.push(acc);
    return accessors.length - 1;
  };
  const attributes = { POSITION: add(position, "VEC3", 5126, 34962, true), NORMAL: add(normal, "VEC3", 5126, 34962) };
  if (color) attributes.COLOR_0 = add(color, "VEC3", 5126, 34962);
  const indices = add(index, "SCALAR", 5125, 34963);
  const doc = {
    asset: { version: "2.0", generator: "OpenCities open-export trial", copyright },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes, indices, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.9 } }],
    buffers: [{ byteLength: length }], bufferViews: views, accessors,
  };
  const text = Buffer.from(JSON.stringify(doc)), textPad = Buffer.alloc((4 - (text.length % 4)) % 4, 0x20), bin = Buffer.concat(parts);
  const head = Buffer.alloc(12), a = Buffer.alloc(8), b = Buffer.alloc(8);
  a.writeUInt32LE(text.length + textPad.length, 0); a.writeUInt32LE(0x4e4f534a, 4);
  b.writeUInt32LE(bin.length, 0); b.writeUInt32LE(0x004e4942, 4);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + text.length + textPad.length + 8 + bin.length, 8);
  return Buffer.concat([head, a, text, textPad, b, bin]);
}

/** Places a mesh in our scene's meters (x east, y up from the map's zero, z south) on the Earth. Returns the glTF arrays,
 *  the tile's own center to move them back to, and its region in radians and ellipsoid meters. */
function onEarth(mesh, place, lift) {
  const [lat0, lon0] = place.center, wide = M * Math.cos((lat0 * Math.PI) / 180);
  const at = (x, y, z) => [lon0 + x / wide, lat0 - z / M, y + lift];
  const pos = mesh.position, count = pos.length / 3, spots = new Float64Array(pos.length);
  let middle = [0, 0, 0];
  const region = [Infinity, Infinity, -Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
    const [lon, lat, h] = at(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), p = ecef(lon, lat, h);
    spots.set(p, i * 3);
    middle = middle.map((v, k) => v + p[k] / count);
    const o = (lon * Math.PI) / 180, a = (lat * Math.PI) / 180;
    region[0] = Math.min(region[0], o); region[1] = Math.min(region[1], a); region[2] = Math.max(region[2], o); region[3] = Math.max(region[3], a);
    region[4] = Math.min(region[4], h); region[5] = Math.max(region[5], h);
  }
  middle = middle.map((v) => Math.round(v));
  // glTF is y-up and 3D Tiles is z-up, so Earth's z goes to glTF's y and Earth's y to glTF's -z.
  const position = new Float32Array(pos.length), normal = new Float32Array(pos.length);
  for (let i = 0; i < count; i++) {
    const x = spots[i * 3] - middle[0], y = spots[i * 3 + 1] - middle[1], z = spots[i * 3 + 2] - middle[2];
    position.set([x, z, -y], i * 3);
  }
  // Directions turn with the place's east, north and up. Ours are x east, y up, z south.
  const [east, north, up] = axes(lon0, lat0), n = mesh.normal;
  for (let i = 0; i < count; i++) {
    const e = n[i * 3], u = n[i * 3 + 1], s = n[i * 3 + 2], d = [0, 1, 2].map((k) => east[k] * e + up[k] * u - north[k] * s), l = Math.hypot(...d) || 1;
    normal.set([d[0] / l, d[2] / l, -d[1] / l], i * 3);
  }
  return { gltf: { position, normal, color: mesh.color, index: mesh.index }, middle, region };
}

/** Plain arrays from a three.js geometry, with one color per corner. */
function arrays(geometry, color) {
  const g = geometry.index ? geometry : null, pos = geometry.attributes.position, nor = geometry.attributes.normal;
  const position = new Float64Array(pos.count * 3), normal = new Float32Array(pos.count * 3), colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    position.set([pos.getX(i), pos.getY(i), pos.getZ(i)], i * 3);
    normal.set([nor.getX(i), nor.getY(i), nor.getZ(i)], i * 3);
    colors.set(color(i), i * 3);
  }
  const index = g ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: pos.count }, (_, i) => i);
  return { position, normal, color: colors, index };
}
const join2 = (a, b) => {
  if (!a) return b;
  const shift = a.position.length / 3, cat = (x, y, T) => { const out = new T(x.length + y.length); out.set(x); out.set(y, x.length); return out; };
  return { position: cat(a.position, b.position, Float64Array), normal: cat(a.normal, b.normal, Float32Array), color: cat(a.color, b.color, Float32Array), index: cat(a.index, b.index.map((v) => v + shift), Uint32Array) };
};
const hex = (c) => { const v = parseInt((c || "#c9c4bb").slice(1), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };

/** The ground as one mesh, from the map's own heights. */
function groundMesh(hills, ground) {
  const { half, across } = hills, cell = (2 * half) / (across - 1), position = [], normal = [], color = [], index = [];
  for (let j = 0; j < across; j++) for (let i = 0; i < across; i++) {
    const x = -half + i * cell, z = -half + j * cell, y = ground(x, z), dx = ground(x + 1, z) - ground(x - 1, z), dz = ground(x, z + 1) - ground(x, z - 1), l = Math.hypot(dx, 2, dz);
    position.push(x, y, z); normal.push(-dx / l, 2 / l, -dz / l); color.push(0.55, 0.6, 0.45);
    if (i < across - 1 && j < across - 1) { const a = j * across + i; index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1); }
  }
  return { position: Float64Array.from(position), normal: Float32Array.from(normal), color: Float32Array.from(color), index: Uint32Array.from(index) };
}

/** Latitude and longitude to UTM meters, WGS 84 (Krüger series, under a millimeter in its zone). */
function utm(lon, lat, zone) {
  const k0 = 0.9996, n = F / (2 - F), a = A / (1 + n) * (1 + n * n / 4 + n ** 4 / 64), o0 = ((zone * 6 - 183) * Math.PI) / 180, phi = (lat * Math.PI) / 180, lam = (lon * Math.PI) / 180 - o0;
  const al = [n / 2 - (2 / 3) * n * n + (5 / 16) * n ** 3, (13 / 48) * n * n - (3 / 5) * n ** 3, (61 / 240) * n ** 3], e = Math.sqrt(E2);
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - e * Math.atanh(e * Math.sin(phi))), xi = Math.atan(t / Math.cos(lam)), eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let E = eta, N = xi;
  al.forEach((v, j) => { E += v * Math.cos(2 * (j + 1) * xi) * Math.sinh(2 * (j + 1) * eta); N += v * Math.sin(2 * (j + 1) * xi) * Math.cosh(2 * (j + 1) * eta); });
  return [500000 + k0 * a * E, (lat < 0 ? 1e7 : 0) + k0 * a * N];
}

/** One CityJSON 2.0 file: each building a Building, each section a BuildingPart, as LoD 1 blocks with flat tops. */
function cityJSON(id, place, scene, ground, zero, credit) {
  const [lat0, lon0] = place.center, wide = M * Math.cos((lat0 * Math.PI) / 180), zone = Math.floor((lon0 + 180) / 6) + 1;
  const vertices = [], objects = {}, scale = 0.01;
  const ring2 = (flat) => { const r = []; for (let i = 0; i < flat.length; i += 2) r.push([flat[i] / 2, flat[i + 1] / 2]); const area = r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y; }, 0); return area < 0 ? r.reverse() : r; };
  const block = (ring, low, high) => {
    const first = vertices.length / 2;
    for (const [x, y] of ring) { const [e, n] = utm(lon0 + x / wide, lat0 + y / M, zone); vertices.push([e, n, low + zero], [e, n, high + zero]); }
    const b = (i) => first + i * 2, t = (i) => first + i * 2 + 1, k = ring.length;
    const surfaces = [[[...ring.keys()].reverse().map(b)], [[...ring.keys()].map(t)], ...ring.map((_, i) => [[b(i), b((i + 1) % k), t((i + 1) % k), t(i)]])];
    return { type: "Solid", lod: "1", boundaries: [surfaces], semantics: { surfaces: [{ type: "GroundSurface" }, { type: "RoofSurface" }, { type: "WallSurface" }], values: [[0, 1, ...ring.map(() => 2)]] } };
  };
  const foot = (ring) => Math.min(...ring.map(([x, y]) => ground(x, -y)));
  for (const [osm, height, ...flat] of scene.buildings) {
    const ring = ring2(flat), low = foot(ring);
    objects[String(osm)] = { type: "Building", attributes: { measuredHeight: height / 2, source: "OpenStreetMap" }, geometry: [block(ring, low, low + height / 2)] };
  }
  const groups = new Map();
  for (const p of scene.parts ?? []) groups.set(p[9] || `part-${p[8]}`, [...(groups.get(p[9] || `part-${p[8]}`) ?? []), p]);
  for (const [osm, parts] of groups) {
    const rings = parts.map((p) => ring2(p.slice(10))), low = Math.min(...rings.map(foot)), kids = [];
    parts.forEach((p, i) => { const kid = `${osm}-${i + 1}`; kids.push(kid); objects[kid] = { type: "BuildingPart", parents: [String(osm)], attributes: { roofShape: ["flat", "point", "dome", "gable", "slope", "mansard", "arcade"][p[2]] ?? "flat" }, geometry: [block(rings[i], low + p[1] / 2, low + p[0] / 2)] }; });
    objects[String(osm)] = { type: "Building", attributes: { measuredHeight: Math.max(...parts.map((p) => p[0])) / 2, source: "OpenStreetMap" }, children: kids };
  }
  const min = [0, 1, 2].map((k) => Math.min(...vertices.map((v) => v[k]))), max = [0, 1, 2].map((k) => Math.max(...vertices.map((v) => v[k])));
  return {
    type: "CityJSON", version: "2.0",
    transform: { scale: [scale, scale, scale], translate: min.map((v) => Math.floor(v)) },
    metadata: { title: `${place.name}, ${place.region ?? place.country}, from OpenCities. ${credit}`, identifier: id, referenceDate: place.built, geographicalExtent: [...min, ...max], referenceSystem: `https://www.opengis.net/def/crs/EPSG/0/${(lat0 < 0 ? 32700 : 32600) + zone}` },
    CityObjects: objects,
    vertices: vertices.map((v, i) => v.map((c, k) => Math.round((c - Math.floor(min[k])) / scale))),
  };
}

export function exportPlace(id, from, to, geoid) {
  const folder = join(from, id), place = json(join(folder, "place.json"));
  let scene = json(join(folder, "scene.json"));
  const edits = existsSync(join(folder, "buildings")) ? Object.fromEntries(readdirSync(join(folder, "buildings")).filter((f) => f.endsWith(".json")).map((f) => [f.slice(0, -5), json(join(folder, "buildings", f))])) : {};
  scene = applyEdits(scene, { buildings: edits, businesses: [] }, place.center);
  const ground = groundOf(scene.hills), zero = zeroOf(scene.hills, place), lift = zero + geoid;
  const credit = place.sources.map((s) => `${s.name} (${s.license})`).join("; ") + ". OpenStreetMap data is under the Open Database License: https://www.openstreetmap.org/copyright";
  mkdirSync(to, { recursive: true });
  mkdirSync(join(to, "3dtiles"), { recursive: true });

  // Buildings and building parts go in the tile of the shared map that holds their middle.
  const [lat0, lon0] = place.center, wide = M * Math.cos((lat0 * Math.PI) / 180), tiles = new Map();
  const tileFor = (flat) => { let x = 0, y = 0; for (let i = 0; i < flat.length; i += 2) { x += flat[i]; y += flat[i + 1]; } const n = flat.length / 2; return tileOf([lat0 + y / n / 2 / M, lon0 + x / n / 2 / wide], FULL).join("_"); };
  for (const b of scene.buildings) { const k = tileFor(b.slice(2)); (tiles.get(k) ?? tiles.set(k, { buildings: [], parts: [] }).get(k)).buildings.push(b); }
  const byGroup = new Map();
  for (const p of scene.parts ?? []) byGroup.set(p[8], [...(byGroup.get(p[8]) ?? []), p]);
  for (const g of byGroup.values()) { const k = tileFor(g[0].slice(10)); (tiles.get(k) ?? tiles.set(k, { buildings: [], parts: [] }).get(k)).parts.push(...g); }

  const children = [], union = [Infinity, Infinity, -Infinity, -Infinity, Infinity, -Infinity];
  const grow = (r) => r.forEach((v, i) => (union[i] = i === 0 || i === 1 || i === 4 ? Math.min(union[i], v) : Math.max(union[i], v)));
  for (const [key, own] of [...tiles].sort()) {
    let mesh = null;
    if (own.buildings.length) mesh = join2(mesh, arrays(buildingGeometry({ buildings: own.buildings, stadiums: [] }, ground, () => 0), () => [0.79, 0.77, 0.73]));
    if (own.parts.length) { const g = partGeometry(own.parts, () => 0, ground), paint = g.attributes.aPaint; mesh = join2(mesh, arrays(g, (i) => { const c = paint ? [paint.getX(i), paint.getY(i), paint.getZ(i)] : []; return c.length && c.every((v) => v >= 0 && v <= 1) ? c : [0.79, 0.77, 0.73]; })); }
    const { gltf, middle, region } = onEarth(mesh, place, lift);
    writeFileSync(join(to, "3dtiles", `${FULL}_${key}.glb`), glb(gltf, credit));
    grow(region);
    children.push({ boundingVolume: { region }, geometricError: 0, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...middle, 1], content: { uri: `${FULL}_${key}.glb` } });
  }
  const g = onEarth(groundMesh(scene.hills, ground), place, lift);
  writeFileSync(join(to, "3dtiles", "ground.glb"), glb(g.gltf, credit));
  grow(g.region);
  const tileset = {
    asset: { version: "1.1", tilesetVersion: place.built ?? "" },
    schema: { id: "opencities", classes: { place: { properties: { name: { type: "STRING" }, attribution: { type: "STRING", array: true, semantic: "ATTRIBUTION_STRINGS" }, license: { type: "STRING" } } } } },
    metadata: { class: "place", properties: { name: `${place.name}, ${place.region ?? place.country}`, attribution: [...place.sources.map((s) => `${s.name} (${s.license}) ${s.url}`), "OpenCities, opencities.dev"], license: "Map data ODbL 1.0, from OpenStreetMap contributors" } },
    geometricError: 500,
    root: { boundingVolume: { region: union }, geometricError: 100, refine: "ADD", transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...g.middle, 1], content: { uri: "ground.glb" }, children: children.map((c) => ({ ...c, transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...c.transform.slice(12, 15).map((v, i) => v - g.middle[i]), 1] })) },
  };
  writeFileSync(join(to, "3dtiles", "tileset.json"), JSON.stringify(tileset, null, 1));
  writeFileSync(join(to, `${id.replace("/", "-")}.city.json`), JSON.stringify(cityJSON(id, place, scene, ground, zero, credit)));
  return { tiles: children.length, buildings: scene.buildings.length, parts: (scene.parts ?? []).length };
}

if (process.argv[1]?.endsWith("open-export.mjs")) {
  const [id, to, ...rest] = process.argv.slice(2), at = rest.indexOf("--geoid"), geoid = at >= 0 ? Number(rest[at + 1]) : 0;
  if (!id || !to) throw new Error("Name the place and a folder, as in: node site/scripts/open-export.mjs us/hanover /tmp/out --geoid -27.9");
  if (at < 0) console.warn("No --geoid given, so heights count from the sea and will sit off the Earth by tens of meters in other maps.");
  console.log(exportPlace(id, new URL("../../places", import.meta.url).pathname, to, geoid));
}
