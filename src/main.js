/* Sandbox entry. Bundled to dist/app.js (npm run build) so index.html also works when opened as a file. */
import { BuildWorld, CELL, K, keyOf, unK, supportColor, LAYERS, DECOR as BASE_DECOR } from '../core/BuildWorld.js';
import { roofOverCells, ROOF_PITCHES, ROOF_COLORS } from '../core/roof.js';
import { comfortItems, ComfortBuff, COMFORT_VERBS } from '../core/comfort.js';
import { validateBuilding } from '../core/validate.js';
import { makeBlueprint, stampBlueprint, blueprintFootprint } from '../core/blueprint.js';
import { detectRooms, roomSummary } from '../core/rooms.js';
import { upgradeTier } from '../core/tiers.js';
import { zoomTarget, inertiaStep, clampPitch, clampDist } from '../core/camera.js';
import { withDungeonProps } from '../core/props.js';
import { withCaveProps } from '../core/cave.js';
import { withRuinProps } from '../core/ruin.js';
import { withFloor2Props } from '../core/floor2.js';
import { withMonsterProps } from '../core/monsters.js';
import { withTavernProps } from '../core/tavern.js';
import { PawnBuilder } from '../core/PawnBuilder.js';
import { PlayerController } from '../core/PlayerController.js';
import { ThreeBuildAdapter } from '../adapters/three/ThreeBuildAdapter.js';
import { ThreePawn } from '../adapters/three/ThreePawn.js';
import { buildSeed } from '../demo/seed.js';
import { buildShowcase } from '../demo/showcase.js';
import { buildCaveEntrance } from '../demo/cave.js';
import { buildRuinCourtyard } from '../demo/ruin.js';
import { buildFloor2Arena } from '../demo/floor2.js';
import { buildMonsterLineup } from '../demo/monsters.js';
import { buildTavern } from '../demo/tavern.js';
import { buildParkourYard } from '../demo/parkour.js';
import { DayNight } from '../adapters/three/DayNight.js';
import { PowerGrid } from '../core/Electric.js';
import { ThreeElectric } from '../adapters/three/ThreeElectric.js';
import { planInterior, buildInterior, THEMES } from '../core/InteriorGen.js';
import { bakeFittings } from '../adapters/three/bakeFittings.js';
import { connectedStructure, boundsOf, toBuildingFile, buildingFileName, measureSave, guessFront, extractStructure, DISTRICTS } from '../core/BuildingFile.js';
import { VINE_LEVELS } from '../core/Vines.js';
import { makeThumbs } from './thumbs.js';
import { icon } from './icons.js';
import soldier from '../assets/soldier.gltf.json';
{
const THREE = window.THREE, $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- scene ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), sky = new THREE.Color('#a9c2c9');
scene.background = sky; scene.fog = new THREE.Fog(sky, 40, 130);
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
const hemi = new THREE.HemisphereLight('#dfeaf0', '#3b4a26', 0.62); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffe9c8', 0.95);
sun.position.set(14, 26, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#4d6a2c', roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03; ground.receiveShadow = true; scene.add(ground);
const trees = [];
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const leaf = [new THREE.MeshStandardMaterial({ color: '#2d4a2b', roughness: 1 }), new THREE.MeshStandardMaterial({ color: '#3a5a30', roughness: 1 })], trunkM = new THREE.MeshStandardMaterial({ color: '#4a3424' });
for (let i = 0; i < 80; i++) {
  const a = rnd() * 6.283, r = 26 + rnd() * 80, s = 0.8 + rnd(), t = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * s, 0.25 * s, 2 * s, 6), trunkM); tr.position.y = s; t.add(tr);
  for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry((2.2 - k * 0.55) * s, 2.6 * s, 7), leaf[k % 2]); c.position.y = (2.2 + k * 1.5) * s; c.castShadow = true; t.add(c); }
  t.userData.xz = [6 + Math.cos(a) * r, 2.5 + Math.sin(a) * r]; trees.push(t); scene.add(t);
}

// ---------- module: one world, one adapter ----------
// Dungeon props (core/props.js): ?props=glb (default) | primitive (proxy boxes, any-device
// fallback) | 0 (slice removed from the catalog). Removable-unit A/B switch.
const PROPS = new URLSearchParams(location.search).get('props') || 'glb';
const world = new BuildWorld({ decor: withTavernProps(withMonsterProps(withFloor2Props(withRuinProps(withCaveProps(withDungeonProps(BASE_DECOR, PROPS !== '0'), PROPS !== '0'), PROPS !== '0'), PROPS !== '0'), PROPS !== '0'), PROPS !== '0') });
const LOD = new URLSearchParams(location.search).get('lod');
const view = new ThreeBuildAdapter({ THREE, scene, world, propMode: PROPS === 'primitive' ? 'primitive' : 'glb', lodDist: LOD === '0' ? 0 : Number(LOD) || 25 });
const grid = new PowerGrid(world);
const elec = new ThreeElectric({ THREE, scene, world, grid, view });
const pawn = new PawnBuilder(world, { start: { x: 3.2, y: 0, z: 6.5 } });
const pawnView = new ThreePawn({ THREE, scene, gltf: soldier });
const placeTrees = () => trees.forEach(t => t.position.set(t.userData.xz[0], world.terrain.heightAt(...t.userData.xz) - 0.1, t.userData.xz[1]));
// Chapter 1 scene sites sit inside the ambient pine ring; clear pines near the
// generated scene (incl. the camera corridor south of it) so they can't block
// the default shot. Recomputed per scene, so other areas keep their trees.
const clearTrees = (cx, cz, r = 24) => trees.forEach(t => { t.visible = Math.hypot(t.userData.xz[0] - cx, t.userData.xz[1] - cz) > r; });
const MATS = Object.keys(world.mats), STAMPS = Object.keys(world.stamps), PIECES = Object.keys(world.pieceDefs);
const DECOR = Object.keys(world.decorDefs).filter(id => !world.decorDefs[id].elec), DEVICES = Object.keys(world.decorDefs).filter(id => world.decorDefs[id].elec);
const PAINT = ['#2f8f86', '#4f7a3a', '#8e3b3b', '#c9a14a', '#3c5a8f', '#e9e4d6', '#2b2b2e', '#b56a8a'];
const TOOLS = [['wall', 'Wall'], ['room', 'Room'], ['block', 'Block'], ['piece', 'Piece'], ['carve', 'Carve'], ['replace', 'Replace'], ['paint', 'Paint'], ['decor', 'Decorate'], ['terrain', 'Terrain'], ['strike', 'Strike'], ['repair', 'Repair'], ['interior', 'Interior'], ['electric', 'Electric']];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'l'];
const TERR = [['raise', 'Raise'], ['lower', 'Lower'], ['flatten', 'Flatten'], ['smooth', 'Smooth'], ['paint', 'Paint ground']];
const S = { tool: 'room', mat: 'plaster', stamp: 'b1', decor: 'table', piece: 'floor', yaw: 0, paint: PAINT[0], h: 6, r: 0, cut: 'up', thin: true, light: false,
  el: { mode: 'wire', dev: 'walllamp' },
  terr: { op: 'raise', layer: 1, size: 3, strength: 0.5 }, pawn: false, pawnSpeed: 1, fp: false, snap: 'auto', corner: 0,
  gen: { theme: 'tenement', size: [16, 12], floors: 1, seed: (Math.random() * 1e6) | 0, markers: true },
  vines: { on: true, level: 1, seed: 1 }, floor: null, zoop: false };
const GEN_SIZES = [[12, 10], [16, 12], [20, 16]];
const SNAPS = [['auto', 'Auto snap'], ['point', 'Ghost corner'], ['grid', 'Grid'], ['free', 'Free']];
const player = new PlayerController(world, { pos: { x: 3, y: 0, z: 7 } });
const fp = { yaw: 0, pitch: -0.1, joy: { x: 0, y: 0 }, jump: false, swing: 0, lockFailed: false, reach: 8 };
// first-person view model: hammer at the bottom right of the screen
scene.add(camera);
const held = new THREE.Group();
{ const wood = new THREE.MeshStandardMaterial({ color: '#6b4a2e' }), iron = new THREE.MeshStandardMaterial({ color: '#4a4f57', metalness: 0.4, roughness: 0.5 });
  const sh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.03), wood); held.add(sh);
  const hd = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 0.06), iron); hd.position.y = 0.17; held.add(hd);
  held.position.set(0.36, -0.34, -0.75); held.rotation.set(0.35, 0.2, -0.35); held.scale.setScalar(0.85); held.visible = false; camera.add(held); }
const rig = new DayNight({ THREE, scene, renderer, sun, hemi });
const cam = { t: new THREE.Vector3(6, 1.2, 3), yaw: 0.62, pitch: 0.55, dist: 21 };
const camVel = { yaw: 0, pitch: 0, dist: 0 };   // Sims-camera inertia
let camBookmark = null;
const BP = { data: null, pick: false, stamp: false, rot: 0 };
try { BP.data = JSON.parse(localStorage.getItem('building-blueprint') || 'null'); } catch {}

// ---------- UI ----------
let toastT;
const toast = (m, bad) => { const t = $('toast'); t.textContent = m; t.style.color = bad ? 'var(--bad)' : ''; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1300); };
const status = (m, bad) => { const s = $('status'); s.textContent = m; s.style.display = m ? '' : 'none'; s.classList.toggle('bad', !!bad); };
const btn = (id, label, on, extra = '') => `<button id="${id}" aria-pressed="${!!on}">${extra}${esc(label)}</button>`;
/* The catalog, after The Sims' build mode: pick a category, pick a picture, and only that item's options show.
   Each item names the tool it uses, the state it sets and the picture that stands for it. */
