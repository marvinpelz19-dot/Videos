import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu, EXTTextureWebP } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const [encDir, inDir, outDir, ...only] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const BASIS = require(path.join(encDir, 'basis_encoder.js'));
const M = await BASIS({ wasmBinary: fs.readFileSync(path.join(encDir, 'basis_encoder.wasm')) }); M.initializeBasis();
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
function enc(rgba, w, h, srgb, normal) {
  const e = new M.BasisEncoder(); e.setSliceSourceImage(0, rgba, w, h, 0); e.setCreateKTX2File(true); e.setUASTC(false); e.setMipGen(true);
  e.setQualityLevel(255); e.setETC1SCompressionLevel(2); e.setPerceptual(srgb); e.setMipSRGB(srgb); e.setKTX2AndBasisSRGBTransferFunc(srgb); e.setCheckForAlpha(false);
  if (normal) e.setNormalMapPreset?.();
  const buf = new Uint8Array(w * h * 4 + 1 << 20 > 0 ? w * h * 4 + (1 << 20) : 1 << 22); const n = e.encode(buf); e.delete(); if (!n) throw new Error('encode failed'); return buf.slice(0, n);
}
for (const f of fs.readdirSync(inDir).filter((f) => f.endsWith('.glb') && (!only.length || only.includes(f.slice(0, -4))))) {
  const doc = await io.read(path.join(inDir, f)); const root = doc.getRoot(); let before = 0, after = 0;
  const srgbTex = new Set(), nrmTex = new Set();
  for (const m of root.listMaterials()) { for (const t of [m.getBaseColorTexture(), m.getEmissiveTexture()]) if (t) srgbTex.add(t); if (m.getNormalTexture()) nrmTex.add(m.getNormalTexture()); }
  for (const t of root.listTextures()) {
    const { data, info } = await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const k = enc(new Uint8Array(data.buffer, data.byteOffset, data.length), info.width, info.height, srgbTex.has(t), nrmTex.has(t));
    before += t.getImage().length; after += k.length; t.setImage(k).setMimeType('image/ktx2');
  }
  for (const x of root.listExtensionsUsed()) if (x.extensionName === 'EXT_texture_webp') x.dispose();
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  await io.write(path.join(outDir, f), doc);
  console.log(f, Math.round(before / 1024), '->', Math.round(after / 1024), 'kB', 'glb', Math.round(fs.statSync(path.join(outDir, f)).size / 1024));
}
