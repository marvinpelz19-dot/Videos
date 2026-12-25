// Fassung prüfen und aktualisieren. Nur in der Online-Fassung (build-web.mjs setzt dies in den Seitenkopf und in neu.html).
(() => {
  const V = '__VER__', DATUM = '__DATUM__'; let z = 'ruhe', p = 0, gedrueckt = false, reg = null, t0 = 0;
  const TF = window.TF = { zeig: null, v: V, laeuft: () => z === 'pruefen' || z === 'laden' || z === 'start',
    text: () => ({ ruhe: `Installiert: Fassung vom ${DATUM}`, pruefen: 'Prüfe, ob es eine neuere Fassung gibt …', aktuell: `Du hast die aktuellste Fassung (${DATUM}).`, laden: `Neue Fassung wird geladen: ${p} %. Bitte die App offen lassen.`, bereit: 'Die neue Fassung ist geladen. Dein Spielstand bleibt erhalten.', start: 'Neue Fassung ist da. Die App startet neu …', offline: 'Kein Internet. Bitte mit dem WLAN verbinden und noch einmal drücken.', fehler: 'Das Laden hat nicht geklappt. Bitte noch einmal drücken.' })[z],
    knopf: () => ({ pruefen: 'Prüft …', laden: p + ' %', start: '…', bereit: 'Neu starten', offline: 'Nochmal', fehler: 'Nochmal' })[z] || 'Nach Update suchen', los };
  const setz = (n) => { z = n; TF.zeig && TF.zeig(z, p); };
  const neustart = () => { setz('start'); setTimeout(() => location.replace(location.pathname.replace(/neu(\.html)?$/, '')), 600); };
  const stand = async () => { const r = await fetch('./stand.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw 0; return r.json(); };
  const da = async (v) => { try { return !!(await (await caches.open('tf2-' + v)).match('./index.html')) && !!navigator.serviceWorker.controller; } catch { return false; } };
  async function los() {
    if (z === 'bereit') return neustart(); if (TF.laeuft()) return; gedrueckt = true; setz('pruefen');
    let s; try { s = await stand(); } catch { return setz('offline'); }
    if (s.v === V) return setz('aktuell');
    if (!('serviceWorker' in navigator)) return neustart();
    t0 = Date.now(); p = 0; setz('laden');
    try { reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }); await reg.update(); } catch { return setz('fehler'); }
    const w = setInterval(async () => {   // falls eine Meldung verloren geht: selbst nachsehen
      if (z !== 'laden') return clearInterval(w);
      if (!reg.installing && !reg.waiting && await da(s.v)) { clearInterval(w); neustart(); } else if (!reg.installing && !reg.waiting && Date.now() - t0 > 20000) { clearInterval(w); setz('fehler'); }
    }, 1000);
  }
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('message', ({ data: d }) => {
    if (!d || !d.tf || d.v === V) return;   // eigene Fassung: nur das Sichern für den Betrieb ohne Internet
    if (d.fehler) { if (z === 'laden') setz('fehler'); } else if (d.fertig) { if (gedrueckt) neustart(); else setz('bereit'); } else if (z !== 'start') { p = d.p; setz('laden'); }
  });
  if (V !== 'neu') addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {}));   // update(): der Browser fragt sonst nicht bei jedem Start nach
})();
