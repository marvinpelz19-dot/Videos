// Baut dist/web: die installierbare Fassung (PWA) zum Hochladen, z. B. per Netlify Drop.
// Braucht dist/Trade-Force.html (build-standalone.mjs) und icon.png (512 x 512) im Projektordner.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import crypto from 'node:crypto';
const R = path.dirname(fileURLToPath(import.meta.url)), W = path.join(R, 'dist/web');
fs.mkdirSync(W, { recursive: true });
let html = fs.readFileSync(path.join(R, 'dist/Trade-Force.html'), 'utf8');
const ver = crypto.createHash('sha1').update(html + ['src/aktualisieren.js', 'src/sw-vorlage.js'].map((f) => fs.readFileSync(path.join(R, f), 'utf8')).join('')).digest('hex').slice(0, 10), datum = new Date().toLocaleString('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' Uhr';
const akt = fs.readFileSync(path.join(R, 'src/aktualisieren.js'), 'utf8').replace('__VER__', ver).replace('__DATUM__', datum);
html = html.replace('<link rel="icon" href="data:,">', () => `<link rel="icon" href="./icon-192.png">\n<link rel="apple-touch-icon" href="./icon-192.png">\n<link rel="manifest" href="./manifest.webmanifest">\n<meta name="theme-color" content="#04060c">\n<meta name="robots" content="noindex, nofollow">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-title" content="Trade Force">\n<script>${akt}</script>`);
if (!html.includes('manifest.webmanifest') || !html.includes(ver)) throw new Error('Einbau fehlgeschlagen');
fs.writeFileSync(path.join(W, 'index.html'), html);
const bytes = fs.statSync(path.join(W, 'index.html')).size;
fs.writeFileSync(path.join(W, 'stand.json'), JSON.stringify({ v: ver, datum, bytes }));
// neu.html holt die neueste Fassung auch auf Geräte, deren alte App den Knopf noch nicht hat
fs.writeFileSync(path.join(W, 'neu.html'), fs.readFileSync(path.join(R, 'neu-vorlage.html'), 'utf8').replace('/*AKT*/', () => akt.replace(ver, 'neu')));
fs.writeFileSync(path.join(W, 'manifest.webmanifest'), JSON.stringify({ name: 'Trade Force · Der Krieg um Essen', short_name: 'Trade Force', start_url: './', scope: './', display: 'fullscreen', orientation: 'landscape', background_color: '#04060c', theme_color: '#04060c', icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }, null, 1));
// Service Worker: lädt das ganze Spiel einmal in den Gerätespeicher und meldet den Fortschritt, danach läuft es ohne Internet
fs.writeFileSync(path.join(W, 'sw.js'), fs.readFileSync(path.join(R, 'src/sw-vorlage.js'), 'utf8').replace('__VER__', ver).replace('__BYTES__', String(bytes)));
fs.writeFileSync(path.join(W, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n/sw.js\n  Cache-Control: no-cache\n/stand.json\n  Cache-Control: no-store\n/manifest.webmanifest\n  Content-Type: application/manifest+json\n');
fs.writeFileSync(path.join(W, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
for (const f of ['icon-192.png', 'icon-512.png']) if (fs.existsSync(path.join(R, f))) fs.copyFileSync(path.join(R, f), path.join(W, f)); else console.warn('fehlt:', f);
console.log('dist/web', ver, (fs.statSync(path.join(W, 'index.html')).size / 1e6).toFixed(1) + ' MB');