const material = () => S.mat, thin = () => (S.thin ? 1 : 0);
const CATS = [['build', 'Build'], ['edit', 'Edit'], ['furnish', 'Furnish'], ['terrain', 'Terrain'], ['power', 'Power'], ['generate', 'Generate']];
const ITEMS = [
  { cat: 'build', tab: 'Structure', name: 'Room', tool: 'room', thumb: () => `room:${material()}:${thin()}` },
  { cat: 'build', tab: 'Structure', name: 'Wall', tool: 'wall', thumb: () => `wall:${material()}:${thin()}` },
  ...PIECES.map(id => ({ cat: 'build', tab: world.pieceDefs[id].group === 'parkour' ? 'Parkour' : 'Structure', name: world.pieceDefs[id].name, tip: world.pieceDefs[id].moves, tool: 'piece', on: () => S.piece === id, set: () => { S.piece = id; S.corner = 0; }, thumb: () => `piece:${id}:${material()}` })),
  ...STAMPS.map(id => ({ cat: 'build', tab: world.stamps[id].group === 'parkour' ? 'Parkour' : 'Blocks', name: world.stamps[id].name, tip: world.stamps[id].moves, tool: 'block', on: () => S.stamp === id, set: () => { S.stamp = id; }, thumb: () => `stamp:${id}:${material()}` })),
  { cat: 'edit', name: 'Carve', tool: 'carve', icon: 'carve', tip: 'Remove blocks, walls, pieces or furniture' },
  { cat: 'edit', name: 'Replace', tool: 'replace', icon: 'replace', tip: 'Swap the material' },
  { cat: 'edit', name: 'Paint', tool: 'paint', icon: 'paint' },
  { cat: 'edit', name: 'Damage', tool: 'strike', icon: 'strike', tip: 'Hit a part to test how it holds up' },
  { cat: 'edit', name: 'Repair', tool: 'repair', icon: 'repair' },
  ...DECOR.map(id => { const d = world.decorDefs[id]; return { cat: 'furnish', tab: d.group === 'dungeon' ? 'Dungeon' : d.group === 'cave' ? 'Cave' : d.group === 'ruin' ? 'Ruin' : d.group === 'floor2' ? 'Floor 2' : d.group === 'monsters' ? 'Monsters' : d.group === 'tavern' ? 'Tavern' : d.glow && id !== 'hearth' ? 'Lights' : d.rule === 'wall' ? 'Wall' : d.rule === 'surface' ? 'Tabletop' : 'Furniture', tip: d.model && PROPS === 'glb' ? `${d.tris} tris · ${d.pack}` : undefined, name: d.name, cost: d.price, tool: 'decor', on: () => S.decor === id, set: () => { S.decor = id; }, thumb: () => `decor:${id}` }; }),
  ...TERR.filter(([id]) => id !== 'paint').map(([id, name]) => ({ cat: 'terrain', tab: 'Shape', name, tool: 'terrain', icon: id, on: () => S.terr.op === id, set: () => { S.terr.op = id; } })),
  ...LAYERS.map((l, i) => ({ cat: 'terrain', tab: 'Ground', name: l.name, tool: 'terrain', color: l.color, on: () => S.terr.op === 'paint' && S.terr.layer === i, set: () => { S.terr.op = 'paint'; S.terr.layer = i; } })),
  ...[['wire', 'Wire'], ['wired', 'Wire in walls'], ['use', 'Use a device']].map(([id, name]) => ({ cat: 'power', tab: 'Wiring', name, tool: 'electric', icon: id, on: () => S.el.mode === id, set: () => { S.el.mode = id; } })),
  ...DEVICES.map(id => { const d = world.decorDefs[id], t = d.elec.type; return { cat: 'power', tab: ['source', 'solar', 'battery', 'mains'].includes(t) ? 'Supply' : t === 'load' ? 'Devices' : 'Controls', name: d.name, cost: d.price, tool: 'electric', on: () => S.el.mode === 'device' && S.el.dev === id, set: () => { S.el.mode = 'device'; S.el.dev = id; }, thumb: () => `decor:${id}` }; }),
  ...Object.entries(THEMES).map(([id, t]) => ({ cat: 'generate', name: t.name, tool: 'interior', icon: 'generate', tip: 'A whole furnished building', on: () => S.gen.theme === id, set: () => { S.gen.theme = id; } })),
];
const thumb = makeThumbs({ THREE, view, world });
const ui = { cat: 'build', tab: 'Structure', q: '', fold: false, pop: null, last: {}, tiles: '' };
const itemOn = it => it.tool === S.tool && (!it.on || it.on());
const TABS = { build: ['Structure', 'Blocks', 'Parkour'], furnish: ['Furniture', 'Dungeon', 'Cave', 'Ruin', 'Floor 2', 'Monsters', 'Tavern', 'Wall', 'Lights', 'Tabletop'], terrain: ['Shape', 'Ground'], power: ['Wiring', 'Supply', 'Controls', 'Devices'] };
/** Opens the catalog where the active tool lives, so shortcuts and the eyedropper show what they picked. */
function showActive() {
  const it = ITEMS.find(itemOn); if (!it) return;
  ui.cat = it.cat; ui.tab = it.tab; ui.last[it.cat] = it;
}
function pickItem(it) {
  it.set?.(); const q = ui.q; setTool(it.tool); ui.q = q; renderUI();
  if (it.tool === 'electric') status(EL_HINT[S.el.mode]);
}
const seg = (label, act, opts, cur, cls = '') => `<div class="opt ${cls}" role="group" aria-label="${label}"><span>${label}</span><div class="seg">${opts.map(([v, n]) => `<button data-o="${act}" data-v="${v}" aria-pressed="${v === cur}">${esc(n)}</button>`).join('')}</div></div>`;
const swatches = (label, act, list, cur, extra = '') => `<div class="opt" role="group" aria-label="${label}"><span>${label}</span><div class="sws">${list.map(([v, n, c]) => `<button class="swb" data-o="${act}" data-v="${v}" aria-pressed="${v === cur}" aria-label="${esc(n)}" title="${esc(n)}" style="--c:${c}"></button>`).join('')}${extra}</div></div>`;
const pickList = (label, act, opts, cur) => `<label class="opt"><span>${label}</span><select data-o="${act}">${opts.map(([v, n]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
/** Only what the active tool can use. */
function optionsHtml() {
  const t = S.tool, out = [];
  if (['wall', 'room', 'block', 'replace', 'piece'].includes(t)) out.push(swatches(`Material: ${world.mats[S.mat].name}`, 'mat', MATS.map(id => [id, world.mats[id].name, world.mats[id].color]), S.mat));
  if (t === 'wall' || t === 'room') out.push(seg('Height', 'h', [2, 4, 6, 8].map(h => [h, `${h * CELL} m`]), S.h), seg('Thickness', 'thin', [[1, `Thin ${world.thin} m`], [0, `Block ${CELL} m`]], S.thin ? 1 : 0));
  if (t === 'paint') out.push(swatches('Colour', 'paint', PAINT.map((c, i) => [i, `Colour ${i + 1}`, c]), PAINT.indexOf(S.paint), `<button data-o="paint" data-v="-1" aria-pressed="${S.paint === null}">None</button>`));
  if (['carve', 'replace', 'paint'].includes(t)) out.push(pickList('Area', 'stamp', STAMPS.map(id => [id, world.stamps[id].name]), S.stamp));
  if (t === 'piece') {
    const n = world.pieceDefs[S.piece].snaps.length;
    out.push(pickList('Snap', 'snap', SNAPS, S.snap));
    if (S.snap === 'point') out.push(`<div class="opt" role="group" aria-label="Corner"><span>Corner ${S.corner % n + 1} of ${n}</span><div class="seg"><button data-o="corner" data-v="-1" title="Z">Previous</button><button data-o="corner" data-v="1" title="X">Next</button></div></div>`);
  }
  if (t === 'terrain') out.push(seg('Brush', 'size', [1.5, 3, 5, 8].map(r => [r, `${r} m`]), S.terr.size), seg('Strength', 'strength', [[0.25, 'Gentle'], [0.5, 'Medium'], [1, 'Strong']], S.terr.strength));
  if (t === 'electric') out.push(seg('Mains power', 'mains', [[1, 'On'], [0, 'Off']], grid.mains ? 1 : 0));
  if (t === 'interior') out.push(seg('Size', 'gsize', GEN_SIZES.map(([w, d], i) => [i, `${w * CELL}×${d * CELL} m`]), GEN_SIZES.findIndex(s => s[0] === S.gen.size[0])), seg('Floors', 'gfloors', [[1, '1'], [2, '2']], S.gen.floors, 'half'),
    `<div class="opt half" role="group" aria-label="Game markers"><span>Game markers</span><div class="seg"><button data-o="markers" aria-pressed="${S.gen.markers}">Show</button><button data-o="clearmarkers">Clear</button></div></div>`,
    `<div class="opt"><label for="gseed">Seed</label><div class="seg"><input id="gseed" data-o="seed" inputmode="numeric" value="${S.gen.seed}"><button data-o="newseed">New</button></div></div>`);
  return out.join('');
}
const OPT = {
  mat: v => { S.mat = v; }, h: v => { S.h = +v; }, thin: v => { S.thin = v === '1'; }, stamp: v => { S.stamp = v; }, snap: v => { S.snap = v; },
  paint: v => { S.paint = PAINT[v] ?? null; }, corner: v => cycleCorner(+v), size: v => { S.terr.size = +v; }, strength: v => { S.terr.strength = +v; },
  mains: v => { if (grid.mains !== (v === '1')) { grid.setMains(v === '1'); toast(grid.mains ? 'Mains power restored' : 'Mains power cut'); } },
  gsize: v => { S.gen.size = GEN_SIZES[v]; }, gfloors: v => { S.gen.floors = +v; }, seed: v => { S.gen.seed = (parseInt(v, 10) >>> 0) || 1; }, newseed: () => { S.gen.seed = (Math.random() * 1e6) | 0; },
  markers: () => { S.gen.markers = !S.gen.markers; view.setMarkers(world.markers, S.gen.markers); }, clearmarkers: () => { world.markers = []; view.setMarkers([], S.gen.markers); toast('Markers cleared'); },
};
$('opts').addEventListener('click', e => { const b = e.target.closest('button[data-o]'); if (b) { OPT[b.dataset.o](b.dataset.v); renderUI(); } });
$('opts').addEventListener('change', e => { if (e.target.dataset.o) { OPT[e.target.dataset.o](e.target.value); renderUI(); canvas.focus(); } });
function renderTiles() {
  const q = ui.q.trim().toLowerCase(), hit = it => it.name.toLowerCase().includes(q) || it.cat.includes(q) || it.tab?.toLowerCase().includes(q);
  const list = ITEMS.map((it, i) => [it, i]).filter(([it]) => (q ? hit(it) : it.cat === ui.cat && it.tab === ui.tab)), el = $('tiles');
  const key = list.map(x => x[1]).join() + (q && !list.length ? q : '');
  if (key !== ui.tiles) {
    ui.tiles = key; el.scrollTop = el.scrollLeft = 0;
    el.innerHTML = list.map(([it, i]) => `<button class="tile" data-i="${i}" title="${esc(it.name + (it.tip ? ': ' + it.tip : '') + (it.cost ? ', cost ' + it.cost : ''))}">${it.thumb ? '<img alt="" decoding="sync">' : it.color ? `<i class="ground" style="background:${it.color}"></i>` : icon(it.icon)}<span>${esc(it.name)}</span></button>`).join('')
      || `<p class="none">Nothing is called “${esc(ui.q.trim())}”. Try “wall”, “roof” or “lamp”.</p>`;
  }
  el.querySelectorAll('.tile').forEach(b => { const it = ITEMS[b.dataset.i]; b.setAttribute('aria-pressed', itemOn(it)); if (it.thumb) thumb(b.firstChild, it.thumb()); });
}
$('tiles').addEventListener('click', e => { const b = e.target.closest('.tile'); if (b) pickItem(ITEMS[b.dataset.i]); });
$('cats').innerHTML = CATS.map(([id, n]) => `<button data-c="${id}">${icon(id)}<span>${n}</span></button>`).join('');
$('cats').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const id = b.dataset.c, same = id === ui.cat && !ui.q; $('q').value = ui.q = '';
  if (same) { ui.fold = !ui.fold; renderUI(); return; }
  ui.fold = false; pickItem(ui.last[id] || ITEMS.find(it => it.cat === id));
});
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { ui.tab = b.dataset.t; ui.fold = false; $('q').value = ui.q = ''; renderUI(); } });
$('q').addEventListener('input', e => { ui.q = e.target.value; ui.fold = false; renderUI(); });
$('q').addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('q').value = ui.q = ''; showActive(); renderUI(); canvas.focus(); }
  if (e.key === 'Enter') { const b = $('tiles').querySelector('.tile'); if (b) { pickItem(ITEMS[b.dataset.i]); canvas.focus(); } }
});
$('fold').onclick = () => { ui.fold = !ui.fold; renderUI(); };

// ---------- top bar and its menus ----------
const SHORTCUTS = [['1 to 9, 0, −, =, L', 'tools'], ['/', 'search the catalog'], ['Q, E', 'rotate'], ['T or middle-click', 'copy a part'], ['Delete', 'remove the part under the cursor'], ['G', 'next material'], ['Tab, Z, X', 'snap mode and corner (pieces)'], ['Shift', 'free placement, paint a whole surface, dig'], ['Ctrl-drag', 'erase walls or wire'], ['Ctrl+Z, Ctrl+Y', 'undo, redo'],
  ['Right-drag, wheel', 'orbit, zoom to cursor'], ['Middle-drag', 'pan (click copies)'], ['PgUp / PgDn', 'floor up / down'], ['B / Shift+B', 'snap to building / bookmark'], ['Alt-drag', 'zoop: row of decor/pieces'], ['Y', 'upgrade structure tier'], ['W A S D, Space, C', 'move, up, down'], ['K', 'walls up, cutaway, down'], ['I', 'integrity view'], ['U', 'power view'], ['V', 'vines'], ['R', 'use a switch or device'], ['F', 'first person'], ['P', 'pawn build']];
const row = (a, name, on, key = '') => `<button data-m="${a}"${on == null ? '' : ` aria-pressed="${!!on}"`}><span>${name}</span>${key ? `<kbd>${key}</kbd>` : ''}</button>`;
const POPS = {
  view: () => row('integ', 'Integrity', view.integrity, 'I') + (view.integrity ? '<div class="legend"><em></em>grounded <i></i> weak to strong</div>' : '') + row('power', 'Power', elec.overlay, 'U') + row('vines', 'Vines', S.vines.on, 'V') + row('light', 'Lighting panel', S.light),
  menu: () => row('load', 'Load') + row('reset', 'Reset world') + row('yard', 'Parkour yard') + '<hr>' + row('roofGable', `Gable roof ${S.roofPitch || 45}°`) + row('roofHip', `Hip roof ${S.roofPitch || 45}°`) + row('roofPitch', 'Roof pitch 30/45/60') + row('roofColor', `Roof colour: ${(ROOF_COLORS[S.roofColor || 0])[0]}`) + row('roofClear', 'Remove roofs') + row('comfort', 'Use nearest comfort item') + row('showcase', 'Generate showcase building') + row('cave', 'Generate cave entrance') + row('ruin', 'Generate ruin courtyard') + row('floor2', 'Generate Floor 2 arena') + row('monsters', 'Generate monster lineup') + row('tavern', 'Generate tavern') + row('validate', 'Validate building') + '<hr>'
    + row('bpCopy', 'Copy blueprint (click building)') + row('bpStamp', BP.data ? `Stamp blueprint: ${esc(BP.data.name)}` : 'Stamp blueprint (copy one first)') + row('bpRotate', `Blueprint rotation ${BP.rot * 90}°`) + row('bpDownload', 'Download blueprint JSON') + row('bpImport', 'Import blueprint JSON')
    + row('upgrade', 'Upgrade structure tier (Y)') + row('floorUp', `Floor: ${S.floor == null ? 'all' : S.floor + 1} (PgUp/PgDn)`) + row('snapCam', 'Snap camera to building (B)') + '<hr>' + row('stats', 'World totals') + row('keys', 'Shortcuts'),
  stats: () => {
    const s = world.stats(), pw = powerTotals(), dl = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
    return `<b>World totals</b><dl>${dl('Blocks', s.cells) + dl('Walls', s.walls) + dl('Pieces', s.pieces) + dl('Decor', s.decor) + dl('Power supply', `${Math.round(pw.s).toLocaleString()} W`) + dl('Power demand', `${Math.round(pw.d).toLocaleString()} W`) + dl('Wire', `${(s.wires + s.wired) * CELL} m`) + dl('Comfort items (use-based)', s.comfortItems) + dl('Resource cost', 'wood 0 · stone 0 · iron 0 · thatch 0') + dl('Stockpile', `wood ${s.stockpile.wood} · stone ${s.stockpile.stone} · iron ${s.stockpile.iron} · thatch ${s.stockpile.thatch}`)}</dl><hr><dl>${Object.entries(s.byMat).sort((a, b) => b[1] - a[1]).map(([m, n]) => dl(`<span class="sw" style="background:${world.mats[m].color}"></span> ${esc(world.mats[m].name)}`, n)).join('')}</dl>`;
  },
  validate: () => {
    const v = validateBuilding(world), li = (t, c) => `<dt style="color:${c}">${c === 'var(--bad)' ? '✕' : '⚠'}</dt><dd>${esc(t)}</dd>`;
    return `<b>Validate building</b><dl>${dl2('Structures', v.stats.components) + dl2('Prop tris', v.stats.propTris.toLocaleString()) + dl2('Draws (est.)', v.stats.draws) + dl2('Roofs', v.stats.roofs) + dl2('Comfort items', v.stats.comfortItems) + dl2('Rooms', v.rooms.length ? roomSummary(v.rooms) : 'none')}</dl>`
      + (v.issues.length || v.warnings.length ? `<hr><dl>${v.issues.map(t => li(t, 'var(--bad)')).join('') + v.warnings.map(t => li(t, '#e8b34b')).join('')}</dl>` : '<hr><p>All checks pass.</p>');
  },
  keys: () => `<b>Shortcuts</b><dl class="keys">${SHORTCUTS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`,
};
const dl2 = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
const powerTotals = () => grid.nets.reduce((a, n) => (n.devices.length ? { s: a.s + n.supply, d: a.d + n.demand } : a), { s: 0, d: 0 });
const MENU = {
  integ: toggleIntegrity, power: togglePower, vines: toggleVines, light: () => { S.light = !S.light; ui.pop = null; renderLight(); },
  load: () => { ui.pop = null; load(); }, reset: () => resetClick(), yard: () => yardClick(), stats: () => { ui.pop = 'stats'; }, keys: () => { ui.pop = 'keys'; },
  roofGable: () => addRoof('gable'), roofHip: () => addRoof('hip'),
  roofPitch: () => { const i = ROOF_PITCHES.indexOf(S.roofPitch || 45); S.roofPitch = ROOF_PITCHES[(i + 1) % ROOF_PITCHES.length]; toast(`Roof pitch ${S.roofPitch}°`); },
  roofColor: () => { S.roofColor = ((S.roofColor || 0) + 1) % ROOF_COLORS.length; toast(`Roof colour ${ROOF_COLORS[S.roofColor][0]}`); renderUI(); },
  roofClear: () => { world.setRoofs([]); view.dirty = true; ui.pop = null; toast('Roofs removed (undoable)'); },
  comfort: () => { ui.pop = null; useNearestComfort(); },
  validate: () => { ui.pop = 'validate'; },
  bpCopy: () => { ui.pop = null; BP.pick = true; BP.stamp = false; status('Click a building to copy it as a blueprint'); },
  bpStamp: () => { ui.pop = null; if (!BP.data) return toast('Copy a blueprint first', true); BP.stamp = true; BP.pick = false; status('Click ground to stamp · Q/E rotates · Esc cancels'); },
  bpRotate: () => { BP.rot = (BP.rot + 1) % 4; },
  bpDownload: () => { ui.pop = null; downloadBlueprint(); },
  bpImport: () => { ui.pop = null; importBlueprint(); },
  upgrade: () => { ui.pop = null; upgradeHovered(); },
  floorUp: () => cycleFloor(1),
  snapCam: () => { ui.pop = null; snapCamera(); },
  showcase: () => { ui.pop = null; const c = buildShowcase(world); view.dirty = true; view.decorDirty = true; cam.t.set(c.x, 1.2, c.z); renderStats(); toast('Showcase cottage: smooth roof, dungeon props, comfort items'); },
  cave: () => { ui.pop = null; view.lodDist = 0; const c = buildCaveEntrance(world); view.dirty = true; view.decorDirty = true; view.setMarkers(world.markers, S.gen.markers); cam.t.set(c.x, 1.6, c.z); clearTrees(c.x, c.z); status(''); renderStats(); toast(`Cave entrance: mossy facade, tunnel, ferns and vines (${c.tris.toLocaleString()} prop tris)`); },
  ruin: () => { ui.pop = null; view.lodDist = 0; const c = buildRuinCourtyard(world); view.dirty = true; view.decorDirty = true; view.setMarkers(world.markers, S.gen.markers); cam.t.set(c.x, 1.4, c.z); cam.yaw = 0; cam.pitch = 0.42; cam.dist = 24; clearTrees(c.x, c.z); status(''); renderStats(); toast(`Ruin courtyard: dais, golden statue, arch, teal pool (${c.tris.toLocaleString()} prop tris)`); },
  monsters: () => { ui.pop = null; view.lodDist = 0; const c = buildMonsterLineup(world); view.dirty = true; view.decorDirty = true; view.setMarkers(world.markers, S.gen.markers); cam.t.set(c.x, 1.6, c.z); cam.yaw = 0; cam.pitch = 0.42; cam.dist = 26; clearTrees(c.x, c.z); status(''); renderStats(); toast(`Monster lineup: sentinel, sporecap, screecher + golem boss (${c.tris.toLocaleString()} prop tris)`); },
  tavern: () => { ui.pop = null; view.lodDist = 0; const c = buildTavern(world); view.dirty = true; view.decorDirty = true; view.setMarkers(world.markers, S.gen.markers); cam.t.set(c.x, 1.6, c.z); cam.yaw = 0; cam.pitch = 0.42; cam.dist = 26; clearTrees(c.x, c.z); status(''); renderStats(); toast(`Tavern: dragon-head fireplace, cauldron, curved bar (${c.tris.toLocaleString()} prop tris)`); },
  floor2: () => { ui.pop = null; view.lodDist = 0; const c = buildFloor2Arena(world); view.dirty = true; view.decorDirty = true; view.setMarkers(world.markers, S.gen.markers); cam.t.set(c.x, 1.6, c.z); cam.yaw = 0; cam.pitch = 0.42; cam.dist = 26; clearTrees(c.x, c.z); status(''); renderStats(); toast(`Floor 2 arena: golem, battery artifact, gold, traps (${c.tris.toLocaleString()} prop tris)`); },
};
function addRoof(kind) {
  // Roof the largest connected structure only (not the whole world incl. parkour beams),
  // and ignore existing thatch roof cells so the prism sits on the wall top.
  const seen = new Set(); let best = [];
  for (const k of world.cells.keys()) {
    if (seen.has(k)) continue;
    const comp = connectedStructure(world, k);
    for (const c of comp) seen.add(c);
    if (comp.size > best.length) best = [...comp];
  }
  // Footprint from non-thatch nodes (cells + edge walls); eave height = where the old
  // thatch roof starts, else the top of the walls. (Cells alone are just the floor slab.)
  const solid = best.filter(k => (k >= 0 ? world.cells.get(k)?.m : world.walls.get(k)?.m) !== 'thatch');
  const b = boundsOf(world, new Set(solid));
  const thatchY = best.filter(k => k >= 0 && world.cells.get(k)?.m === 'thatch').map(k => unK(k)[1] * CELL);
  const roof = b && { kind, x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1,
    y: thatchY.length ? Math.min(...thatchY) : b.y1, pitch: S.roofPitch || 45, overhang: 0.3, color: ROOF_COLORS[S.roofColor || 0][1] };
  if (!roof) { toast('Build some walls first'); return; }
  // Remove the stepped thatch blocks the smooth prism replaces (undoable via carve).
  const stepped = best.filter(k => k >= 0 && world.cells.get(k)?.m === 'thatch').map(unK);
  if (stepped.length) world.carve(stepped, { group: 'roof' });
  world.setRoofs([roof], { group: 'roof' }); view.dirty = true; ui.pop = null;
  toast(`${kind} roof ${roof.pitch}° — smooth prism, one mesh`);
}
const comfortBuff = new ComfortBuff();
function useNearestComfort() {
  const items = comfortItems(world);
  if (!items.length) return toast('No comfort items placed — chair, bed, hearth…');
  items.sort((a, b) => Math.hypot(a.pos.x - cam.t.x, a.pos.z - cam.t.z) - Math.hypot(b.pos.x - cam.t.x, b.pos.z - cam.t.z));
  const it = items[0], buff = comfortBuff.apply(world.decorDefs[it.type], 20);
  toast(`${COMFORT_VERBS[buff.verb]}: ${it.name} · comfort ${buff.level} · ${comfortBuff.label()}`);
}

// ---------- blueprints / tiers / Sims camera ----------
function structureKeysAt(h) {
  let d = h?.decorId != null ? world.decor.get(h.decorId) : null;
  while (d?.host?.decor != null) d = world.decor.get(d.host.decor);
  const at = h?.decorId != null ? d?.host?.cells?.[0] : h && !h.ground ? keyOf(h.piece || h.edge || h.cell) : null;
  return at == null ? null : connectedStructure(world, at);
}
function blueprintPickAt(h) {
  const keys = structureKeysAt(h);
  if (!keys?.size) return toast('Click a building to copy', true);
  BP.data = makeBlueprint(world, keys, 'Blueprint ' + new Date().toLocaleTimeString());
  BP.pick = false;
  try { localStorage.setItem('building-blueprint', JSON.stringify(BP.data)); } catch {}
  toast(`Blueprint copied: ${BP.data.size[0]}×${BP.data.size[1]} cells · Menu → Stamp blueprint`);
}
function blueprintStampAt(h) {
  if (!h?.point) return toast('Click ground to stamp', true);
  // Click = footprint centre, so the whole building lands around the cursor.
  const fp = blueprintFootprint(BP.data, 0, 0, BP.rot);
  const dx = Math.floor(h.point.x / CELL) - Math.floor((fp.x0 + fp.x1) / 2);
  const dz = Math.floor(h.point.z / CELL) - Math.floor((fp.z0 + fp.z1) / 2);
  const r = stampBlueprint(world, BP.data, { dx, dz, rot: BP.rot });
  BP.stamp = false; status('Blueprint stamped');
  view.dirty = true; view.decorDirty = true; renderUI();
  toast(`Stamped ${r.cells + r.walls} blocks/walls · ${r.decor} decor · ${r.pieces} pieces${r.skipped ? ` · ${r.skipped} skipped (blocked)` : ''} · undoable`);
  roomToast();
}
function downloadBlueprint() {
  if (!BP.data) return toast('Copy a blueprint first', true);
  const url = URL.createObjectURL(new Blob([JSON.stringify(BP.data)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = 'blueprint.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function importBlueprint() {
  const input = document.createElement('input'); input.type = 'file'; input.accept = '.json,application/json';
  input.onchange = async () => {
    try {
      const data = JSON.parse(await input.files[0].text());
      if (data.format !== 'building-blueprint') throw new Error('not a blueprint file');
      BP.data = data; localStorage.setItem('building-blueprint', JSON.stringify(data));
      toast(`Blueprint imported: ${data.name || 'unnamed'} · Menu → Stamp`);
    } catch (e) { toast('Import failed: ' + e.message, true); }
  };
  input.click();
}
function upgradeHovered() {
  const h = lastPrev?.h, keys = structureKeysAt(h);
  if (!keys?.size) return toast('Point at a structure to upgrade', true);
  const r = upgradeTier(world, keys);
  view.dirty = true; renderUI();
  toast(r.changed ? `Upgraded ${r.changed} pieces (${Object.entries(r.byPair).map(([k, n]) => `${k} ×${n}`).join(', ')}) · cost 0 · undoable` : 'Already top tier (iron)');
}
let lastRoomCount = 0;
function roomToast() {
  const rooms = detectRooms(world), total = rooms.reduce((a, r) => a + r.count, 0);
  if (total > lastRoomCount && rooms.length) toast(`Room complete: ${roomSummary(rooms)}`);
  lastRoomCount = total;
}
function cycleFloor(d) {
  const levels = [null, 0, 1, 2, 3];
  S.floor = levels[(levels.indexOf(S.floor) + d + levels.length) % levels.length];
  view.setFloor(S.floor); lastKey = '';
  toast(S.floor == null ? 'All floors visible' : `Floor ${S.floor + 1} and below`);
  renderUI();
}
function snapCamera() {
  const b = boundsOf(world); if (!b) return toast('Nothing built', true);
  cam.t.set((b.x0 + b.x1) / 2, Math.min(3, (b.y0 + b.y1) / 2), (b.z0 + b.z1) / 2);
  cam.dist = clampDist(Math.max(b.x1 - b.x0, b.z1 - b.z0) * 1.4 + 6);
  camVel.yaw = camVel.pitch = camVel.dist = 0;
  toast('Camera snapped to building');
}
function toggleIntegrity() { view.setIntegrity(!view.integrity); if (view.integrity && elec.overlay) elec.setOverlay(false); renderUI(); }
function renderPop() {
  const el = $('pop'); el.hidden = !ui.pop; el.classList.toggle('left', ui.pop === 'view');
  if (ui.pop) el.innerHTML = POPS[ui.pop]();
  $('viewBtn').setAttribute('aria-expanded', ui.pop === 'view'); $('menuBtn').setAttribute('aria-expanded', !!ui.pop && ui.pop !== 'view');
}
$('pop').addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (b) { MENU[b.dataset.m](); renderUI(); } });
$('viewBtn').onclick = () => { ui.pop = ui.pop === 'view' ? null : 'view'; renderPop(); };
$('menuBtn').onclick = () => { ui.pop = ui.pop && ui.pop !== 'view' ? null : 'menu'; renderPop(); };
document.addEventListener('pointerdown', e => { if (ui.pop && !e.target.closest('#pop, #viewBtn, #menuBtn')) { ui.pop = null; renderPop(); } });
for (const [id, ic] of [['undo', 'undo'], ['redo', 'redo'], ['copyBtn', 'dropper'], ['rot', 'rotate'], ['fpBtn', 'person'], ['pawnBtn', 'worker'], ['viewBtn', 'eye'], ['menuBtn', 'menu'], ['fold', 'fold']]) $(id).innerHTML = icon(ic);
$('undo').onclick = undo; $('redo').onclick = redo; $('rot').onclick = () => rotate(1); $('copyBtn').onclick = () => setSampling(!sampling);
$('cut').onclick = cycleCut; $('fpBtn').onclick = toggleFP; $('pawnBtn').onclick = togglePawn;
$('save').onclick = save; $('exportBtn').onclick = () => openExport(!EX.open);
$('pawnSpd').onclick = () => { S.pawnSpeed = { 1: 3, 3: 10, 10: 1 }[S.pawnSpeed]; pawn.timeScale = S.pawnSpeed; renderUI(); };
$('pawnStop').onclick = () => { pawn.cancel(); toast('Jobs cleared'); renderUI(); };

function renderStats() {
  const st = world.stats();
  $('cost').textContent = st.cost.toLocaleString();
  const b = $('budget');
  if (b) { b.textContent = st.propCount ? `Props ${st.propTris.toLocaleString()} tris` : ''; b.style.color = st.propTris > 5000 ? '#e5534b' : ''; }
  $('exportBtn').setAttribute('aria-pressed', EX.open);
  if (ui.pop === 'stats') renderPop();
}
function renderUI() {
  const press = (id, on) => $(id).setAttribute('aria-pressed', !!on);
  $('undo').disabled = !world.undoStack.length; $('redo').disabled = !world.redoStack.length;
  press('copyBtn', sampling); press('fpBtn', S.fp); press('pawnBtn', S.pawn); press('cut', S.cut !== 'up');
  $('cut').innerHTML = icon({ up: 'wallsup', cut: 'wallscut', down: 'wallsdown' }[S.cut]);
  $('cut').title = `${{ up: 'Walls up', cut: 'Cutaway', down: 'Walls down' }[S.cut]} (K)`; $('cut').setAttribute('aria-label', $('cut').title);
  $('pawnSpd').hidden = $('pawnStop').hidden = !(S.pawn || pawn.busy); $('pawnSpd').textContent = `${S.pawnSpeed}×`; $('pawnStop').disabled = !pawn.busy;
  const tabs = TABS[ui.cat] || [];
  $('cats').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', !ui.q && b.dataset.c === ui.cat));
  $('tabs').innerHTML = tabs.map(t => `<button data-t="${t}" aria-pressed="${!ui.q && t === ui.tab}">${t}</button>`).join('');
  $('catalog').classList.toggle('folded', ui.fold);
  $('fold').setAttribute('aria-expanded', !ui.fold); $('fold').title = ui.fold ? 'Open the catalog' : 'Fold the catalog away'; $('fold').setAttribute('aria-label', $('fold').title);
  renderTiles();
  $('opts').innerHTML = optionsHtml();
  renderPop(); renderStats(); lastKey = ''; layout();
}
/** Keeps the side panels between the top bar and the catalog, and fades the edges that scroll. */
function layout() {
  const st = document.documentElement.style;
  st.setProperty('--top-h', Math.ceil(document.querySelector('.top').getBoundingClientRect().bottom) + 'px');
  st.setProperty('--dock-h', Math.ceil(document.querySelector('.dock').getBoundingClientRect().height) + 'px');
  document.querySelectorAll('.dock .scr').forEach(fadeEdges);
}
function fadeEdges(el) {
  el.classList.toggle('more-l', el.scrollLeft > 2);
  el.classList.toggle('more-r', el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  el.classList.toggle('more-b', el.scrollTop + el.clientHeight < el.scrollHeight - 2);
}
document.querySelectorAll('.dock .scr').forEach(el => el.addEventListener('scroll', () => fadeEdges(el), { passive: true }));
{ const ro = new ResizeObserver(layout); ro.observe(document.querySelector('.top')); ro.observe(document.querySelector('.dock')); }
// ---------- first person ----------
const isTouch = matchMedia('(pointer: coarse)').matches;
function toggleFP() {
  S.fp = !S.fp;
  if (S.fp) {
    player.pos.x = cam.t.x; player.pos.z = cam.t.z; player.pos.y = world.terrain.heightAt(cam.t.x, cam.t.z) + 0.1; player.vel.y = 0; player.unstick();
    fp.yaw = cam.yaw; fp.pitch = -0.12; fp.cutWas = S.cut; S.cut = 'up'; camera.near = 0.05; camera.updateProjectionMatrix();
    toast(isTouch ? 'First person: left pad moves, drag to look, tap to build' : 'First person: click to look around · Esc frees the mouse · F to leave');
  } else {
    try { document.exitPointerLock?.(); } catch {}
    cam.t.set(player.pos.x, player.pos.y + 1.2, player.pos.z); cam.yaw = fp.yaw; S.cut = fp.cutWas || 'up'; camera.near = 0.1; camera.updateProjectionMatrix();
  }
  $('xhair').hidden = !S.fp; $('fptouch').hidden = !(S.fp && isTouch); held.visible = S.fp; ui.fold = S.fp; lastKey = '';
  renderUI();
}
const locked = () => document.pointerLockElement === canvas;
function lockPointer() { try { const r = canvas.requestPointerLock?.(); r?.catch?.(() => { fp.lockFailed = true; }); } catch { fp.lockFailed = true; } }
const centre = () => [innerWidth / 2, innerHeight / 2];
document.addEventListener('pointerlockerror', () => { fp.lockFailed = true; toast('Mouse capture is blocked here: hold right-drag to look', true); });
function togglePawn() { S.pawn = !S.pawn; toast(S.pawn ? 'Pawn build on: the worker builds what you place' : 'Pawn build off: placing is instant'); renderUI(); }
const HINT = { electric: 'Drag along a floor, wall or ceiling to run wire · R uses a device · U shows power', piece: 'Click to place a Valheim piece. Tab cycles snap mode; Z / X picks the ghost corner (Shift = free)', terrain: 'Drag on the ground to sculpt; Shift lowers while raising', wall: 'Drag between grid points to draw a wall', room: 'Drag a rectangle to build a floored room', block: 'Click a face to stamp blocks', carve: 'Click blocks to carve them out, or a decoration to remove it', replace: 'Click blocks to swap their material', paint: 'Click to paint, Shift-click to paint a whole surface', decor: 'Click a floor, wall, ceiling or tabletop', strike: 'Click a block to damage it', repair: 'Click a damaged block to repair it', interior: 'Click open ground to generate a building with rooms, doors, furniture and game markers' };
function setTool(t) { sampling = false; S.tool = t; drag = null; elec.ghostWires(null); view.footprintAt(null); view.ghostCells(null); view.ghostDecorAt(null); view.ghostPieceAt(null); view.brushAt(null); ui.q = $('q').value = ''; showActive(); renderUI(); status(HINT[t]); }
const cycleSnap = () => { S.snap = SNAPS[(SNAPS.findIndex(x => x[0] === S.snap) + 1) % SNAPS.length][0]; lastKey = ''; renderUI(); toast(SNAPS.find(x => x[0] === S.snap)[1]); };
const cycleCorner = d => { const n = world.pieceDefs[S.piece].snaps.length; S.corner = (S.corner + d + n) % n; if (S.snap !== 'point') S.snap = 'point'; lastKey = ''; renderUI(); };
const rotate = d => { if (S.tool === 'piece') S.yaw = (S.yaw + d * Math.PI / 8 + Math.PI * 2) % (Math.PI * 2); else S.r = (S.r + d + 4) % 4; lastKey = ''; };
const EL_HINT = { wire: HINT.electric, wired: 'Click a wall or block to run cable inside it · Shift = whole wall · Ctrl = strip', device: 'Click a floor, wall or ceiling to place the device', use: 'Click a switch, breaker, button, generator or light to use it' };
function setElMode(m) { S.el.mode = m; drag = null; elec.ghostWires(null); showActive(); renderUI(); status(EL_HINT[m]); }
function togglePower() { elec.setOverlay(!elec.overlay); if (elec.overlay && view.integrity) view.setIntegrity(false); toast(elec.overlay ? 'Power view: cyan live · amber brownout · red dead · grey idle or off' : 'Power view off'); renderUI(); }
const netText = n => (n ? ` · network ${Math.round(n.supply)}/${Math.round(n.demand)} W ${n.status}` : '');
function deviceInfo(id) { const d = world.decor.get(id); return `${world.decorDefs[d.type].name} · ${grid.describe(id)}${netText(grid.netOf(id))}`; }
function useDevice(id) {
  const r = grid.toggle(id); if (r == null) return toast('Nothing to switch on that', true);
  toast(`${world.decorDefs[world.decor.get(id).type].name}: ${r}`); renderStats(); lastKey = '';
}
const dragTool = () => !EX.pick && !BP.pick && !BP.stamp && !sampling && (S.tool === 'wall' || S.tool === 'room' || (S.tool === 'electric' && S.el.mode === 'wire') || (mods.alt && (S.tool === 'decor' || S.tool === 'piece')));
/** Removes the wire in front of the face the user points at, if any. */
function removeWireAt(h) { const t = h && !h.decorId && target(h); if (t && world.wires.has(K(...t))) { world.removeWires([t]); return true; } return false; }
/** Removes whatever the user points at: a wire (Electric tool), a decoration, or one block, wall or piece. */
function removeAt(h) {
  if (S.tool === 'electric' && removeWireAt(h)) return;
  if (h?.decorId != null) world.removeDecor(h.decorId); else if (h && !h.ground) world.carve([h.piece || h.edge || h.cell]);
}
/** Eyedropper armed by the Copy part button or T: the next click copies instead of building. */
function setSampling(on) {
  if (on && EX.pick) { EX.pick = false; renderExport(); }
  sampling = on; drag = null; touchDrag = false; view.ghostCells(null); elec.ghostWires(null); renderUI();
  status(on ? 'Click a part to copy it' : HINT[S.tool]);
}
/** Eyedropper: selects the tool, part, material and rotation that made what the user points at.
    Paint copies only the colour and Replace only the material, so both stay the active tool. */
function sampleAt(h) {
  if (S.tool === 'electric' && h && h.decorId == null && world.wires.has(K(...target(h)))) { sampling = false; setElMode('wire'); return toast('Copied wire'); }
  const roofHit = h?.point && (world.roofs || []).find(r => h.point.x >= r.x0 && h.point.x <= r.x1 && h.point.z >= r.z0 && h.point.z <= r.z1 && h.point.y >= r.y - 1);
  if (roofHit && h.point.y >= roofHit.y - 0.5) {
    S.roofPitch = roofHit.pitch; sampling = false; renderUI();
    return toast(`Copied ${roofHit.kind} roof ${roofHit.pitch}° · Menu → ${roofHit.kind === 'hip' ? 'Hip' : 'Gable'} roof`);
  }
  if (!h || (h.ground && h.decorId == null)) return toast('Point at a part to copy it', true);
  if (h.decorId != null) {
    const d = world.decor.get(h.decorId), def = world.decorDefs[d.type];
    if (def.rule !== 'wall') S.r = d.r; // wall decor takes its direction from the wall
    if (def.elec) { S.el.mode = 'device'; S.el.dev = d.type; setTool('electric'); status(EL_HINT.device); }
    else { S.decor = d.type; setTool('decor'); }
    return toast(`Copied ${def.name}`);
  }
  const c = world.node(keyOf(h.piece || h.edge || h.cell)), mat = world.mats[c.m].name;
  if (S.tool === 'paint' && !h.piece) {
    S.paint = (h.edge ? (wallSide(h) ? c.p1 : c.p0) : c.p) || null; setTool('paint');
    return toast(S.paint ? 'Copied paint colour' : 'Copied bare material: clears paint');
  }
  S.mat = c.m;
  if (S.tool === 'replace') { setTool('replace'); return toast(`Copied ${mat}`); }
  if (h.piece) { S.piece = c.defId; S.yaw = c.yaw; S.corner = 0; setTool('piece'); return toast(`Copied ${world.pieceDefs[c.defId].name} · ${mat}`); }
  if (h.edge) { S.thin = true; setTool(S.tool === 'room' ? 'room' : 'wall'); return toast(`Copied ${mat} wall`); }
  setTool('block'); toast(`Copied ${mat} block`);
}
function syncVines() { view.setVines(S.vines); }
function toggleVines() { S.vines.on = !S.vines.on; syncVines(); renderUI(); if (EX.open) renderExport(); toast(S.vines.on ? 'Vines shown (as the game grows them)' : 'Vines hidden'); }
function cycleCut() { S.cut = { up: 'cut', cut: 'down', down: 'up' }[S.cut]; renderUI(); }
function undo() { if (world.undo()) toast('Undone'); renderUI(); }
function redo() { if (world.redo()) toast('Redone'); renderUI(); }
world.on('change', e => {
  renderStats();
  if (e.terrain?.size || e.terrainAll) placeTrees();
  if (e.collapsed?.length) toast(`${e.collapsed.length} piece${e.collapsed.length > 1 ? 's' : ''} collapsed${e.fell?.length ? ` · ${e.fell.length} item${e.fell.length > 1 ? 's' : ''} fell` : ''}`, true);
  else if (e.fell?.length) toast(`${e.fell.length} item${e.fell.length > 1 ? 's' : ''} fell`, true);
  const u = $('undo'), r = $('redo'); if (u) { u.disabled = !world.undoStack.length; r.disabled = !world.redoStack.length; }
  lastKey = '';
});

world.on('power', e => {
  for (const t of e.tripped || []) toast(`Breaker tripped: ${Math.round(t.load)} W over its ${t.rating} W rating`, true);
  renderStats(); lastKey = '';
});

// ---------- lighting panel ----------
const LT = ['sun', 'ambient', 'exposure', 'lampPower', 'fog'];
function renderLight() {
  if (S.light && EX.open) { EX.open = false; EX.pick = false; view.footprintAt(null); $('export').hidden = true; renderStats(); }
  const o = rig.o; $('light').hidden = !S.light;
  $('lt-time').value = o.time; $('lt-cycle').checked = o.cycle; $('lt-speed').value = o.minutesPerDay;
  for (const k of LT) { $('lt-' + k).value = o[k]; $('lo-' + k).textContent = (+o[k]).toFixed(2); }
  $('lt-lamps').value = o.lamps; $('lt-shadows').value = o.shadows; $('lt-shadowSize').value = o.shadowSize;
  $('lt-filmic').checked = o.filmic; $('lt-stars').checked = o.stars;
}
$('lt-x').onclick = () => { S.light = false; renderLight(); renderUI(); };
$('lt-time').oninput = e => rig.set({ time: +e.target.value, cycle: false }) && ($('lt-cycle').checked = false);
$('lt-cycle').onchange = e => rig.set({ cycle: e.target.checked });
$('lt-speed').onchange = e => rig.set({ minutesPerDay: +e.target.value });
for (const k of LT) $('lt-' + k).oninput = e => { rig.set({ [k]: +e.target.value }); $('lo-' + k).textContent = (+e.target.value).toFixed(2); };
$('lt-lamps').onchange = e => rig.set({ lamps: +e.target.value });
$('lt-shadows').onchange = e => rig.set({ shadows: e.target.value });
$('lt-shadowSize').onchange = e => rig.set({ shadowSize: +e.target.value });
$('lt-filmic').onchange = e => rig.set({ filmic: e.target.checked });
$('lt-stars').onchange = e => rig.set({ stars: e.target.checked });
document.querySelectorAll('#light .presets button').forEach(b => b.onclick = () => { rig.set({ time: +b.dataset.t, cycle: false }); renderLight(); });

// ---------- export a building file (for Iron Sparrow's grid wards) ----------
const EX = { open: false, pick: false, keys: null, name: 'My building', front: 'auto', districts: new Set(), weight: 1 };
const FRONT_LABEL = { auto: 'Auto (find the door)', '-z': 'North (−z)', '+z': 'South (+z)', '-x': 'West (−x)', '+x': 'East (+x)' };
const exKeys = () => (EX.keys && EX.keys.size ? EX.keys : null);
function exFront() {
  if (EX.front !== 'auto') return EX.front;
  return guessFront(extractStructure(world, exKeys())) || '-z';
}
function exHighlight() {
  const b = EX.open ? boundsOf(world, exKeys()) : null;
  view.footprintAt(b && { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, y: b.y0 }, EX.keys ? '#ffd166' : '#5fe0cc');
}
function openExport(on) {
  EX.open = on; EX.pick = false; lastKey = '';
  if (on && S.light) { S.light = false; renderLight(); renderUI(); }
  renderExport(); renderStats(); exHighlight();
}
function renderExport() {
  const el = $('export'); el.hidden = !EX.open;
  el.classList.toggle('picking', EX.pick);
  if (!EX.open) return;
  el.innerHTML = `<div class="lh"><b>Export building</b><button id="ex-x" aria-label="Close export">✕</button></div>
  <div class="presets two-b">${btn('ex-all', 'Whole world', !EX.keys && !EX.pick)}${btn('ex-pick', EX.pick ? 'Click a building…' : 'Pick a building', EX.pick || !!EX.keys)}</div>
  <div class="ex-sum" id="ex-sum"></div>
  <div class="ex-act"><button id="ex-test">Test in Iron Sparrow</button>
  <button id="ex-go">Download ${esc(buildingFileName(EX.name))}</button></div>
  <label>Name<input id="ex-name" value="${esc(EX.name)}" maxlength="60" autocomplete="off"></label>
  <label>Door side (faces the street)<select id="ex-front">${Object.entries(FRONT_LABEL).map(([v, l]) => `<option value="${v}"${EX.front === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
  <div><div>Districts <span class="dim">(none ticked: anywhere)</span></div><div class="chks ex-d">${DISTRICTS.map(d => `<label class="chk"><input type="checkbox" data-d="${d}"${EX.districts.has(d) ? ' checked' : ''}> ${d[0].toUpperCase() + d.slice(1)}</label>`).join('')}</div></div>
  <label>Pick weight <output>${EX.weight}</output><input type="range" id="ex-weight" min="0.25" max="4" step="0.25" value="${EX.weight}"></label>
  <label>Vines <span class="dim">(how overgrown the game grows it)</span><select id="ex-vines">${Object.entries(VINE_LEVELS).sort((a, b) => a[0] - b[0]).map(([v, l]) => `<option value="${v}"${S.vines.level === +v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
  <div class="presets two-b">${btn('ex-vshow', S.vines.on ? 'Hide vines' : 'Show vines', S.vines.on)}${btn('ex-vseed', 'Reroll vines')}</div>`;
  $('ex-x').onclick = () => openExport(false);
  $('ex-all').onclick = () => { EX.keys = null; EX.pick = false; lastKey = ''; renderExport(); exHighlight(); };
  $('ex-pick').onclick = () => { EX.pick = true; lastKey = ''; renderExport(); status('Click a block, wall or piece of the building to export'); };
  $('ex-name').oninput = e => { EX.name = e.target.value; $('ex-go').textContent = 'Download ' + buildingFileName(EX.name); };
  $('ex-front').onchange = e => { EX.front = e.target.value; renderExport(); };
  el.querySelectorAll('.ex-d input').forEach(c => c.onchange = () => { c.checked ? EX.districts.add(c.dataset.d) : EX.districts.delete(c.dataset.d); });
  $('ex-weight').oninput = e => { EX.weight = +e.target.value; e.target.previousSibling.textContent = EX.weight; };
  $('ex-vines').onchange = e => { S.vines.level = +e.target.value; if (!S.vines.on && S.vines.level > 0) S.vines.on = true; syncVines(); renderUI(); renderExport(); };
  $('ex-vshow').onclick = toggleVines;
  $('ex-vseed').onclick = () => { S.vines.seed = (S.vines.seed * 48271 + 11) % 2147483647; S.vines.on = true; syncVines(); renderUI(); renderExport(); };
  $('ex-go').onclick = downloadBuilding;
  $('ex-test').onclick = testInGame;
  exSummary();
}
/** Counts and the size the game will read; cheap enough to refresh on every world change. */
function exSummary() {
  const el = $('ex-sum'); if (!el) return;
  const keys = exKeys(), m = measureSave(world, keys, exFront());
  const counts = keys ? [...keys].reduce((a, k) => (typeof k === 'string' ? a.p++ : k < 0 ? a.w++ : a.c++, a), { c: 0, w: 0, p: 0 }) : { c: world.cells.size, w: world.walls.size, p: world.pieces.size };
  const size = m ? `${m.tw}×${m.td} tiles · ${m.floors} floor${m.floors > 1 ? 's' : ''} · ${m.w.toFixed(1)}×${m.d.toFixed(1)}×${m.h.toFixed(1)} m` : 'Nothing to export yet';
  const auto = $('ex-front')?.options[0]; if (auto) auto.textContent = `Auto: ${FRONT_LABEL[exFront()]}`;
  el.innerHTML = `${keys ? 'Picked' : 'Everything'}: <b>${counts.c}</b> blocks · <b>${counts.w}</b> walls · <b>${counts.p}</b> pieces<br>${esc(size)}`;
  $('ex-go').disabled = $('ex-test').disabled = !m;
}
function exportPickAt(h) {
  if (!h || h.ground) return toast('Click a block, wall or piece', true);
  // furniture stands for the building it hangs on (a mug on a table: the table's floor)
  let d = h.decorId != null ? world.decor.get(h.decorId) : null; while (d?.host?.decor != null) d = world.decor.get(d.host.decor);
  const at = h.decorId != null ? d?.host?.cells?.[0] : keyOf(h.piece || h.edge || h.cell);
  if (at == null) return toast('That stands on the ground. Click a block, wall or piece', true);
  const keys = connectedStructure(world, at);
  if (!keys.size) return toast('Nothing there to export', true);
  EX.keys = keys; EX.pick = false; lastKey = '';
  renderExport(); exHighlight(); toast(`Picked ${keys.size} parts`);
}
/** The building file for the export panel's settings, or null (with a toast) when something is off. */
function exportFile() {
  try {
    return toBuildingFile(world, { name: EX.name, districts: [...EX.districts], front: EX.front === 'auto' ? null : EX.front, weight: EX.weight, vines: S.vines.level, keys: exKeys(),
      fittings: ids => bakeFittings({ THREE, view, ids, lit: id => grid.lit(id) }) });
  } catch (err) { toast(err.message, true); return null; }
}
function downloadBuilding() {
  const file = exportFile(); if (!file) return;
  const name = buildingFileName(file.name), url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Exported ' + name);
}
/* Test in Iron Sparrow: opens the game in its own tab with ?building=1. The game says it is ready, gets
   the building file by postMessage and starts you at its door. Pressing it again reloads the same tab with
   the current build. ?game=http://localhost:5173/ points the sandbox at a local copy of the game. */
const GAME_URL = (() => {
  const own = 'https://greiye.github.io/DroneGame/';
  try { const u = new URL(new URLSearchParams(location.search).get('game')); return ['localhost', '127.0.0.1'].includes(u.hostname) ? u.href : own; } catch { return own; }
})();
let gameTest = null; // { win, file, timer }
function testInGame() {
  const file = exportFile(); if (!file) return;
  const url = new URL(GAME_URL); url.searchParams.set('building', '1');
  const win = window.open(url.href, 'iron-sparrow-test');
  if (!win) return toast('The browser blocked the game tab. Allow pop-ups here, or download the file and pick it in the game: Test a building', true);
  clearTimeout(gameTest?.timer);
  gameTest = { win, file, timer: setTimeout(() => { gameTest = null; toast('Iron Sparrow did not answer. Download the file and pick it in the game: Test a building', true); }, 60000) };
  toast('Opening Iron Sparrow…');
}
addEventListener('message', e => {
  if (!gameTest || e.source !== gameTest.win || e.origin !== new URL(GAME_URL).origin || e.data?.type !== 'iron-sparrow:ready') return;
  gameTest.win.postMessage({ type: 'iron-sparrow:building', file: gameTest.file }, e.origin);
  clearTimeout(gameTest.timer); gameTest = null;
  toast('Sent to Iron Sparrow');
});
world.on('change', () => { if (EX.keys) for (const k of EX.keys) if (!world.has(k)) EX.keys.delete(k); if (EX.open) { exSummary(); exHighlight(); } });

// ---------- persistence ----------
const KEY = 'hybrid-build-save';
function save() { try { localStorage.setItem(KEY, JSON.stringify(world.serialize())); toast('Saved'); } catch { toast('Saving is unavailable here', true); } }
function load() { let d = null; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {} if (!d) return toast('No save found', true); world.load(d); view.setMarkers(world.markers, S.gen.markers); renderUI(); toast('Loaded'); }
let resetArm = 0;
function resetClick() { if (!resetArm) { resetArm = 1; toast('Tap Reset again to confirm'); setTimeout(() => resetArm = 0, 2500); return; } resetArm = 0; pawn.cancel(); world.terrain.h.fill(0); world.terrain.layer.fill(0); world.load({}); buildSeed(world); world.load(world.serialize()); view.setMarkers([], S.gen.markers); renderUI(); toast('World reset'); }
let yardArm = 0;
function yardClick() { if (!yardArm) { yardArm = 1; toast('This replaces the world. Tap Parkour yard again to confirm'); setTimeout(() => yardArm = 0, 2500); return; } yardArm = 0; pawn.cancel(); world.terrain.h.fill(0); world.terrain.layer.fill(0); world.terrain.version++; world.load({}); buildParkourYard(world); world.load(world.serialize()); view.setMarkers(world.markers, S.gen.markers); renderUI(); toast('Parkour yard loaded'); }

// ---------- camera ----------
function updateCam() {
  if (S.fp) { const e = player.eye; camera.position.set(e.x, e.y, e.z); camera.rotation.set(fp.pitch, fp.yaw, 0, 'YXZ'); return; }
  const cp = Math.cos(cam.pitch);
  camera.position.set(cam.t.x + cam.dist * cp * Math.sin(cam.yaw), cam.t.y + cam.dist * Math.sin(cam.pitch), cam.t.z + cam.dist * cp * Math.cos(cam.yaw));
  camera.lookAt(cam.t);
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { resize(); layout(); });
function pan(rx, fz) { const f = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)), r = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)); cam.t.addScaledVector(r, rx).addScaledVector(f, fz); }

// ---------- picking ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function setRay(x, y) { const r = canvas.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
function pick(x, y) {
  const h = pickRaw(x, y);
  return S.fp && h && h.t > fp.reach ? null : h;
}
function pickRaw(x, y) {
  setRay(x, y);
  const o = ray.ray.origin, d = ray.ray.direction;
  // skip cells hidden by cutaway: march past them
  let h = world.raycast(o, d), guard = 0;
  const hk = h => h.key ?? K(...h.cell);
  while (h && !h.ground && guard++ < 40 && view.hiddenAt(...world.centre(hk(h)))) {
    const t = h.t + 0.001, o2 = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
    const sub = rayPast(o2, d, hk(h)); if (!sub) { h = null; break; } h = { ...sub, t: sub.t + t };
  }
  const dh = view.pickDecor(ray), ph = view.pickPiece(ray);
  if (dh && (!h || dh.t < h.t) && (!ph || dh.t <= ph.t)) return { decorId: dh.decorId, point: dh.point, t: dh.t, cell: h?.cell || [0, -1, 0], normal: [0, 1, 0] };
  if (ph && (!h || ph.t < h.t)) {
    // piece face: snap the normal to an axis so block/decor targeting works on pieces too
    const n = ph.normal, ax = [0, 1, 2].reduce((m, i) => Math.abs(n[i]) > Math.abs(n[m]) ? i : m, 0), ni = [0, 0, 0]; ni[ax] = Math.sign(n[ax]);
    const front = [0, 1, 2].map(i => Math.floor((ph.point[['x', 'y', 'z'][i]] + ni[i] * 0.01) / CELL));
    return { piece: ph.piece, key: ph.piece, point: ph.point, t: ph.t, normal: ni, cell: front.map((v, i) => v - ni[i]) };
  }
  return h;
}
function rayPast(o, d, k) {
  // temporarily treat the hidden cell / wall as empty
  const map = typeof k === 'string' ? world.pieces : k < 0 ? world.walls : world.cells, c = map.get(k); map.delete(k);
  const r = world.raycast(o, d); map.set(k, c); return r;
}
/** Cell on the plane of a wire run: the face plane through `start` with normal n. */
function planeFace(x, y, start, n) {
  setRay(x, y);
  const o = ray.ray.origin.toArray(), d = ray.ray.direction.toArray(), i = n.findIndex(v => v !== 0), pv = (start[i] + 0.5) * CELL;
  if (Math.abs(d[i]) < 1e-4) return null;
  const t = (pv - o[i]) / d[i]; if (t < 0) return null;
  return [0, 1, 2].map(j => (j === i ? start[i] : Math.floor((o[j] + d[j] * t) / CELL)));
}
function planeVertex(x, y, cy) {
  setRay(x, y);
  const o = ray.ray.origin, d = ray.ray.direction, py = cy * CELL;
  if (Math.abs(d.y) < 1e-4) return null;
  const t = (py - o.y) / d.y; if (t < 0) return null;
  return [Math.round((o.x + d.x * t) / CELL), cy, Math.round((o.z + d.z * t) / CELL)];
}
const edgeWalls = () => S.thin; // Sims-style edge walls vs Enshrouded block walls
const stampWH = () => { const [sx, sy, sz] = world.stamps[S.stamp].size; return [Math.max(sx, sz), sy]; };
const wallSide = h => (h.normal[0] + h.normal[2] > 0 ? 1 : 0);
function floodEdges(e) {
  const k0 = keyOf(e), s0 = world.walls.get(k0); if (!s0) return [];
  const out = [], seen = new Set([k0]), q = [e];
  while (q.length && out.length < 4000) {
    const c = q.pop(); out.push(c);
    for (const n of c[3] === 0 ? [[c[0] + 1, c[1], c[2], 0], [c[0] - 1, c[1], c[2], 0], [c[0], c[1] + 1, c[2], 0], [c[0], c[1] - 1, c[2], 0]] : [[c[0], c[1], c[2] + 1, 1], [c[0], c[1], c[2] - 1, 1], [c[0], c[1] + 1, c[2], 1], [c[0], c[1] - 1, c[2], 1]]) {
      const k = keyOf(n), v = world.walls.get(k); if (!v || seen.has(k) || v.m !== s0.m) continue; seen.add(k); q.push(n);
    }
  }
  return out;
}
const target = h => h && [h.cell[0] + h.normal[0], h.cell[1] + h.normal[1], h.cell[2] + h.normal[2]];
function planeCell(x, y, cy) {
  setRay(x, y);
  const o = ray.ray.origin, d = ray.ray.direction, py = cy * CELL + CELL / 2;
  if (Math.abs(d.y) < 1e-4) return null;
  const t = (py - o.y) / d.y; if (t < 0) return null;
  return [Math.floor((o.x + d.x * t) / CELL), cy, Math.floor((o.z + d.z * t) / CELL)];
}
const faceR = h => (h && h.normal[0] !== 0 ? 1 : 0);

// ---------- tool logic ----------
let drag = null, sampling = false, lastKey = '', lastPrev = null, mods = { shift: false, ctrl: false, alt: false };
function flood(start) {
  const s = world.cells.get(K(...start)); if (!s) return [];
  const out = [], seen = new Set([K(...start)]), q = [start];
  while (q.length && out.length < 6000) {
    const c = q.pop(); out.push(c);
    for (const [dx, dy, dz] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]) {
      const n = [c[0] + dx, c[1] + dy, c[2] + dz], k = K(...n), v = world.cells.get(k);
      if (!v || seen.has(k) || v.m !== s.m || v.p !== s.p) continue; seen.add(k); q.push(n);
    }
  }
  return out;
}
function stampAt(h, offset) {
  const at = offset ? target(h) : h.cell;
  return world.stampCells(S.stamp, at, (faceR(h) + S.r) % 4);
}
/** Zoop row positions between drag start/end hits, spaced by footprint. */
function zoopPositions() {
  if (!drag?.zoop || !drag.endPoint) return [];
  const a = drag.startPoint, b = drag.endPoint;
  const spacing = S.tool === 'decor'
    ? Math.max(...(world.decorDefs[S.decor].fp || [1, 1])) * CELL
    : Math.max(world.pieceDefs[S.piece].size[0], 0.5);
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  const n = Math.min(64, Math.floor(len / spacing) + 1), out = [];
  for (let i = 0; i < n; i++) out.push({ x: a.x + (len ? dx / len * spacing * i : 0), y: a.y, z: a.z + (len ? dz / len * spacing * i : 0) });
  return out;
}
function preview(x, y) {
  const h = pick(x, y);
  const fine = h && (h.decorId != null || S.tool === 'piece' || S.tool === 'terrain');
  const key = [sampling, S.tool, S.mat, S.stamp, S.decor, S.piece, S.snap, S.corner, S.yaw, S.r, S.h, S.paint, S.thin, S.terr.op, S.terr.size, mods.shift, mods.ctrl, drag && drag.end?.join(), h && (h.decorId ?? (h.key ?? '') + h.cell.join() + h.normal.join()), fine && h.point && [h.point.x.toFixed(2), h.point.y.toFixed(2), h.point.z.toFixed(2)].join()].join('|');
  if (key === lastKey) return lastPrev;
  lastKey = key;
  if (EX.pick) { view.ghostCells(null); view.ghostDecorAt(null); view.ghostPieceAt(null); view.cursorAt(null); view.brushAt(null); status(h && !h.ground ? 'Click to pick this building for export' : 'Point at a block, wall or piece of the building', !(h && !h.ground)); return lastPrev = { h }; }
  if (BP.pick) { view.ghostCells(null); view.ghostDecorAt(null); view.ghostPieceAt(null); status(h && !h.ground ? 'Click to copy this building as a blueprint' : 'Point at a building to copy', !(h && !h.ground)); return lastPrev = { h }; }
  if (BP.stamp && BP.data) {
    view.ghostCells(null); view.ghostDecorAt(null); view.ghostPieceAt(null);
    if (h?.point) { const f = blueprintFootprint(BP.data, Math.floor(h.point.x / CELL), Math.floor(h.point.z / CELL), BP.rot);
      view.footprintAt({ x0: f.x0 * CELL, z0: f.z0 * CELL, x1: f.x1 * CELL, z1: f.z1 * CELL, y: 0 }, '#ffd166');
      status(`Stamp ${BP.data.name} · ${f.x1 - f.x0}×${f.z1 - f.z0} cells · rotated ${BP.rot * 90}° · Q/E rotates`); }
    else status('Click ground to stamp the blueprint');
    return lastPrev = { h };
  }
  view.ghostCells(null); view.ghostDecorAt(null); view.ghostPieceAt(null); view.cursorAt(null); view.brushAt(null); elec.ghostWires(null);
  if (sampling) {
    const part = h && !h.ground && h.decorId == null && !h.piece;
    if (part) view.ghostCells([h.edge || h.cell], '#7cf0d0');
    status(h?.decorId != null ? `Copy ${world.decorDefs[world.decor.get(h.decorId).type].name}` : h?.piece ? `Copy ${world.pieceDefs[world.node(h.piece).defId].name}` : part ? `Copy ${world.mats[world.node(keyOf(h.edge || h.cell)).m].name} ${h.edge ? 'wall' : 'block'}` : 'Click a part to copy it');
    return lastPrev = { h };
  }
  const P = { h };
  const tl = S.tool, mat = world.mats[S.mat];
  if (drag?.zoop) {
    const pts = zoopPositions(); P.zoop = pts;
    view.ghostCells(pts.map(pt => [Math.floor(pt.x / CELL), Math.floor(pt.y / CELL), Math.floor(pt.z / CELL)]), '#7cf0d0');
    status(`Zoop: ${pts.length} × ${tl === 'decor' ? world.decorDefs[S.decor].name : world.pieceDefs[S.piece].name} in a row · release to place`);
    return lastPrev = P;
  }
  if (tl === 'terrain') {
    if (!h) { status('Point at the ground'); return lastPrev = P; }
    view.brushAt(h.point.x, h.point.z, S.terr.size);
    const op = S.terr.op === 'raise' && mods.shift ? 'lower' : S.terr.op;
    status(`${TERR.find(t => t[0] === op)[1]}${op === 'paint' ? ' · ' + LAYERS[S.terr.layer].name : ''} · ${S.terr.size} m brush · ground ${world.terrain.heightAt(h.point.x, h.point.z).toFixed(2)} m`);
    return lastPrev = P;
  }
  if (tl === 'interior') {
    view.footprintAt(null);
    if (!h || !h.point) { status('Point at open ground'); return lastPrev = P; }
    const site = genSite(h.point), b = site.box;
    const blocked = world.collidesBox({ x: b.x0, y: site.ground + 0.3, z: b.z0 }, { x: b.x1, y: site.ground + S.gen.floors * 3.5 + 1, z: b.z1 });
    view.footprintAt({ ...b, y: site.ground }, blocked ? '#ff3b30' : '#5fe0cc'); P.site = blocked ? null : site;
    status(blocked ? 'Site is not clear' : `${THEMES[S.gen.theme].name} · ${S.gen.size[0] * CELL}×${S.gen.size[1] * CELL} m · ${S.gen.floors} floor${S.gen.floors > 1 ? 's' : ''} · seed ${S.gen.seed}`, blocked);
    return lastPrev = P;
  }
  if (tl === 'piece') {
    if (!h || h.decorId != null) { status('Point at the ground, a block or a piece'); return lastPrev = P; }
    const mode = mods.shift ? 'free' : S.snap;
    const pv = world.piecePreview(S.piece, S.mat, h.point, S.yaw, { snap: mode, corner: S.corner }); P.ppv = pv;
    if (pv && mode !== 'free') pv.near = world.snapPointsNear(h.point, 1.2);
    view.ghostPieceAt(pv);
    const sl = { auto: 'auto snap', point: `corner ${pv.corner + 1}/${pv.snaps.length}${pv.target ? ' → snapped' : ''}`, grid: 'grid', free: 'free' }[mode];
    status(pv.valid ? `${world.pieceDefs[S.piece].name} · ${mat.name} · ${pv.grounded ? 'grounded' : 'support ' + Math.round(pv.ratio * 100) + '%'} · cost ${pv.cost} · ${sl}${world.pieceDefs[S.piece].moves ? ' · ' + world.pieceDefs[S.piece].moves : ''}` : pv.reason, !pv.valid);
    return lastPrev = P;
  }
  if (tl === 'wall' || tl === 'room') {
    if (drag?.start) {
      const a = drag.start, b = drag.end || drag.start, ew = edgeWalls();
      const cells = tl === 'wall' ? (ew ? world.wallEdges(a, b, S.h) : world.wallCells(a, b, S.h)) : (ew ? world.roomEdges(a, b, S.h) : world.roomCells(a, b, S.h));
      P.cells = cells;
      if (tl === 'wall' && mods.ctrl) { const ex = cells.filter(c => world.has(keyOf(c))); view.ghostCells(ex, '#ff3b30'); status(`Erase ${ex.length} wall pieces`); return lastPrev = P; }
      const chk = world.checkPlace(cells, S.mat); P.chk = chk;
      view.ghostCells(chk.add.length ? cells : [], chk.valid ? supportColor(chk.ratio, false) : '#ff3b30');
      const len = ax => Math.abs(b[ax] - a[ax]) + (tl === 'wall' && ew ? 0 : 1);
      const span = tl === 'wall' ? `${Math.max(len(0), len(2)) * CELL} m` : `${len(0) * CELL} × ${len(2) * CELL} m`;
      status(chk.valid ? `${tl === 'wall' ? 'Wall' : 'Room'} ${span} · ${mat.name} · ${chk.add.length} pieces · cost ${chk.cost}` : chk.reason, !chk.valid);
    } else if (h && !h.decorId) { const t = target(h); view.cursorAt(t); status(HINT[tl]); }
    return lastPrev = P;
  }
  if (tl === 'electric') return lastPrev = previewElectric(h, P);
  if (!h) { status('Point at the ground or a block'); return lastPrev = P; }
  if (tl === 'decor') {
    const pv = world.decorPreview(S.decor, h, S.r); P.pv = pv;
    if (!pv.pos && !pv.valid) { status(pv.reason, true); return lastPrev = P; }
    if (pv?.pos) { pv.near = world.snapPointsNear(pv.pos, 1.2); pv.snapMode = 'auto'; pv.target = pv.snappedTo || null; }
    view.ghostDecorAt(pv, S.decor);
    const blockedHint = !pv.valid && S.cut !== 'up' && /^Blocked/.test(pv.reason || '')
      ? `${pv.reason} — cutaway may be hiding the blocker; K = walls up, or move/rotate (Q/E)` : pv.reason;
    status(pv.valid ? `${world.decorDefs[S.decor].name} · cost ${pv.cost}` : blockedHint, !pv.valid);
    return lastPrev = P;
  }
  if (h.decorId != null) {
    const d = world.decor.get(h.decorId), name = world.decorDefs[d.type].name;
    if (tl === 'carve' || tl === 'strike') { status(`${name} · click to remove`); }
    else status(`${name}`);
    return lastPrev = P;
  }
  if (tl === 'block') {
    const cells = stampAt(h, true), chk = world.checkPlace(cells, S.mat); P.cells = cells; P.chk = chk;
    view.ghostCells(chk.add.length ? cells : [],chk.valid ? supportColor(chk.ratio, false) : '#ff3b30');
    status(chk.valid ? `${world.stamps[S.stamp].name} · ${mat.name} · ${chk.add.length} blocks · weakest ${Math.round(chk.ratio * 100)}% · cost ${chk.cost}${world.stamps[S.stamp].moves ? ' · ' + world.stamps[S.stamp].moves : ''}` : chk.reason, !chk.valid);
    return lastPrev = P;
  }
  if (h.ground) { status('Point at a block'); view.cursorAt(target(h)); return lastPrev = P; }
  const item = h.piece || h.edge || h.cell, k = keyOf(item), c = world.node(k); if (!c) return lastPrev = P;
  const [hp, max] = world.cellHp(k);
  const info = `${world.mats[c.m].name} ${h.piece ? world.pieceDefs[c.defId].name.toLowerCase() : h.edge ? 'wall' : 'block'} · ${world.grounded(k) ? 'grounded' : 'support ' + Math.round(world.ratio(k) * 100) + '%'} · HP ${Math.round(hp)}/${max}`;
  if (h.piece) { P.cells = [h.piece]; status(`${{ carve: 'Remove', replace: 'Replace with ' + mat.name, paint: 'Pieces use their material colour', strike: 'Strike', repair: 'Repair' }[tl] || ''} · ${info}`); return lastPrev = P; }
  if (tl === 'carve' || tl === 'replace' || tl === 'paint') {
    const [ww, hh] = stampWH();
    const cells = h.edge ? (tl === 'paint' && mods.shift ? floodEdges(h.edge) : world.edgeRun(h.edge, ww, hh)) : (tl === 'paint' && mods.shift ? flood(h.cell) : stampAt(h, false));
    P.cells = cells.filter(c => world.has(keyOf(c))); P.side = h.edge ? wallSide(h) : undefined;
    view.ghostCells(P.cells, tl === 'carve' ? '#ff3b30' : tl === 'replace' ? mat.color : (S.paint || '#ffffff'));
    status(`${{ carve: 'Carve', replace: 'Replace with ' + mat.name, paint: h.edge ? 'Paint this side of' : 'Paint' }[tl]} ${P.cells.length} piece${P.cells.length === 1 ? '' : 's'} · ${info}`);
  } else { if (h.edge) view.ghostCells([h.edge], tl === 'strike' ? '#ff6b5e' : '#7cf0d0'); else view.cursorAt(h.cell, tl === 'strike' ? '#ff6b5e' : '#7cf0d0'); status(info); }
  return lastPrev = P;
}
function previewElectric(h, P) {
  const m = S.el.mode;
  if (m === 'wire') {
    if (drag?.wire) {
      const cells = world.wireLine(drag.start, drag.end, drag.n);
      if (mods.ctrl) {
        const ex = cells.filter(c => world.wires.has(K(...c))); P.erase = ex;
        elec.ghostWires(ex.map(c => ({ c, ...world.wires.get(K(...c)) })), false);
        status(`Remove ${ex.length} wire piece${ex.length === 1 ? '' : 's'}`); return P;
      }
      const pv = world.wirePreview(cells, drag.n); P.wpv = pv;
      elec.ghostWires(pv.add.length ? pv.add : cells.map(c => ({ c, n: drag.n })), pv.valid);
      status(pv.valid ? `Wire ${(cells.length * CELL).toFixed(1)} m · ${pv.add.length} new · cost ${pv.cost}` : pv.reason, !pv.valid);
      return P;
    }
    if (!h) { status('Point at a floor, wall or ceiling'); return P; }
    if (h.decorId != null) { status(grid.def(h.decorId) ? deviceInfo(h.decorId) + ' · R to use' : world.decorDefs[world.decor.get(h.decorId).type].name); return P; }
    const t = target(h), k = K(...t), have = world.wires.has(k), pv = world.wirePreview([t], h.normal);
    elec.ghostWires(have ? [{ c: t, ...world.wires.get(k) }] : pv.add.length ? pv.add : [{ c: t, n: h.normal }], have || pv.valid);
    status(have ? `Wire${netText(grid.netAtWire(k))} · drag to extend · Ctrl-drag removes` : pv.valid ? EL_HINT.wire : pv.reason, !have && !pv.valid);
    return P;
  }
  if (m === 'wired') {
    if (!h || h.ground || h.decorId != null || h.piece) { status('Point at a wall or block to run cable inside it'); return P; }
    const items = mods.shift ? (h.edge ? floodEdges(h.edge) : flood(h.cell)) : [h.edge || h.cell], k = keyOf(h.edge || h.cell);
    P.items = items; view.ghostCells(items, mods.ctrl ? '#ff3b30' : '#36d6ff');
    status(`${mods.ctrl ? 'Strip cable from' : 'Run cable inside'} ${items.length} piece${items.length > 1 ? 's' : ''}${world.node(k)?.e ? ' · wired' + netText(grid.netAtNode(k)) : ''} · Shift = whole wall · Ctrl = strip`);
    return P;
  }
  if (m === 'device') {
    if (!h) { status('Point at a floor, wall or ceiling'); return P; }
    const pv = world.decorPreview(S.el.dev, h, S.r), e = world.decorDefs[S.el.dev].elec; P.pv = pv;
    if (!pv.pos && !pv.valid) { status(pv.reason, true); return P; }
    view.ghostDecorAt(pv, S.el.dev);
    const what = e.watts ? ` · ${e.watts} W${e.type === 'load' ? ' load' : ''}` : e.rating ? ` · trips above ${e.rating} W` : '';
    status(pv.valid ? `${world.decorDefs[S.el.dev].name}${what} · cost ${pv.cost} · touch it with wire to connect` : pv.reason, !pv.valid);
    return P;
  }
  if (h?.decorId != null && grid.def(h.decorId)) { P.use = h.decorId; status(deviceInfo(h.decorId) + ' · click to use'); }
  else status(EL_HINT.use);
  return P;
}
function commitElectric(P) {
  const m = S.el.mode;
  if (m === 'wire') { if (P.wpv?.valid) (S.pawn ? pawn.enqueueWires(P.wpv) : world.placeWires(P.wpv)); else if (P.wpv) toast(P.wpv.reason, true); }
  else if (m === 'wired' && P.items) {
    if (mods.ctrl) world.setWired(P.items, false);
    else if (S.pawn) pawn.enqueueWired(P.items); else world.setWired(P.items, true);
  }
  else if (m === 'device') { if (P.pv?.valid) (S.pawn ? pawn.enqueueDecor(P.pv, world.decorDefs[S.el.dev].name) : world.placeDecor(P.pv)); else if (P.pv) toast(P.pv.reason, true); }
  else if (m === 'use' && P.use != null) useDevice(P.use);
}
function genSite(p) {
  const [W, D] = S.gen.size, x0 = Math.round(p.x / CELL) - (W >> 1), z0 = Math.round(p.z / CELL) - (D >> 1);
  const box = { x0: x0 * CELL, z0: z0 * CELL, x1: (x0 + W) * CELL, z1: (z0 + D + (S.gen.floors > 1 ? 2 : 0)) * CELL };
  return { x: x0 * CELL, z: z0 * CELL, box, ground: world.terrain.heightAt((box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2) };
}
function generateAt(site) {
  const plan = planInterior({ seed: S.gen.seed, theme: S.gen.theme, size: S.gen.size, floors: S.gen.floors, site: { x: site.x, z: site.z }, ground: site.ground });
  if (!plan) { toast('No valid layout for this seed, try another', true); return; }
  const r = buildInterior(world, plan, { pawn: S.pawn ? pawn : null, id: 'b' + S.gen.seed + '_' + Math.round(site.x) + '_' + Math.round(site.z) });
  if (!r.ok) { toast(r.reason, true); return; }
  view.setMarkers(world.markers, S.gen.markers);
  const g = plan.game;
  toast(`${g.rooms.length} rooms · ${g.doors.length} doors · ${g.spawns.length} spawns · ${g.loot.length} loot${S.pawn ? ' · queued' : ''}`);
  S.gen.seed = (Math.random() * 1e6) | 0;
}
function commit(x, y) {
  if (BP.pick) { blueprintPickAt(pick(x, y)); renderUI(); return; }
  if (BP.stamp) { blueprintStampAt(pick(x, y)); lastKey = ''; preview(x, y); return; }
  if (EX.pick) { exportPickAt(pick(x, y)); return; }
  if (sampling) { sampleAt(pick(x, y)); return; }
  lastKey = ''; const P = preview(x, y), h = P.h, tl = S.tool;
  if (tl === 'interior') { if (P.site) generateAt(P.site); else toast('Site is not clear', true); renderUI(); lastKey = ''; preview(x, y); return; }
  if (tl === 'electric') { commitElectric(P); renderUI(); lastKey = ''; preview(x, y); return; }
  if (tl === 'decor') { if (P.pv?.valid) { (S.pawn ? pawn.enqueueDecor(P.pv, world.decorDefs[S.decor].name) : world.placeDecor(P.pv)); roomToast(); } else if (P.pv) toast(P.pv.reason, true); }
  else if (tl === 'piece') { if (P.ppv?.valid) (S.pawn ? pawn.enqueuePiece(P.ppv, world.pieceDefs[S.piece].name) : world.placePiece(P.ppv)); else if (P.ppv) toast(P.ppv.reason, true); }
  else if (tl === 'terrain') return;
  else if (h?.piece && ['carve', 'replace', 'strike', 'repair'].includes(tl)) {
    if (tl === 'carve') world.carve([h.piece]); else if (tl === 'replace') world.replace([h.piece], S.mat);
    else if (tl === 'strike') { const r = world.damage(h.piece, 45); if (r?.hp === 0) toast('Destroyed'); } else toast(world.repair(h.piece) ? 'Repaired' : 'Not damaged');
  }
  else if (h?.decorId != null && (tl === 'carve' || tl === 'strike')) world.removeDecor(h.decorId);
  else if (tl === 'block') { if (P.chk?.valid) buildCells(P.cells, world.stamps[S.stamp].name); else if (P.chk) toast(P.chk.reason, true); }
  else if (!h || h.ground || h.decorId != null) return;
  else if (tl === 'carve') world.carve(P.cells);
  else if (tl === 'replace') world.replace(P.cells, S.mat);
  else if (tl === 'paint') world.paint(P.cells, S.paint, P.side);
  else if (tl === 'strike') { const r = world.damage(h.edge || h.cell, 45); if (r?.hp === 0) toast('Destroyed'); }
  else if (tl === 'repair') toast(world.repair(h.edge || h.cell) ? 'Repaired' : 'Not damaged');
  renderUI(); lastKey = ''; preview(x, y);
}
function startDrag(x, y) {
  const h = pick(x, y); if (!h) return false;
  if (mods.alt && (S.tool === 'decor' || S.tool === 'piece') && h.point) {
    drag = { zoop: true, startPoint: { ...h.point }, endPoint: { ...h.point }, startHit: h }; lastKey = ''; return true;
  }
  if (h.decorId != null) return false;
  if (S.tool === 'electric') { const t = target(h); drag = { wire: true, start: t, end: t, n: [...h.normal] }; lastKey = ''; return true; }
  const t = target(h), vtx = S.tool === 'wall' && edgeWalls();
  const s = vtx ? [Math.round(h.point.x / CELL), t[1], Math.round(h.point.z / CELL)] : t;
  drag = { start: s, end: s, vtx }; lastKey = ''; return true;
}
function moveDrag(x, y) { if (!drag) return;
  if (drag.zoop) { const h = pick(x, y); if (h?.point) drag.endPoint = { ...h.point, y: drag.startPoint.y }; lastKey = ''; return; } if (drag.wire) { const e = planeFace(x, y, drag.start, drag.n); if (e) drag.end = e; return; } const e = drag.vtx ? planeVertex(x, y, drag.start[1]) : planeCell(x, y, drag.start[1]); if (e) drag.end = e; }
function endDrag() {
  if (!drag) return; lastKey = '';
  const P = lastPrev, wasWire = drag.wire; drag = null; view.ghostCells(null); elec.ghostWires(null);
  if (wasWire) {
    if (mods.ctrl) { if (P?.erase?.length) world.removeWires(P.erase); }
    else if (P?.wpv?.valid) { if (S.pawn) { pawn.enqueueWires(P.wpv); toast(`Wiring queued for the pawn · ${P.wpv.add.length} pieces`); } else world.placeWires(P.wpv); }
    else if (P?.wpv) toast(P.wpv.reason, true);
    renderUI(); return;
  }
  if (P?.zoop) {
    let placed = 0;
    for (const pt of P.zoop) {
      if (S.tool === 'decor') {
        const cell = [Math.floor(pt.x / CELL), Math.floor(pt.y / CELL) - 1, Math.floor(pt.z / CELL)];
        const pv = world.decorPreview(S.decor, { cell, normal: [0, 1, 0], point: pt }, S.r);
        if (pv.valid && world.placeDecor(pv, { group: 'zoop' })) placed++;
      } else {
        const pv = world.piecePreview(S.piece, S.mat, pt, S.yaw, { snap: 'grid' });
        if (pv.valid && world.placePiece(pv, { group: 'zoop' })) placed++;
      }
    }
    toast(`Zoop placed ${placed}/${P.zoop.length} · one undo step`); roomToast(); renderUI(); return;
  }
  if (!P?.cells) return;
  if (S.tool === 'wall' && mods.ctrl) world.carve(P.cells);
  else if (P.chk?.valid) buildCells(P.cells, S.tool === 'wall' ? 'Wall' : 'Room');
  else if (P.chk) toast(P.chk.reason, true);
  renderUI();
}
/** Instant placement, or hand the job to the pawn (built later, piece by piece). */
function buildCells(cells, label) {
  if (!S.pawn) return world.place(cells, S.mat);
  const r = pawn.enqueueCells(cells, S.mat, label); if (r.valid) toast(`${label} queued for the pawn · ${r.order.length} pieces`); return r;
}
// terrain strokes: one undo step per drag
let stroke = null;
function sculptAt(x, y) {
  const h = pick(x, y); if (!h) return;
  const op = S.terr.op === 'raise' && mods.shift ? 'lower' : S.terr.op;
  if (!stroke.target && op === 'flatten') stroke.target = world.terrain.heightAt(h.point.x, h.point.z);
  world.sculpt({ op, x: h.point.x, z: h.point.z, radius: S.terr.size, strength: S.terr.strength * (op === 'paint' ? 1 : 0.35), target: stroke.target ?? 0, layer: S.terr.layer }, { group: stroke.id });
  view.brushAt(h.point.x, h.point.z, S.terr.size);
}
// ---------- input ----------
let mouse = null, keys = new Set(), ptrs = new Map(), pinch = null, touchDrag = false;
canvas.addEventListener('contextmenu', e => e.preventDefault());
// first-person pointer handling (pointer lock on desktop, pad + look on touch)
let fpPtr = new Map();
function fpDown(e) {
  const touch = e.pointerType !== 'mouse';
  if (!touch && !locked() && !fp.lockFailed && e.button === 0) { lockPointer(); return; }
  const [cx, cy] = centre();
  const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, moved: false, touch, pad: touch && e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.35 };
  fpPtr.set(e.pointerId, p);
  if (p.pad || (touch && fpPtr.size > 1)) return;
  if (e.button === 2 && (locked() || touch)) { removeAt(pick(cx, cy)); swing(); renderUI(); return; }
  if (e.button === 1) { e.preventDefault(); if (!EX.pick) sampleAt(pick(cx, cy)); return; }
  if (e.button !== 0) return;
  if (dragTool()) p.dragging = startDrag(cx, cy);
  if (S.tool === 'terrain' && !sampling) { stroke = { id: 'stroke' + now(), t: 0 }; p.sculpt = true; sculptAt(cx, cy); }
}
function fpMove(e) {
  const p = fpPtr.get(e.pointerId), [cx, cy] = centre();
  if (locked()) { fp.yaw -= e.movementX * 0.0022; fp.pitch = Math.max(-1.5, Math.min(1.5, fp.pitch - e.movementY * 0.0022)); }
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) p.moved = true;
  if (p.pad) { const vx = (p.x - p.sx) / 50, vy = (p.y - p.sy) / 50, m = Math.max(1, Math.hypot(vx, vy)); fp.joy = { x: vx / m, y: -vy / m }; $('pad').firstChild.style.transform = `translate(${fp.joy.x * 36}px,${-fp.joy.y * 36}px)`; return; }
  if ((p.touch && !p.dragging && !p.sculpt) || (!locked() && p.b === 2)) { fp.yaw -= dx * 0.005; fp.pitch = Math.max(-1.5, Math.min(1.5, fp.pitch - dy * 0.005)); }
  if (p.dragging) moveDrag(cx, cy);
  if (p.sculpt && now() - stroke.t > 55) { stroke.t = now(); sculptAt(cx, cy); }
}
function fpUp(e) {
  const p = fpPtr.get(e.pointerId); if (!p) return;
  fpPtr.delete(e.pointerId);
  const [cx, cy] = centre();
  if (p.pad) { fp.joy = { x: 0, y: 0 }; $('pad').firstChild.style.transform = ''; return; }
  if (e.type !== 'pointerup') { if (p.dragging) { drag = null; view.ghostCells(null); } return; }
  if (p.dragging) { moveDrag(cx, cy); lastKey = ''; preview(cx, cy); endDrag(); swing(); return; }
  if (p.sculpt) { stroke = null; renderUI(); return; }
  if (p.b === 0 && !(p.touch && p.moved)) { commit(cx, cy); swing(); }
}
const swing = () => { fp.swing = 1; };
canvas.addEventListener('pointerdown', e => {
  canvas.focus();
  if (S.fp) { mods.shift = e.shiftKey; mods.ctrl = e.ctrlKey || e.metaKey; mods.alt = e.altKey; try { canvas.setPointerCapture(e.pointerId); } catch {} fpDown(e); return; }
  canvas.setPointerCapture(e.pointerId);
  mods.shift = e.shiftKey; mods.ctrl = e.ctrlKey || e.metaKey; mods.alt = e.altKey;
  const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, moved: false, touch: e.pointerType !== 'mouse' };
  ptrs.set(e.pointerId, p);
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; ptrs.forEach(q => q.moved = true); drag = null; return; }
  if (!p.touch && e.button === 0 && dragTool()) p.dragging = startDrag(e.clientX, e.clientY);
  if (e.button === 0 && S.tool === 'terrain' && !EX.pick && !sampling) { stroke = { id: 'stroke' + now(), t: 0 }; p.sculpt = true; sculptAt(e.clientX, e.clientY); }
});
canvas.addEventListener('pointermove', e => {
  mods.shift = e.shiftKey; mods.ctrl = e.ctrlKey || e.metaKey; mods.alt = e.altKey;
  if (S.fp) { fpMove(e); return; }
  if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY };
  const p = ptrs.get(e.pointerId);
  if (drag && (p?.dragging || touchDrag)) moveDrag(e.clientX, e.clientY);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(p.x - p.sx, p.y - p.sy) > 6) p.moved = true;
  if (ptrs.size === 2 && pinch) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    cam.dist = Math.min(80, Math.max(4, cam.dist * pinch.d / d)); pan((mx - pinch.mx) * -0.02 * cam.dist / 17, (my - pinch.my) * 0.02 * cam.dist / 17); pinch = { d, mx, my }; return;
  }
  if (p.dragging) return;
  if (p.sculpt && ptrs.size === 1) { if (now() - stroke.t > 55) { stroke.t = now(); sculptAt(e.clientX, e.clientY); } return; }
  if ((p.b === 2 || (p.touch && p.moved && !touchDrag)) && ptrs.size === 1) {
    cam.yaw -= dx * 0.006; cam.pitch = clampPitch(cam.pitch + dy * 0.005);
    camVel.yaw = -dx * 0.006 * 60; camVel.pitch = dy * 0.005 * 60;
  }
  if (p.b === 1 && p.moved && ptrs.size === 1) pan(-dx * 0.02 * cam.dist / 17, dy * 0.02 * cam.dist / 17);   // middle-drag pan
});
const up = e => {
  if (S.fp) { fpUp(e); return; }
  const p = ptrs.get(e.pointerId); if (!p) return;
  ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (e.type !== 'pointerup') { if (p.dragging) { drag = null; view.ghostCells(null); } return; }
  if (p.dragging) { moveDrag(e.clientX, e.clientY); preview(e.clientX, e.clientY); endDrag(); return; }
  if (p.sculpt) { stroke = null; renderUI(); return; }
  if (p.moved || p.b === 2) return;
  if (p.b === 1) { if (!EX.pick) sampleAt(pick(e.clientX, e.clientY)); return; }
  if (p.touch && dragTool()) {
    if (!drag) { if (startDrag(e.clientX, e.clientY)) { touchDrag = true; preview(e.clientX, e.clientY); status('Tap the end point'); } }
    else { moveDrag(e.clientX, e.clientY); lastKey = ''; preview(e.clientX, e.clientY); touchDrag = false; endDrag(); }
    return;
  }
  commit(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag && !S.fp) { mouse = null; view.ghostCells(null); view.ghostDecorAt(null); view.cursorAt(null); lastKey = ''; } });
$('jumpBtn').addEventListener('pointerdown', e => { e.preventDefault(); fp.jump = true; setTimeout(() => fp.jump = false, 120); });
canvas.addEventListener('wheel', e => {
  e.preventDefault(); if (S.fp) return;
  const before = cam.dist, after = clampDist(cam.dist * Math.exp(e.deltaY * 0.001));
  const h = pick(e.clientX, e.clientY);
  if (h?.point && after < before) { const t = zoomTarget(cam.t, h.point, before, after); cam.t.set(t.x, t.y, t.z); }
  cam.dist = after;
}, { passive: false });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.key === 'Escape' && (BP.stamp || BP.pick)) { BP.stamp = BP.pick = false; status('Blueprint cancelled'); return; }
  if (e.key === 'Escape' && EX.pick) { EX.pick = false; lastKey = ''; renderExport(); return; }
  const k = e.key.toLowerCase(); mods.shift = e.shiftKey; mods.ctrl = e.ctrlKey || e.metaKey; mods.alt = e.altKey; lastKey = '';
  if (mods.ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mods.ctrl && k === 'y') { e.preventDefault(); redo(); return; }
  if (mods.ctrl) return;
  keys.add(k);
  if (BP.stamp && (k === 'q' || k === 'e')) { BP.rot = (BP.rot + (k === 'q' ? 1 : 3)) % 4; lastKey = ''; }
  else { if (k === 'q') rotate(1); if (k === 'e') rotate(-1); }
  if (k === 'pageup') { e.preventDefault(); cycleFloor(1); }
  if (k === 'pagedown') { e.preventDefault(); cycleFloor(-1); }
  if (k === 'y') upgradeHovered();
  if (k === 'b' && e.shiftKey) { camBookmark = { t: cam.t.clone(), yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist }; toast('Camera bookmark saved'); }
  else if (k === 'b') { if (camBookmark) { cam.t.copy(camBookmark.t); cam.yaw = camBookmark.yaw; cam.pitch = camBookmark.pitch; cam.dist = camBookmark.dist; toast('Camera bookmark'); } else snapCamera(); }
  if (k === 'i') toggleIntegrity();
  if (k === '/') { e.preventDefault(); $('q').focus(); $('q').select(); }
  if (k === 'u') togglePower();
  if (k === 'r') { const h = lastPrev?.h; if (h?.decorId != null && grid.def(h.decorId)) useDevice(h.decorId); }
  if (k === 'k') cycleCut();
  if (k === 'v') toggleVines();
  if (k === 'g') { S.mat = MATS[(MATS.indexOf(S.mat) + 1) % MATS.length]; renderUI(); }
  if (k === 't') setSampling(!sampling);
  if (k === 'delete' && !EX.pick && (S.fp || mouse)) { removeAt(S.fp ? pick(...centre()) : pick(mouse.x, mouse.y)); renderUI(); }
  if (k === 'escape') { if (ui.pop) { ui.pop = null; renderPop(); } if (sampling) setSampling(false); BP.pick = BP.stamp = false; view.footprintAt(null); drag = null; touchDrag = false; view.ghostCells(null); }
  if (k === 'p') togglePawn();
  if (k === 'tab' && S.tool === 'piece') { e.preventDefault(); cycleSnap(); }
  if (S.tool === 'piece' && (k === 'z' || k === 'x')) cycleCorner(k === 'z' ? -1 : 1);
  if (k === 'f') toggleFP();
  const ti = KEYS.indexOf(k); if (ti >= 0 && TOOLS[ti]) setTool(TOOLS[ti][0]);
  if (k === ' ') e.preventDefault();
});
addEventListener('keyup', e => { keys.delete(e.key.toLowerCase()); mods.shift = e.shiftKey; mods.ctrl = e.ctrlKey || e.metaKey; mods.alt = e.altKey; lastKey = ''; });
addEventListener('blur', () => keys.clear());

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const sp = 9 * dt * Math.max(0.6, cam.dist / 17), kd = k => keys.has(k) ? 1 : 0;
  if (S.fp) {
    player.update(dt, { forward: kd('w') - kd('s') + fp.joy.y, right: kd('d') - kd('a') + fp.joy.x, jump: keys.has(' ') || fp.jump, sprint: mods.shift && (kd('w') || kd('a') || kd('s') || kd('d')), yaw: fp.yaw });
    fp.swing = Math.max(0, fp.swing - dt * 4);
    held.rotation.x = 0.35 - Math.sin(fp.swing * Math.PI) * 1.1;
    held.position.y = -0.34 + (player.onGround ? Math.sin(performance.now() / 140) * 0.008 * Math.hypot(kd('w') - kd('s'), kd('d') - kd('a')) : 0);
  } else {
    if (keys.has('w')) pan(0, sp); if (keys.has('s')) pan(0, -sp); if (keys.has('a')) pan(-sp, 0); if (keys.has('d')) pan(sp, 0);
    if (keys.has(' ')) cam.t.y += sp; if (keys.has('c')) cam.t.y = Math.max(0, cam.t.y - sp);
  }
  if (!S.fp && !ptrs.size && (camVel.yaw || camVel.pitch)) {
    const [dyaw, vy] = inertiaStep(camVel.yaw, dt), [dp, vp] = inertiaStep(camVel.pitch, dt);
    cam.yaw += dyaw; cam.pitch = clampPitch(cam.pitch + dp); camVel.yaw = vy; camVel.pitch = vp;
  }
  updateCam();
  view.setFloor(S.fp ? null : S.floor);
  view.setCutaway(S.fp ? 'up' : S.cut, S.fp ? new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z) : cam.t, S.fp ? fp.yaw : cam.yaw);
  if (S.fp) preview(...centre());
  else if (mouse && !ptrs.size) preview(mouse.x, mouse.y);
  else if (drag && mouse) preview(mouse.x, mouse.y);
  const wasBusy = pawn.busy;
  pawn.update(dt);
  grid.tick(dt);
  if (comfortBuff.tick(dt)) toast('Rested buff expired');
  const plan = pawn.plan(); view.setPlan(plan); elec.setPlan(plan);
  pawnView.update(pawn, plan.active ? pawn._target(plan.active) : null, S.pawn || pawn.busy);
  if (pawn.busy) { const j = pawn.jobs[0]; statusPawn(`Pawn · ${j.label} ${j.total - j.todo.length}/${j.total}${pawn.jobs.length > 1 ? ` · ${pawn.jobs.length - 1} more queued` : ''} · ${pawn.state === 'walk' ? 'walking' : 'building'}`); }
  else if (wasBusy) { statusPawn(''); renderUI(); }
  const { day } = rig.update(dt, S.fp ? new THREE.Vector3(player.pos.x, player.pos.y + 1, player.pos.z) : cam.t, view.glowSources(), g => view.setGlow(g));
  if (S.light) { $('lt-clock').textContent = `${DayNight.fmt(rig.o.time)} · ${day > 0.6 ? 'day' : day > 0.15 ? 'twilight' : 'night'}`; if (rig.o.cycle) $('lt-time').value = rig.o.time; }
  grid.setSun(day);
  view.update(dt, camera.position); elec.update(dt);
  if ((frame.n = (frame.n || 0) + 1) % 30 === 0) { const b = $('budget'); if (b && (world.stats().propCount || comfortBuff.active)) b.textContent = [world.stats().propCount ? `Props ${world.stats().propTris.toLocaleString()} tris · ${renderer.info.render.calls} draws` : '', comfortBuff.label()].filter(Boolean).join(' · '); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
const now = () => performance.now();
let pawnMsg = '';
function statusPawn(m) { if (m === pawnMsg) return; pawnMsg = m; const el = $('pawnline'); el.textContent = m; el.hidden = !m; }
function start(data) {
  if (data?.world) { world.load(data.world); Object.assign(S, data.S || {}); if (data.cam) Object.assign(cam, data.cam, { t: new THREE.Vector3(...data.cam.t) }); }
  else { buildSeed(world); world.load(world.serialize()); }
  S.vines ||= { on: true, level: 1, seed: 1 }; syncVines();
  S.gen ||= { theme: 'tenement', size: [16, 12], floors: 1, seed: 1, markers: true }; view.setMarkers(world.markers, S.gen.markers);
  placeTrees(); pawn.timeScale = S.pawnSpeed;
  if (data?.light) rig.set(data.light);
  showActive(); renderUI(); renderLight(); resize(); updateCam(); status(HINT[S.tool]);
  requestAnimationFrame(frame);
  window.__grid = { grid, elec, togglePower, setElMode, useDevice, rig, renderLight, world, generateAt, genSite, view, pawn, pawnView, S, cam, togglePawn, buildCells, toggleFP, player, fp, keys, preview, commit, startDrag, moveDrag, endDrag, setTool, camera, sampleAt, pick, ui, ITEMS, pickItem };
}
window.claude?.hot?.snapshot?.(() => ({ world: world.serialize(), light: { ...rig.o }, S: { ...S }, cam: { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, t: cam.t.toArray() } }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
const SCENE = new URLSearchParams(location.search).get('scene');
if (SCENE === 'ruin' || SCENE === 'cave' || SCENE === 'floor2' || SCENE === 'monsters' || SCENE === 'tavern') setTimeout(() => MENU[SCENE](), 60);
}
