import * as THREE from "three";
import { carriesMedian, coverCrests, fullCrest } from "./road-crest.ts";
import { pairs } from "../facades.ts";
import type { Ground } from "../hills.ts";
import { inPit, nearPit, type Pit } from "../pit.ts";
import type { Solid } from "../pick.ts";
import type { RoadFacts, Sides } from "../road-facts.ts";
import { type Piece, roadsOf } from "./roads.ts";
import { nearRoad, sidewalkEnds, sidewalkWidth } from "./sidewalk-width.ts";
import { lieOf, mirrorOf } from "./puddles.ts";
import { streetFragment, streetVertex } from "../shaders.ts";
import { paveRefuge, type Refuge } from "./refuges.ts";
import { markedEnds, type Bands, type Zebra } from "./zebras.ts";

type Road = [width: number, ...line: number[]];
/** With `setts`, stones lie in rows across each street instead of facing north. That many of the first walking streets and squares are small setts, and the rest are slabs. */
export type Paths = { walk: Road[]; plazas: number[][]; cycles: Road[]; blue: Road[]; setts?: [walk: number, plazas: number] };
export type Skin = { defines: Record<string, number>; uniforms: Record<string, THREE.IUniform> };
/** How far streets are drawn in detail, how far someone walks before they are drawn again, and how long each piece is. */
const REACH = 280, AGAIN = 70, STEP = 3;

type Sidewalk = Sides & { quay?: boolean };
// The older, coarse grid blends both levels into one slope. Clipping the
// pavement there would expose a strip of bare ground across the road.
export function mappedSidewalk(quays: ReadonlySet<string> | undefined, road?: Pick<RoadFacts, "name" | "sidewalk">): Sidewalk | undefined {
  return road?.name && quays?.has(road.name) ? { ...road.sidewalk, quay: true } : road?.sidewalk;
}

const key = (x: number, y: number) => `${x},${y}`;
/** Where three or more arms meet is a crossing. A street that only changes its name isn't. */
export function armsOf(roads: Road[]) {
  const arms = new Map<string, { n: number; half: number }>();
  for (const l of roads) for (let i = 1; i < l.length; i += 2) { const w=l[0]
    const k = key(l[i], l[i + 1]), a = arms.get(k) ?? { n: 0, half: 0 };
    a.n += i === 1 || i === l.length - 2 ? 1 : 2; a.half = Math.max(a.half, w / 2);
    arms.set(k, a);
  }
  return arms;
}

/** A street in a park has no sidewalk. Both the ring and the point are in meters east and north. */
export function parkTest(green: number[][]) {
  const parks = green.map((g) => { const ring = pairs(g); return { ring, box: new THREE.Box2().setFromPoints(ring) }; });
  const cells = new Map<string, number[]>(), wide: number[] = [], empty: number[] = [];
  const cell = (v: number) => Math.floor(v / 256);
  parks.forEach(({ box }, i) => {
    if (box.isEmpty()) return;
    const west = cell(box.min.x), south = cell(box.min.y);
    // Include a maximum on a grid line. A point on that line looks in the higher cell.
    const cols = cell(box.max.x) - west + 1, rows = cell(box.max.y) - south + 1;
    // Keep a large forest just once. Small maps can use the same short list.
    if (parks.length <= 32 || cols * rows > 32) { wide.push(i); return; }
    for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
      const k = key(west + x, south + y), list = cells.get(k);
      if (list) list.push(i); else cells.set(k, [i]);
    }
  });
  return (p: THREE.Vector2) => {
    const local = cells.get(key(cell(p.x), cell(p.y))) ?? empty;
    // Merge in map order, without allocating a list at every street and corner.
    let a = 0, b = 0;
    while (a < local.length || b < wide.length) {
      const index = a < local.length && (b === wide.length || local[a] < wide[b]) ? local[a++] : wide[b++];
      const { ring, box } = parks[index];
      if (!box.containsPoint(p)) continue;
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const u = ring[i], v = ring[j];
        if (u.y > p.y !== v.y > p.y && p.x < ((v.x - u.x) * (p.y - u.y)) / (v.y - u.y) + u.x) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  };
}

