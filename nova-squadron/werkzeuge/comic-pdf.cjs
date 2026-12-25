// Druckt das ganze Comic als A4-PDF. Vorher `npm run build` (erzeugt comic/page.html aus src/data.js).
// Aufruf: node werkzeuge/comic-pdf.cjs <Ziel.pdf>
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), ziel = path.resolve(process.argv[2] || 'Trade-Force-Comic.pdf');
const css = `<style>@page { size: A4 portrait; margin: 0; } html, body { margin: 0; padding: 0; background: #0b0d14 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
main { max-width: none !important; width: 210mm; padding: 0 !important; margin: 0 !important; display: block !important; } main > :not(.blatt) { width: 192mm; margin: 0 9mm; box-sizing: border-box; }
.blatt { width: 210mm; height: 296.9mm; padding: 9mm; box-sizing: border-box; overflow: hidden; display: flex; flex-direction: column; justify-content: center; gap: 6mm; break-after: page; background: #0b0d14; } .blatt:last-child { break-after: auto; } .blatt > * { margin: 0 !important; width: 100%; flex: none; box-sizing: border-box; }
.panel { transform: none !important; box-shadow: none !important; opacity: 1 !important; animation: none !important; grid-template-columns: 66% 34% !important; } .mission { box-shadow: none; }
.panel.breit { display: block !important; } .panel.breit img { width: 100% !important; height: auto !important; aspect-ratio: auto !important; display: block; border-right: 0 !important; } .panel.breit .txt { display: grid !important; grid-template-columns: 1fr 1fr; align-items: start; gap: 6px 10px; padding: 0 10px 10px; } .panel.breit .cap { grid-column: 1 / -1; margin: 0 -10px; } .panel.breit .fx { grid-column: 1 / -1; justify-self: center; margin: 2px 0 0; } .panel.breit .bub { max-width: none; margin: 0 !important; justify-self: stretch; }
.bub { font-size: 10.2pt; box-shadow: none; padding: 4px 9px 5px; } .cap { font-size: 9.2pt; padding: 5px 9px; } .fx { font-size: 20pt; } .txt { gap: 5px; padding-bottom: 6px; } .sub { font-size: 10pt; }</style>`;
// Bilder nie beschneiden: Hat eine Tafel mehr Text als Bildhöhe, steht der Text zweispaltig unter dem ganzen Bild. Danach Seiten füllen, Kapiteltitel bleibt bei der nächsten Tafel.
const umbruch = () => {
  const mm = document.querySelector('main').getBoundingClientRect().width / 210, main = document.querySelector('main'), H = (296.9 - 18) * mm, G = 6 * mm; let breit = 0;
  for (const p of main.querySelectorAll('.panel')) { const i = p.querySelector('img'), r = i.getBoundingClientRect(); if (Math.abs(r.width / r.height - i.naturalWidth / i.naturalHeight) > 0.06) { p.classList.add('breit'); breit++; } }
  const teile = []; let kopf = []; for (const e of [...main.children]) { if (e.tagName === 'STYLE') continue; kopf.push(e); if (e.matches('.panel, .mission')) { teile.push(kopf); kopf = []; } } if (kopf.length) teile.at(-1).push(...kopf);
  const h = (t) => t.reduce((s, e) => s + e.getBoundingClientRect().height, 0) + (t.length - 1) * G, seiten = []; let voll = 1e9;
  for (const t of teile) { const x = h(t); if (voll + G + x > H) { seiten.push([]); voll = -G; } seiten.at(-1).push(...t); voll += G + x; }
  for (const s of seiten) { const b = document.createElement('div'); b.className = 'blatt'; main.append(b); b.append(...s); }
  return { seiten: seiten.length, breit, ueber: [...document.querySelectorAll('.blatt')].filter((b) => b.scrollHeight > b.clientHeight + 1).length, beschnitten: [...document.querySelectorAll('.panel img')].filter((i) => { const r = i.getBoundingClientRect(); return Math.abs(r.width / r.height - i.naturalWidth / i.naturalHeight) > 0.07; }).length };
};
const seite = '<!doctype html><html lang="de"><head><meta charset="utf-8"></head><body>' + fs.readFileSync(path.join(R, 'comic/page.html'), 'utf8').replaceAll('loading="lazy"', 'loading="eager"').replace('<main>', css + '\n<main>') + '</body></html>';
const files = JSON.parse(fs.readFileSync(path.join(R, 'comic/files.json'), 'utf8'));
const srv = http.createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]).slice(1); if (!u) { a.setHeader('Content-Type', 'text/html; charset=utf-8'); return a.end(seite); } const f = path.join(R, files[u]?.from || u); if (!f.startsWith(R + path.sep) || !fs.existsSync(f)) { a.statusCode = 404; return a.end(); } a.end(fs.readFileSync(f)); });
srv.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch(); try {
    const p = await b.newPage(); await p.setViewportSize({ width: 794, height: 1123 }); await p.emulateMedia({ media: 'print', colorScheme: 'dark' }); await p.goto(`http://127.0.0.1:${srv.address().port}/`, { waitUntil: 'networkidle' });
    const r = await p.evaluate(async () => { await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))); await document.fonts.ready; return { bilder: document.images.length, fehlend: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src), schriften: [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family))], tafeln: document.querySelectorAll('.panel').length }; });
    Object.assign(r, await p.evaluate(umbruch));
    await p.pdf({ path: ziel, printBackground: true, preferCSSPageSize: true }); console.log(JSON.stringify(r)); if (r.fehlend.length || r.ueber || r.beschnitten) process.exitCode = 1;
  } finally { await b.close(); srv.close(); }
});
