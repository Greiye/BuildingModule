// Golden statue: recolour of Kenney Mini Arena "statue" (CC0 1.0, kenney.nl) — the one genuine
// reuse in the Floor 1 ruin kit. Geometry/normals/indices are the original; the colormap texture
// is stripped and replaced with vertex colours to match the kit's vertex-colour seam: gold figure
// (above the pedestal line y=0.52), pale limestone pedestal with moss speckle below.
// Usage: node tools/recolor-statue.mjs <path-to-kenney-mini-arena-statue.glb>
//        → assets/props/ruin/ruin-golden-statue.glb
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const src = process.argv[2];
if (!src) { console.error('usage: node tools/recolor-statue.mjs <kenney-mini-arena-statue.glb>'); process.exit(1); }
const buf = readFileSync(src);
const jsonLen = buf.readUInt32LE(12);
const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
const binOff = 20 + jsonLen + 8;
const acc = i => gltf.accessors[i];
const view = a => { const v = gltf.bufferViews[a.bufferView]; return { off: binOff + (v.byteOffset || 0) + (a.byteOffset || 0), stride: v.byteStride }; };
const prim = gltf.meshes[0].primitives[0];
const posA = acc(prim.attributes.POSITION), norA = acc(prim.attributes.NORMAL), idxA = acc(prim.indices);
const read = (a, Type, n) => {
  const { off, stride } = view(a), out = new Type(a.count * n), es = Type.BYTES_PER_ELEMENT;
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++)
    out[i * n + k] = new Type(buf.buffer, buf.byteOffset + off + i * (stride || es * n) + k * es, 1)[0];
  return out;
};
const pos = read(posA, Float32Array, 3), nor = read(norA, Float32Array, 3);
const idx = idxA.componentType === 5125 ? read(idxA, Uint32Array, 1)
  : Uint32Array.from(read(idxA, Uint16Array, 1));

let seed = 20261226;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const col = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
const GOLD = ['#e8b93c', '#f2cc55', '#d9a62e', '#eec95a'].map(col);
const LIME = ['#d8d9b0', '#cfd2a2', '#c9cb9c'].map(col);
const MOSS = col('#5d8747');
const colr = new Float32Array(posA.count * 3);
for (let i = 0; i < posA.count; i++) {
  const y = pos[i * 3 + 1];
  const c = y > 0.52 ? GOLD[Math.floor(rnd() * GOLD.length)]
    : rnd() < 0.22 ? MOSS : LIME[Math.floor(rnd() * LIME.length)];
  colr.set(c, i * 3);
}
const bin = Buffer.concat([pos, nor, colr, idx].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
const out = {
  asset: { version: '2.0', generator: 'tools/recolor-statue.mjs — geometry Kenney Mini Arena statue (CC0), vertex-colour recolour' },
  scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'ruin-golden-statue' }],
  meshes: [{ name: 'ruin-golden-statue', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
  materials: [{ name: 'gold-vertex-colour', doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0.55, roughnessFactor: 0.42 } }],
  buffers: [{ byteLength: bin.length }],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: pos.byteLength },
    { buffer: 0, byteOffset: pos.byteLength, byteLength: nor.byteLength },
    { buffer: 0, byteOffset: pos.byteLength + nor.byteLength, byteLength: colr.byteLength },
    { buffer: 0, byteOffset: pos.byteLength + nor.byteLength + colr.byteLength, byteLength: idx.byteLength },
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: posA.count, type: 'VEC3', min: posA.min, max: posA.max },
    { bufferView: 1, componentType: 5126, count: norA.count, type: 'VEC3' },
    { bufferView: 2, componentType: 5126, count: posA.count, type: 'VEC3' },
    { bufferView: 3, componentType: 5125, count: idx.length, type: 'SCALAR' },
  ],
};
const json = Buffer.from(JSON.stringify(out));
const pad = (b, byte) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, byte)]);
const jsonP = pad(json, 0x20), binP = pad(bin, 0);
const head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4);
head.writeUInt32LE(12 + 8 + jsonP.length + 8 + binP.length, 8);
const chunk = (data, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.write(type, 4); return Buffer.concat([h, data]); };
mkdirSync(new URL('../assets/props/ruin/', import.meta.url), { recursive: true });
writeFileSync(new URL('../assets/props/ruin/ruin-golden-statue.glb', import.meta.url),
  Buffer.concat([head, chunk(jsonP, 'JSON'), chunk(binP, 'BIN\0')]));
console.log('ruin-golden-statue.glb', idx.length / 3, 'tris (Kenney Mini Arena CC0, recoloured)');