/** Real streets around a person: asphalt, sidewalks, lines and crossings. The map alone has only a picture of the ground. The widths come from the map, and the markings are typical. */
export function streetsOf(scene: THREE.Scene, roads: Road[], green: number[][], ground: Ground, skin: Skin, country = false, pits: Pit[] = [], arms = armsOf(roads)) {
  const cut = inPit(pits), mirror = mirrorOf();
  const inPark = parkTest(green);
  const mesh = (order: number, walk: number) => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ defines: { ...skin.defines }, vertexShader: streetVertex, fragmentShader: streetFragment, uniforms: { ...skin.uniforms, ...mirror.uniforms, uWalk: { value: walk } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: walk===1?0:-2, polygonOffsetUnits: -8 }));
    m.renderOrder = order; m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const sides = mesh(5.1, 1), asphalt = mesh(5.2, 0);
  const layers = [sides, asphalt];
  // Reuse only the local triangle indices of outlines still in sight. The
  // next street mesh needs its own heights, normals and vertex offsets.
  const patchIndices = new Map<number[], Uint8Array>();
  let paths: Paths | undefined, patches: number[][] | undefined, aprons: number[][] | undefined, raised = 0;
  let sidewalks: Map<Road, Sidewalk> | undefined;
  let medians: Refuge[] | undefined, refuges: Refuge[] | undefined, islands: typeof sides | undefined;
  let zebras: ReturnType<typeof markedEnds> | undefined;
  let cx = Infinity, cz = Infinity, mirrored: Solid[] | undefined;

  // Index the actual sidewalk triangles, including the lowered crossings and rounded corners.
  // Store just their index offsets. Heights come from the same packed vertices we draw.
  const cells = new Map<number, number[]>(), cell = (v: number) => Math.floor(v / 8);
  const ramps = new Map<number, number[]>(), islandsAt = new Map<number, number[]>();
  const indexSides = (surface: typeof sides, into: typeof cells, count?: number) => {
    into.clear();
    const g = surface.geometry, ids = g.index!.array, pos = g.getAttribute("position");
    const x = (i: number) => cell(surface.position.x + pos.getX(ids[i]) * surface.scale.x);
    const z = (i: number) => cell(surface.position.z + pos.getZ(ids[i]) * surface.scale.z);
    for (let i = 0; i < (count ?? ids.length); i += 3) {
      const a = x(i), b = x(i+1), c = x(i+2), u = z(i), v = z(i+1), w = z(i+2);
      for (let j = Math.min(a,b,c); j <= Math.max(a,b,c); j++) for (let k = Math.min(u,v,w); k <= Math.max(u,v,w); k++) {
        const key = j * 65536 + k, list = into.get(key);
        if (list) list.push(i); else into.set(key, [i]);
      }
    }
  };
  const build = () => {
    // Refuge stones cover paint on both overlapping carriageways. Share the
    // sidewalk shader and add a single draw only near a mapped island.
    const nearbyIslands = refuges?.filter(([x, z]) => Math.hypot(x - cx, z - cz) <= REACH + 38);
    if (nearbyIslands?.length && !islands) {
      islands = new THREE.Mesh(new THREE.BufferGeometry(), sides.material);
      islands.frustumCulled = false;
      islands.renderOrder = 5.35;
      scene.add(islands);
    }
    if (islands) islands.visible = !!nearbyIslands?.length;
    const visible = islands?.visible ? [...layers, islands] : layers;
    const sets = visible.map(() => ({ position: [] as number[], road: [] as number[], lie: [] as number[], way: [] as number[], index: [] as number[] }));
    const bevel=0;
    // A T can end on a long edge without a shared node. Work only in the walking neighborhood.
    type V=THREE.Vector2
    type Edge={id:Road,o:V,d:V,len:number,at:number,h:number,wide:number}
    type Hole={side:number,lo:number,hi:number}
    const gaps=new Map<Road,Hole[]>(),edges:Edge[]=[],ends:{edge:Edge,sign:number}[]=[]
    const vec=(x:number,y:number)=>new THREE.Vector2(x,y)
    const offset=(p:V,n:V,d:number)=>p.clone().addScaledVector(n,d)
    const normal=(d:V)=>vec(-d.y,d.x)
    const center=vec(cx,-cz)
    // A single broad pass keeps each original road object for junction keys.
    const close = (line: Road) => nearRoad(line, cx, cz, REACH);
    const local=roads.filter(close)
    // On the quays, long stretches of the two carriageways run side by side
    // at different heights. Stop the paving at the next roadway on each side.
    // This index is just for the streets being drawn, in their original order.
    const nearby = sidewalks && roadsOf(local);
    const widest = nearby && local.reduce((max, r) => Math.max(max, r[0] / 2), 0);
    let around: V | undefined, candidates: Set<Piece>;
    const read = (road: number) => sidewalks?.get(local[road]);
    function fit(road: number, p: V, side: V, widths: number[]) {
      if (!nearby || !widest) return;
      // Reuse a search for several sections, allowing for bends up to twice
      // the ordinary width and for the half-width of the next roadway.
      if (!around || around.distanceToSquared(p) > 16 * 16) {
        around = p;
        candidates = nearby.near(p.x, -p.y, 16 + 2 * (widest + 2 * sidewalkWidth(2 * widest)) + widest);
      }
      const width = local[road][0], curb = width / 2;
      const { left, right } = sidewalkEnds(road, width, p.x, -p.y, side.x, -side.y, candidates, read);
      widths[0] = -right;
      widths[1] = -(right + curb) / 2;
      widths[6] = (left + curb) / 2;
      widths[7] = left;
    }
    for(const id of local){
      let at=0
      for(let j=1;j+3<id.length;j+=2){
        const x=id[j]/2,y=id[j+1]/2,X=id[j+2]/2,Y=id[j+3]/2,len=Math.hypot(X-x,Y-y)
        if(len>0&&Math.min(x,X)<cx+112&&Math.max(x,X)>cx-112&&Math.min(y,Y)<112-cz&&Math.max(y,Y)>-112-cz){
          const edge={id,o:vec(x,y),d:vec((X-x)/len,(Y-y)/len),len,at,h:id[0]/2,wide:sidewalkWidth(id[0])}
          edges.push(edge)
          if(j===1&&edge.o.distanceTo(center)<105)ends.push({edge,sign:1})
          if(j+4===id.length&&Math.hypot(X-cx,Y+cz)<105)ends.push({edge,sign:-1})
        }
        at+=len
      }
    }
    function addGap(e:Edge,side:number,lo:number,hi:number){
      const list=gaps.get(e.id)??[]
      list.push({side,lo:e.at+lo,hi:e.at+hi})
      gaps.set(e.id,list)
    }
    const bands: { start: number; count: number; pattern: Bands }[] = [];
    const pavement=sets[0]
    // Corners bend away from straight lamp rows. Keep terrain reflections only.
    function cornerVertex(layer: (typeof sets)[number], x: number, z: number, lift: number, along: number, across: number, half: number) {
      layer.position.push(x, ground(x,z) + .03 + lift, z);
      layer.road.push(along, across, half, -1);
      layer.lie.push(...lieOf(ground, x, z));
      layer.way.push(0, 0, 0);
    }
    // Where the roadway of f lies across one sidewalk of e. It is cut to that sidewalk's strip, so any angle works.
    function across(e:Edge,side:number,f:Edge){
      const u=(p:V)=>(p.x-e.o.x)*e.d.x+(p.y-e.o.y)*e.d.y,v=(p:V)=>side*((p.y-e.o.y)*e.d.x-(p.x-e.o.x)*e.d.y)
      const end=offset(f.o,f.d,f.len),out=normal(f.d)
      let shape=[offset(f.o,out,f.h),offset(end,out,f.h),offset(end,out,-f.h),offset(f.o,out,-f.h)].map(p=>[u(p),v(p)])
      for(const [axis,limit,sign] of [[1,e.h,1],[1,e.h+e.wide,-1],[0,0,1],[0,e.len,-1]]){
        shape=shape.flatMap((p,i)=>{
          const q=shape[(i+1)%shape.length],a=(p[axis]-limit)*sign,b=(q[axis]-limit)*sign
          const cut=a*b<0?[p.map((n,k)=>n+(q[k]-n)*a/(a-b))]:[]
          return a>=0?[p,...cut]:cut
        })
      }
      if(!shape.length)return null
      const along=shape.map(p=>p[0]),lo=Math.min(...along),hi=Math.max(...along)
      return hi-lo>.05?{e,side,lo,hi}:null
    }
    type Entry={a:Edge,b:Edge,sign:number,s:number,off:number,cuts:NonNullable<ReturnType<typeof across>>[]}
    const entries:Entry[]=[]
    function join({a,b,sign,s,off,cuts}:Entry){
      const t=sign===1?0:b.len,dir=b.d.clone().multiplyScalar(sign),side=Math.sign(a.d.cross(dir))
      // The rounded pair needs both corners. Otherwise keep a plain opening
      // on each mapped side, including where the side street has no sidewalk.
      const main = sidewalks?.get(a.id), branch = sidewalks?.get(b.id);
      if (main?.[side > 0 ? "left" : "right"] === false || branch?.left === false || branch?.right === false) return false;
      const n=normal(a.d).multiplyScalar(side),origin=offset(a.o,a.d,s)
      const reach=b.h+Math.max(a.wide,b.wide)+3,depth=a.h+Math.max(a.wide,b.wide)+3
      if(off>.45||s<reach+.1||s>a.len-reach-.1||b.len<depth+.1||Math.abs(a.d.dot(dir))>.13)return false
      if(gaps.get(a.id)?.some(h=>h.side===side&&a.at+s+reach>h.lo&&a.at+s-reach<h.hi))return false
      if(gaps.get(b.id)?.some(h=>Math.abs(h.lo-b.at-t)<depth||Math.abs(h.hi-b.at-t)<depth))return false
      // A rounded corner would lie on another road that enters here, along either of its two legs. It takes both sides of b.
      const legs=[{id:a.id,side,lo:a.at+s-reach,hi:a.at+s+reach},...[-1,1].map(side=>({id:b.id,side,lo:b.at+Math.min(t,t+sign*depth),hi:b.at+Math.max(t,t+sign*depth)}))]
      if(entries.some(o=>o.cuts!==cuts&&o.cuts.some(c=>legs.some(l=>l.id===c.e.id&&l.side===c.side&&l.hi>c.e.at+c.lo&&l.lo<c.e.at+c.hi))))return false
      if((pits.length&&cut(origin.x,-origin.y))||inPark(origin))return false
      addGap(a,side,s-reach,s+reach)
      for(const turn of [-1,1]){
        const m=normal(b.d).multiplyScalar(-turn*side*sign)
        addGap(b,-turn*side*sign,Math.min(t,t+sign*depth),Math.max(t,t+sign*depth))
        const start=offset(origin,a.d,turn*reach),end=offset(b.o,b.d,t+sign*depth)
        const R=1.55
        const c=offset(offset(origin,n,a.h+R),a.d,(b.h+R-origin.clone().sub(b.o).dot(m)-(a.h+R)*n.dot(m))/a.d.dot(m))
        let prev=-1
        function section(p:V,out:V,width:number,along:number){
          const i=pavement.position.length/3
          for(const u of [0,bevel,.36,width]){
            const x=p.x+out.x*u,z=-p.y-out.y*u
            cornerVertex(pavement, x, z, pavement.position.length/3 === i ? 0 : .16, along, u, 0);
          }
          if(prev>=0)for(let k=0;k<3;k++)pavement.index.push(prev+k,prev+k+1,i+k,i+k,prev+k+1,i+k+1)
          prev=i
        }
        const p=offset(start,n,a.h),q=offset(end,m,b.h)
        const outer=pavement.position.length/3+3
        section(p,n,a.wide,0)
        const pre=p.distanceTo(offset(c,n,-R)),arc=R*Math.acos(n.dot(m))
        const road=sets[1],base=road.position.length/3
        const toe=offset(c,n.clone().add(m),-R/(1+n.dot(m)))
        cornerVertex(road, toe.x, -toe.y, 0, 0, a.h-.6, a.h);
        for(let i=0;i<=8;i++){
          const out=n.clone().lerp(m,i/8).normalize()
          const edge=offset(c,out,-R)
          cornerVertex(road, edge.x, -edge.y, 0, pre+arc*i/8, a.h, a.h);
          if(i)road.index.push(base,base+i,base+i+1)
          section(edge,out,R,pre+arc*i/8)
        }
        section(q,m,b.wide,pre+arc+q.distanceTo(offset(c,m,-R)))
        const corner=offset(offset(origin,n,a.h+a.wide),a.d,(b.h+b.wide-origin.clone().sub(b.o).dot(m)-(a.h+a.wide)*n.dot(m))/a.d.dot(m))
        const j=pavement.position.length/3
        cornerVertex(pavement, corner.x, -corner.y, .16, pre, a.wide, 0);
        pavement.index.push(outer,outer+4,j,j,outer+4,j-1)
      }
      return true
    }
    // Only the sloping aprons carry people above grade. Keep their triangles
    // first so their visible surface is also their collision surface.
    const fillAsphalt = sets[1];
    const pave = (x: number, z: number, lift: number) => {
      fillAsphalt.position.push(x, ground(x, z) + lift, z);
      fillAsphalt.road.push(0, 0, 2, 99);
      fillAsphalt.lie.push(...lieOf(ground, x, z));
      fillAsphalt.way.push(0, 0, 0);
    };
    if (aprons) for (const t of aprons) {
      if (Math.abs(t[0] - cx) > REACH + 6 || Math.abs(t[1] - cz) > REACH + 6) continue;
      const i = fillAsphalt.position.length / 3;
      for (let j = 0; j < 9; j += 3) pave(t[j], t[j + 1], t[j + 2]);
      fillAsphalt.index.push(i, i + 1, i + 2);
    }
    raised = fillAsphalt.index.length;
    if(!country&&ends.length){
      const parts=new Map<Road,Edge[]>()
      for(const e of edges){const list=parts.get(e.id);if(list)list.push(e);else parts.set(e.id,[e])}
      for(const {edge:b,sign} of ends){
        const tip=offset(b.o,b.d,sign===1?0:b.len)
        for(const [id,own] of parts){
          if(id===b.id)continue
          // The road enters when its tip lies on this roadway. Around a shared node the curb is already lowered.
          let a:Edge|undefined,s=0,off=own[0].h
          for(const e of own){
            const x=tip.x-e.o.x,y=tip.y-e.o.y,along=x*e.d.x+y*e.d.y,away=Math.abs(x*e.d.y-y*e.d.x)
            if(away<=off&&along>=-.45&&along<=e.len+.45){a=e;s=along;off=away}
          }
          if(!a||own.some(e=>Math.min(tip.distanceTo(e.o),tip.distanceTo(offset(e.o,e.d,e.len)))<.01))continue
          const cuts=own.flatMap(e=>parts.get(b.id)!.flatMap(f=>[-1,1].flatMap(side=>[across(e,side,f),across(f,side,e)].filter(c=>c!==null))))
          entries.push({a,b,sign,s,off,cuts})
        }
      }
      // Corners go first, because they need a sidewalk without other openings.
      const plain=entries.filter(entry=>!join(entry))
      for(const {cuts} of plain)for(const {e,side,lo,hi} of cuts)addGap(e,side,lo,hi)
    }
    const draw = (lines: Road[], layer: number, stone?: number) => {
      for (const [road, id] of lines.entries()) { if(layer!==1&&!close(id))continue; const [w,...flat]=id; const holes=layer===1?gaps.get(id):undefined;
        // Reject distant paths before allocating vectors for their bends.
        let near = false;
        for (let i = 0; i + 3 < flat.length; i += 2) {
          const x = flat[i] / 2 - cx, z = -flat[i + 1] / 2 - cz, dx = (flat[i + 2] - flat[i]) / 2, dz = (flat[i + 1] - flat[i + 3]) / 2;
          const t = Math.max(0, Math.min(1, -(x * dx + z * dz) / (dx * dx + dz * dz || 1)));
          if (Math.hypot(x + dx * t, z + dz * t) < REACH) { near = true; break; }
        }
        if (!near) continue;
        const line = pairs(flat), marked = layer === 1 && !country ? zebras?.get(id) : undefined;
        const meets: [number, number][] = [], points: { p: THREE.Vector2; side: THREE.Vector2; s: number; lie?: ReturnType<typeof lieOf> }[] = [];
        let s = 0;
        line.forEach((p, i) => {
          const a = layer === 1 && arms.get(key(flat[i * 2], flat[i * 2 + 1]));
          const measured = marked && (i === 0 ? marked.first : i === line.length - 1 ? marked.last : undefined);
          if (measured !== undefined) meets.push([s, measured]);
          else if (a && a.n > 2 && a.half >= 3 && !country) meets.push([s, a.half]);
          const next = line[i + 1], prev = line[i - 1], d = (next ?? p).clone().sub(prev ?? p), one = next ? next.clone().sub(p) : p.clone().sub(prev);
          // Corners are widened, so a bend keeps its width.
          const turn = Math.max(0.5, Math.abs(d.clone().normalize().dot(one.clone().normalize()))), side = new THREE.Vector2(-d.y, d.x).normalize().divideScalar(turn);
          points.push({ p, side, s });
          if (!next) return;
          const long = one.length(), n = Math.floor(long / STEP), square = new THREE.Vector2(-one.y, one.x).normalize();
          for (let k = 1; k <= n; k++) { const t = (k * STEP) / long; if (t < 0.98) points.push({ p: p.clone().lerp(next, t), side: square, s: s + k * STEP }); }
          s += long;
        });
        if(meets.length||holes){
          const marks=meets.flatMap(([j,h])=>[j-h-6,j-h-5,j-h-4,j+h+4,j+h+5,j+h+6]).concat(holes?.flatMap(h=>[h.lo,h.hi])??[]).sort((a,b)=>a-b)
          const rows: typeof points=[]
          let m=0
          for(const [i,a] of points.entries()){
            rows.push(a)
            const b=points[i+1]
            if(!b)break
            while(m<marks.length&&marks[m]<b.s){
              const hit=marks[m++]
              if(hit-rows[rows.length-1].s<.02||b.s-hit<.02)continue
              const f=(hit-a.s)/(b.s-a.s)
              rows.push({p:a.p.clone().lerp(b.p,f),side:a.side.clone().lerp(b.side,f),s:hit})
            }
          }
          points.length=0
          for(const a of rows)points.push(a)
        }
        const mapped = layer === 1 ? sidewalks?.get(id) : undefined;
        const divided = layer === 1 && medians?.length && !country && !mapped?.quay &&
          !marked?.firstBands && !marked?.lastBands && carriesMedian(medians, id, line);
        if (divided) {
          // A crest across a straight can bury even a regular step. Add one
          // shared section so the asphalt still meets the foot of the curb.
          const outer = w / 2 + sidewalkWidth(w);
          const nearCut = pits.length ? nearPit(pits, outer + STEP) : undefined;
          for (let i = points.length - 1; i > 0; i--) {
            const a = points[i - 1], b = points[i];
            // Only regular samples on the same straight share their normal.
            if (a.side !== b.side || Math.abs(b.s - a.s - STEP) > .001) continue;
            const p = a.p.clone().lerp(b.p, .5);
            if (Math.hypot(p.x - cx, -p.y - cz) <= REACH + 20 && !nearCut?.(p.x, -p.y) &&
                fullCrest(ground, a.p, b.p, a.side, w / 2, outer))
              points.splice(i, 0, { p, side: a.side, s: (a.s + b.s) / 2 });
          }
        }
        const strip = (into: (typeof sets)[number], half: number) => {
          const curb=into===sets[0], stepCount=Math.max(2,Math.ceil(half/3))*2
          const widths=curb?[-half,-(half+w/2)/2,-w/2-bevel,-w/2,w/2,w/2+bevel,(half+w/2)/2,half]:null
          const across=widths?7:stepCount;
          const long = layer === 1 && !country ? s : 0;
          // Surveyed narrow streets still have paint. Keep the true half-width for gutters and rain.
          const paintWidth = marked && w < 6 && !curb ? -w / 2 : w / 2;
          let before = -1,lastAt=0;
          let hadRight = false, hadLeft = false;
          for (const point of points) {
            const { p, side, s: at } = point;
            if (Math.hypot(p.x - cx, -p.y - cz) > REACH + 20) { before = -1; continue; }
            const free = meets.reduce((m, [j, h]) => Math.min(m, Math.abs(at - j) - h), 99), start = into.position.length / 3;
            const [east, south, sunken] = (point.lie ??= lieOf(ground, p.x, -p.y)), turn = Math.hypot(side.x, side.y) || 1;
            if (nearby && widths) fit(road, p, side, widths);
            // A strip that falls a storey would run down the retaining wall.
            const level = mapped?.quay && w >= 9 ? ground(p.x, -p.y) : undefined;
            if (widths && level !== undefined) {
              const drops = (d: number) => level - ground(p.x + side.x * d, -p.y - side.y * d) > 1.5;
              if (drops(widths[0])) widths[0] = widths[1] = -w / 2;
              if (drops(widths[7])) widths[7] = widths[6] = w / 2;
            }
            const right = !!widths && mapped?.right !== false && widths[0] < -w / 2;
            const left = !!widths && mapped?.left !== false && widths[7] > w / 2;
            // A survey on a narrow road only enables paint at its recorded ends.
            // Keep other junctions clear past the stop line (5.6 m), without moving their curbs.
            const paint = paintWidth < 0 && marked
              ? Math.min(Math.max(5.8, free), at - (marked.first ?? -Infinity), s - at - (marked.last ?? -Infinity))
              : free;
            if (marked && !curb) {
              // Cover the full approach, with the transition outside the painted strip.
              const pattern = marked.firstBands && Math.abs(at - marked.first! - 2.5) <= 6 ? marked.firstBands :
                marked.lastBands && Math.abs(s - at - marked.last! - 2.5) <= 6 ? marked.lastBands : undefined;
              if (pattern) bands.push({ start, count: across + 1, pattern });
            }
            const rise = 0.16 * Math.min(1, Math.max(0, (free - 4) / 2));
            for (let k = 0; k <= across; k++) {
              const u = widths ? widths[k] / half : (k / across) * 2 - 1;
              const x = p.x + side.x * half * u, z = -(p.y + side.y * half * u);
              const curbRise = (right && k <= 2) || (left && k >= 5) ? rise : 0;
              // The opposite mistake below: an outer vertex behind the wall
              // can pull a whole triangle of asphalt up across the lower lane.
              let y = ground(x, z);
              if (!curb && level !== undefined && (u < 0 ? mapped?.right : mapped?.left) === false) y = Math.min(y, level + 0.2);
              into.position.push(x, y + 0.03 + curbRise, z);
              into.lie.push(east, south, sunken);
              into.way.push(side.y / turn, side.x / turn, long);
              if(layer<=2)into.road.push(at,u*half,paintWidth,stone??paint)
              else into.road.push(at,u*half,w/2)
             }
            // A street isn't draped down the walls of a pit, whose own floor is drawn.
            const open = (...corners: number[]) => !pits.length || !corners.some((c) => cut(into.position[c * 3], into.position[c * 3 + 2]));
            const first = into.index.length;
            if (before >= 0) for (let k = 0; k < across; k++) {
              if (curb) {
                if (k === 3 || !(k < 3 ? right || hadRight : left || hadLeft)) continue;
                if (holes?.some(h => h.side === (k < 3 ? -1 : 1) && (at + lastAt) / 2 > h.lo && (at + lastAt) / 2 < h.hi)) continue;
              }
              if (open(before + k, before + k + 1, start + k, start + k + 1)) into.index.push(before + k, before + k + 1, start + k, start + k, before + k + 1, start + k + 1);
            }
            // Near a bend the last regular sample can be skipped. A long
            // chord on a divided street may then bury both lanes under a crest.
            if (divided && into === fillAsphalt && before >= 0 && at - lastAt > STEP + .01) {
              // A neighboring carriageway can already have displaced a footway.
              const hasCurb = (point: typeof points[number], side: number) => {
                if (!nearby) return true;
                const span: number[] = [];
                fit(road, point.p, point.side, span);
                return (side < 0 ? -span[0] : span[7]) > w / 2;
              };
              coverCrests(into, first, ground, (x, z, side) => {
                if (cut(x, z)) return false;
                // Keep edges shared with a footway exactly where they are.
                if (!side || (side < 0 ? mapped?.right : mapped?.left) === false) return true;
                if (!hasCurb(point, side) && !hasCurb(points[points.indexOf(point) - 1], side)) return true;
                return !!holes?.some(h => h.side === Math.sign(side) && (at + lastAt) / 2 > h.lo && (at + lastAt) / 2 < h.hi);
              });
            }
            hadRight = right;
            hadLeft = left;
            before = start;lastAt=at;
          }
        };
        strip(sets[layer], w / 2);
        if (layer === 1 && !country && (mapped?.left !== false || mapped.right !== false) && !inPark(line[line.length >> 1])) strip(sets[0], w / 2 + sidewalkWidth(w));
      }
    };
    // Unmarked paved areas share the asphalt material, without adding lane
    // lines, curbs, routes or intersections. Each patch spans at most 12 m.
    if (patches) for (const flat of patches) {
      if (Math.abs(flat[0] - cx) > REACH + 12 || Math.abs(flat[1] - cz) > REACH + 12) {
        if (flat.length > 6) patchIndices.delete(flat);
        continue;
      }
      const before = fillAsphalt.position.length / 3;
      for (let i = 0; i < flat.length; i += 2) pave(flat[i], flat[i + 1], 0.03);
      // Most patches are already triangles. Keep the winding and first index
      // used by triangulateShape, skipping any collapse on the centimeter grid.
      if (flat.length === 6) {
        const x = Math.round(flat[0] * 100), y = Math.round(-flat[1] * 100);
        const area = (Math.round(flat[2] * 100) - x) * (Math.round(-flat[5] * 100) - y)
          - (Math.round(flat[4] * 100) - x) * (Math.round(-flat[3] * 100) - y);
        if (area > 0) fillAsphalt.index.push(before + 1, before + 2, before);
        if (area < 0) fillAsphalt.index.push(before + 1, before, before + 2);
        continue;
      }
      let order = patchIndices.get(flat);
      if (!order) {
        // An asphalt outline has at most 64 points, so each local index fits in a byte.
        const ring = [];
        for (let i = 0; i < flat.length; i += 2) ring.push(new THREE.Vector2(Math.round(flat[i] * 100), Math.round(-flat[i + 1] * 100)));
        const faces = THREE.ShapeUtils.triangulateShape(ring, []);
        order = new Uint8Array(faces.length * 3);
        for (let i = 0; i < faces.length; i++) order.set(faces[i], i * 3);
        patchIndices.set(flat, order);
      }
      for (const index of order) fillAsphalt.index.push(before + index);
    }
    draw(local, 1);
    if (paths) {
      const rows = paths.setts;
      if (rows) { draw(paths.walk.slice(0, rows[0]), 2, 0); draw(paths.walk.slice(rows[0]), 2, 1); }
      else draw(paths.walk, 2);
      draw(paths.cycles, 3);
      draw(paths.blue, 4);
      // A mapped pedestrian area covers its interior, not just its perimeter.
      const fill = sets[2];
      for (const [n, flat] of paths.plazas.entries()) {
        const ring = pairs(flat);
        if (!ring.some((v) => Math.hypot(v.x - cx, v.y + cz) < REACH)) continue;
        const triangles = THREE.ShapeUtils.triangulateShape(ring, []), before = fill.position.length / 3;
        // Rows run along the longest side of a square. A cut to a lawn inside it runs both ways, so it isn't a side.
        let from = ring[0], side = new THREE.Vector2(1, 0), longest = 0;
        if (rows) ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length], long = a.distanceToSquared(b);
          if (long > longest && !ring.some((c, j) => c.equals(b) && ring[(j + 1) % ring.length].equals(a))) { longest = long; from = a; side = b.clone().sub(a).normalize(); }
        });
        for (const { x, y } of ring) {
          fill.position.push(x, ground(x, -y) + 0.03, -y);
          if (rows) fill.road.push((y - from.y) * side.x - (x - from.x) * side.y, (x - from.x) * side.x + (y - from.y) * side.y, 0, n < rows[1] ? 0 : 1);
          else fill.road.push(y,x,0,0);
          fill.lie.push(...lieOf(ground, x, -y));
          fill.way.push(0, 0, 0);
        }
        for (const [a, b, c] of triangles) fill.index.push(before + a, before + b, before + c);
      }
    }
    if (nearbyIslands?.length) {
      const top = sets[sets.length - 1];
      for (const row of nearbyIslands) paveRefuge(row, (x, z, rise, along, edge) => {
        cornerVertex(top, x, z, rise, along, edge, 0);
        return top.position.length / 3 - 1;
      }, top.index);
    }
    visible.forEach((m, i) => {
      m.geometry.dispose();
      const values=sets[i].position,packed=new Int16Array(values.length)
      const ox=Math.round(cx),oz=Math.round(cz),oy=Math.round(values[1]??0)
      let fits=true
      for(let j=0;j<values.length;j+=3){
        const a=Math.round((values[j]-ox)*100),b=Math.round((values[j+1]-oy)*500),c=Math.round((values[j+2]-oz)*100)
        if(Math.abs(a)>32767||Math.abs(b)>32767||Math.abs(c)>32767){fits=false;break}
        packed[j]=a;packed[j+1]=b;packed[j+2]=c
      }
      // Rebuilds move the origin. An oversized layer uses its original world coordinates.
      if(fits){m.position.set(ox,oy,oz);m.scale.set(1/100,1/500,1/100)}
      else{m.position.set(0,0,0);m.scale.set(1,1,1)}
      const xyz=fits?new THREE.BufferAttribute(packed,3):new THREE.Float32BufferAttribute(values,3)
      // Keep along at full precision for pavers and continuous lane markings.
      const data=sets[i].road, stride=m === islands ? 4 : [4,4,4,3,3][i], n=data.length/stride
      const along=new Float32Array(n), details=new Int16Array(n*(stride-1))
      let ok=true
      for(let j=0;j<n;j++){
        along[j]=data[j*stride]
        for(let k=1;k<stride;k++){
          const q=Math.round(data[j*stride+k]*(k===3?128:512))
          if(Math.abs(q)>32767)ok=false
          details[j*(stride-1)+k-1]=q
        }
      }
      // Long approaches and wide roads must not wrap.
      let valuesOf:Float32Array|Int16Array=details
      if(!ok){
        valuesOf=new Float32Array(details.length)
        for(let j=0;j<n;j++)for(let k=1;k<stride;k++)valuesOf[j*(stride-1)+k-1]=data[j*stride+k]*(k===3?128:512)
      }
      const axis=new THREE.BufferAttribute(along,1)
      m.geometry=new THREE.BufferGeometry().setAttribute("position",xyz).setAttribute("aAlong",axis)
        .setAttribute("aRoad",new THREE.BufferAttribute(valuesOf,stride-1))
        .setAttribute("aLie", new THREE.Float32BufferAttribute(sets[i].lie, 3))
        .setAttribute("aWay", new THREE.Float32BufferAttribute(sets[i].way, 3)).setIndex(sets[i].index);
      if (m === asphalt && m.material.defines.SURVEYED_BANDS) {
        const pattern = new Int16Array(2 * n);
        for (const { start, count, pattern: [pitch, phase] } of bands) {
          for (let j = start; j < start + count; j++) {
            pattern[2*j] = Math.round(pitch * 1000);
            pattern[2*j+1] = Math.round(phase * 1000);
          }
        }
        m.geometry.setAttribute("aBand", new THREE.BufferAttribute(pattern, 2));
      }
    });
  };
  function heightOn(surface: typeof sides, list: number[], x: number, base: number, z: number) {
    const pos = surface.geometry.getAttribute("position"), ids = surface.geometry.index!.array;
    const px = (x - surface.position.x) / surface.scale.x, pz = (z - surface.position.z) / surface.scale.z;
    let top = base;
    for (const i of list) {
      const a = ids[i], b = ids[i+1], c = ids[i+2];
      const ax = pos.getX(a), az = pos.getZ(a), bx = pos.getX(b)-ax, bz = pos.getZ(b)-az;
      const cx = pos.getX(c)-ax, cz = pos.getZ(c)-az, det = bx*cz-bz*cx;
      if (Math.abs(det) < 1e-8) continue;
      const u = ((px-ax)*cz-(pz-az)*cx)/det, v = (bx*(pz-az)-bz*(px-ax))/det;
      if (u < -1e-6 || v < -1e-6 || u+v > 1.000001) continue;
      const y = surface.position.y + surface.scale.y * (pos.getY(a)*(1-u-v) + pos.getY(b)*u + pos.getY(c)*v);
      if (y <= base + 0.6) top = Math.max(top, y);
    }
    return top;
  }
  return {
    // Fit a plane once per tree, including the rim. Reject missing or lowered paving.
    treeBed(x: number, z: number, dx: number, dz: number, radius: number) {
      const sample = (u: number, v: number) => {
        const a = x + u * dx - v * dz, b = z + u * dz + v * dx;
        const base = ground(a, b), top = this.floor(a, base, b);
        return Math.abs(top - base - 0.19) < 0.015 ? top : NaN;
      };
      const center = sample(0, 0);
      if (!Number.isFinite(center)) return null;
      const r = radius, along = (sample(r, 0) - sample(-r, 0)) / (2*r);
      const across = (sample(0, r) - sample(0, -r)) / (2*r);
      const height = (u: number, v: number) => center + along*u + across*v;
      for (const u of [-r, r]) for (const v of [-r, r]) {
        if (!(Math.abs(sample(u, v) - height(u, v)) < 0.01)) return null;
      }
      return height;
    },
    floor(x: number, base: number, z: number) {
      const k = cell(x) * 65536 + cell(z), list = cells.get(k), apron = ramps.size ? ramps.get(k) : undefined;
      const island = islandsAt.size ? islandsAt.get(k) : undefined;
      if ((!list && !apron && !island) || Math.abs(base - ground(x,z)) > 0.05) return base;
      const level = list ? heightOn(sides, list, x, base, z) : base;
      const road = apron ? Math.max(level, heightOn(asphalt, apron, x, base, z)) : level;
      return island && islands ? Math.max(road, heightOn(islands, island, x, base, z)) : road;
    },
    materials: () => layers.map((m) => m.material),
    sidewalks(read: (i: number) => Sidewalk | undefined) {
      sidewalks = new Map();
      for (const [i, road] of roads.entries()) {
        const sides = read(i);
        if (sides) sidewalks.set(road, sides);
      }
      cx = Infinity;
    },
    /** Small asphalt outlines in meters east and south, without the closing point. */
    surface(data: number[][], slopes?: number[][]) { patchIndices.clear(); patches = data; aprons = slopes; cx = Infinity; },
    refuges(data: Refuge[]) { refuges = data; medians = data.filter(row => row[6] === "median"); cx = Infinity; },
    zebras(data: Zebra[]) {
      zebras = markedEnds(roads, data);
      const measured = [...zebras.values()].some(e => e.firstBands || e.lastBands);
      if (measured !== !!asphalt.material.defines.SURVEYED_BANDS) {
        if (measured) asphalt.material.defines.SURVEYED_BANDS = 1;
        else delete asphalt.material.defines.SURVEYED_BANDS;
        asphalt.material.needsUpdate = true;
      }
      cx = Infinity;
    },
    paths(data: Paths) {
      if (!paths) layers.push(mesh(5.15, data.setts ? 5 : 2), mesh(5.25, 3), mesh(5.3, 4));
      paths = data;
      cx = Infinity;
    },
    follow(x: number, z: number, solids: Solid[]) {
      const moved = Math.hypot(x - cx, z - cz) >= AGAIN;
      if (moved) {
        cx = x; cz = z; build();
        indexSides(sides, cells);
        if (raised || ramps.size) indexSides(asphalt, ramps, raised);
        if (islands?.visible) indexSides(islands, islandsAt);
        else islandsAt.clear();
      }
      if (moved || solids !== mirrored) { mirrored = solids; mirror.draw(solids, cx, cz); }
      return moved;
    },
    dispose() {
      patchIndices.clear(); cells.clear(); ramps.clear(); islandsAt.clear(); mirror.dispose();
      islands?.removeFromParent(); islands?.geometry.dispose();
      for (const m of layers) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
