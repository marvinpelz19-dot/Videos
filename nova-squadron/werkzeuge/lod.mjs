import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import fs from 'fs'; import path from 'path';
const [dir] = process.argv.slice(2); await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.glb') && !f.endsWith('_lo.glb'))) {
  const doc = await io.read(path.join(dir, f)); let a = 0, b = 0; const rock = f.startsWith('rock');
  for (const t of doc.getRoot().listTextures()) t.dispose();
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const pos = p.getAttribute('POSITION'), n = pos.getCount(); let idx = p.getIndices() ? Uint32Array.from(p.getIndices().getArray()) : Uint32Array.from({ length: n }, (_, i) => i);
    const fp = new Float32Array(n * 3), v = [0, 0, 0]; for (let i = 0; i < n; i++) { pos.getElement(i, v); fp.set(v, i * 3); }
    a += idx.length / 3; const target = Math.max(300, Math.floor(idx.length / 3 * (rock ? 0.14 : 0.09))) * 3;
    const [out] = MeshoptSimplifier.simplifySloppy(idx, fp, 3, null, target, 1.0); b += out.length / 3;
    const acc = doc.createAccessor().setType('SCALAR').setArray(out).setBuffer(doc.getRoot().listBuffers()[0]); const old = p.getIndices(); p.setIndices(acc); if (old) old.dispose();
  }
  await doc.transform(prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize());
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const o = path.join(dir, f.replace('.glb', '_lo.glb')); await io.write(o, doc);
  console.log(f, a, '->', b, Math.round(fs.statSync(o).size / 1024) + ' kB');
}
