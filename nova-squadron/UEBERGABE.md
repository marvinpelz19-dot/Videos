# Trade Force – Übergabe für den neuen Computer

Stand: 16.12.2026. Dieses Dokument enthält alles, was man braucht, um an Spiel und Comic weiterzuarbeiten, auch mit einer neuen Claude-Code-Sitzung (Datei dort einfach als Erstes lesen lassen).

## 1. Was das Projekt ist

Ein Weihnachtsgeschenk für **Marc Heistermann** (Handelsverband Essen, Jurist, Comic-Fan, Vater von Marina; Marvin ist Marinas Freund und der Schenkende). Browser-Weltraumspiel mit durchgehendem Comic.

- **Titel:** Trade Force · „Der Krieg um Essen“ (Untertitel „Nova Squadron“)
- **Technik:** three.js r170, ES-Module, ein Build erzeugt eine einzige HTML-Datei (ca. 46 MB) und eine installierbare Web-App (PWA).
- **Spielstand** liegt lokal im Browser des Geräts (localStorage).
- **Live:** https://trade-force-essen.netlify.app (Netlify, nicht bei Google auffindbar). Seiten-ID: `1e7d9fe3-5a4d-45da-89c1-7b3999b6adcf`.
- **Comic zum Durchlesen** (Claude-Artefakt, öffentlich per Link): https://claude.ai/artifact/Wqd2rhbBPFdPL4KFLAt1Nm
- **Spiel-Artefakt** (alt, ohne 3D-Modelle, nicht mehr maßgeblich): https://claude.ai/artifact/7AnK22kXGExJwgm3Xp9zQ2
- **GitHub:** Repository `marvinpelz19-dot/Videos`, Ordner `nova-squadron/`, Zweig `claude/star-wars-skyfire-game-xbtj3e`. Dort liegt dieselbe Fassung wie in der ZIP-Datei, mit Verlauf.

## 2. Schnellstart auf dem neuen PC

1. Node.js 22 installieren (nodejs.org).
2. ZIP entpacken (oder das Repository klonen), im Ordner `spiel/` oder `nova-squadron/`:
   ```
   npm install
   node serve.mjs          # Spiel unter http://127.0.0.1:8188/
   ```
3. Zum Veröffentlichen bauen: `npm run build`. Das erzeugt `dist/Trade-Force.html` (Einzeldatei), `dist/web/` (Netlify-Paket) und `comic/page.html`.
4. Hochladen: entweder den Ordner `dist/web` bei Netlify unter „Deploys“ der Seite `trade-force-essen` hineinziehen, oder `export NETLIFY_TOKEN=...` und `werkzeuge/deploy-netlify.sh`.
5. Neue Fassung aufs Gerät: In der App unter Einstellungen, „App-Version“, auf „Nach Update suchen“ tippen. Geräte mit einer Fassung vor dem 23.12.2026 haben den Knopf noch nicht: dort einmal `https://trade-force-essen.netlify.app/neu.html` öffnen. Technik: `src/aktualisieren.js`, `src/sw-vorlage.js`, `neu-vorlage.html`, erzeugt durch `build-web.mjs`.
5. Mit `?debug=1` hinter der Adresse (z. B. `http://127.0.0.1:8188/index.html?debug=1`) gibt es `window.__nova` zum Testen (Einsatz starten, Gegner erzeugen, töten).

## 3. Ordner

| Ort | Inhalt |
|---|---|
| `src/data.js` | **Alle Texte:** Waffen, Schiffe, Gegner, Einsätze (`MISSIONS`), **Comic (`COMICS`)** |
| `src/game.js` | Spiellogik, Modelle laden, Fernmodelle, Triebwerksstrahlen, Hitzeflimmern |
| `src/ui.js` | Menüs, Comic-Leser im Spiel, Einstellungen, Touch-Tasten |
| `src/ships.js` | eingebaute Schiffsformen (Rückfall bei Grafik „Niedrig“ und für Türme, Generatoren, Rendite, Monopol) |
| `src/fx.js`, `src/blast.js` | Partikel, Laser, Raketen, Triebwerksstrahlen, Explosionen |
| `src/audio.js`, `src/samples.js` | Klänge (jsfxr) und Musik |
| `assets/` | Comic-Bilder (JPG 930×620), Himmel, Planeten, Titelbild, Musik, `fx_atlas.jpg` (Explosionswolken), `models/*.glb` (21 Modelle + `_lo` Fernmodelle) |
| `page.html` | Seitenquelle (CSS, Menü, Comic-Layout); `build.mjs` macht daraus `index.html` |
| `build-standalone.mjs` | Einzeldatei mit allen Bildern, Modellen, Musik eingebettet |
| `build-web.mjs` | Netlify-Paket mit Service Worker, Manifest, Symbolen |
| `build-comic.mjs` | Comic als scrollbare Seite mit Einsatz-Zwischenkarten (`comic/page.html`) |
| `cover/` | Cover, QR-Code, Verpackung, **Switch-Einleger** (`huelle.html` → PDF per Chromium/Playwright) |
| `vendor/` | three.js, KTX2-Entpacker, jsfxr (nicht ändern) |
| `werkzeuge/` | Modell-Pipeline, Tests, Netlify-Skript, ursprüngliche Modelle |

## 4. Wie man etwas ändert

- **Comic-Szene hinzufügen oder ändern:** in `src/data.js` unter `COMICS` (`intro`, `m0` … `m6`, jeweils `pre`/`post`) ein Feld `{ img, cap, fx, lines: [[Sprecher, Text], …] }` eintragen. Das Bild `assets/<img>.jpg` (930×620) dazulegen. Danach bauen und prüfen (alle Kapitel durchklicken: `werkzeuge/tests/alle-einsaetze.cjs` oder von Hand). Texte stehen neben dem Bild und dürfen keine Figur verdecken.
- **Comic im Claude-Artefakt aktualisieren:** `node build-comic.mjs`, dann `comic/page.html` mit den Bildern aus `comic/files.json` über das Artifact-Werkzeug auf die obige URL veröffentlichen. Alternativ `comic/page.html` mit dem Ordner `assets/` irgendwo statisch hosten.
- **Einsätze, Gegner, Waffen:** `src/data.js`.
- **Neue Version live:** bauen, dann `dist/web` hochladen (Abschnitt 2). Geräte holen sie beim nächsten Öffnen mit Internet und zeigen sie nach einem Neustart. Der Spielstand bleibt.

## 5. Bilder erzeugen (Higgscheap, Modell `gpt-image-2`)

- 3:2, 1K = 1024×688, anschließend auf 930×620 zuschneiden (`ImageOps.fit`).
- Als Vorlage das **bestehende Comic-Bild** mitgeben (`@image1`) plus ein Foto der Person (`@image2`). So bleibt Stil und Besetzung gleich. Beispiel für das Schlussbild: *„Redraw the comic panel @image1 in exactly the same style … change only …“*.
- **Stil-Satz:** *hand-inked European adventure comic, bold black ink outlines, flat cel colours with halftone dot shading, palette of deep navy, burnt orange, cream and teal.*
- Originale sind bei Higgscheap erst einige Minuten nach dem Erfolg abrufbar; die Vorschau (`0.thumb.webp`) sofort. Alte Referenzen werden „archiviert“: Bilder dann neu hochladen.
- Kosten: ca. 0,5 Credit je Bild. Auf Higgscheap „Review“ lassen sich Entwürfe aussortieren.

## 6. Modelle (Meshy) und Pipeline

1. Entwurfsbild des Schiffs in vier Ansichten mit Higgscheap zeichnen (Vorder-, Seiten-, Rück-, 3/4-Ansicht, schwarzer oder heller Hintergrund).
2. Meshy **multi-image-to-3d** (4 Bilder, 30 Credits). Nur aus Text entstehen „Kampfjets“, das taugt nicht.
3. Das GLB mit gltf-transform verkleinern (Texturen 512–1024, WebP, meshopt). Danach `werkzeuge/lod.mjs` (Fernmodelle `_lo`) und `werkzeuge/tok.mjs` (Texturen als KTX2, braucht den Basis-Universal-Encoder aus https://github.com/BinomialLLC/basis_universal, Ordner `webgl/encoder/build`).
4. Die ursprünglichen Modelle vor dem KTX2-Schritt liegen in `werkzeuge/quellmodelle-webp/`. Die rohen Meshy-Dateien sind **nicht** erhalten, bei Bedarf in Meshy unter „Assets“ nachsehen.
5. In `src/game.js` stehen in `DETAIL` je Modell die Drehung (X-Achse, Vierteldrehungen um Y); neue Modelle dort eintragen. Kanonen- und Düsenpunkte stammen weiter vom eingebauten Modell in `src/ships.js`.

Stand Meshy-Credits: zuletzt 331 von 991 (Anfang Dezember).

## 7. Konten und Schlüssel (nichts davon steht in den Dateien)

- **Netlify:** neues Zugriffstoken nur bei Bedarf erstellen und nach Gebrauch löschen. Das alte Token kann gelöscht werden.
- **Meshy:** API-Schlüssel in Meshy unter Einstellungen → API.
- **Higgscheap:** Zugang über den Connector in Claude.
- Schlüssel und Tokens niemals in Dateien, Chats oder Git schreiben.

## 8. Besetzung und Regeln für den Comic

**Wichtige Regeln:** Marc ist Hauptfigur und nur neben seiner Frau Astrid zu sehen, nie neben einer fremden Frau oder einem fremden Kind. Charlie ist in jedem Bild und im Vordergrund. **Marina hat immer langes blondes Haar** (Version A, Referenz `referenzbilder/Marina_Comicfigur_Version_A.jpg`). Texte nie über Figuren. Charlie bekommt nur Käseleckerlis, kleine Leckerlis oder Dentalsticks: keine Wurst, kein Brot, keine Kekse. Juristenwitze spricht Marina. Marvins Erfindungen drehen sich um Kanupolo, sind nutzlos und Marina rettet sie. Briefanfang und -ende: „Mit freundlichen kollegialen Grüßen“.

| Figur | Aussehen |
|---|---|
| Marc Heistermann | Glatze, randlose Brille, kurzer grauer Kinnbart; im Schlussbild schlank und sportlich im schwarzen „COACH“-Hoodie (Foto: `Marc_Coach_Hoodie_*.jpg`) |
| Charlie | Chihuahua-Dackel, langes schwarzes Fell, cremefarbene Schnauze, Brust und Pfoten; trägt am Ende eine Medaille |
| Astrid | Marcs Frau, Leitstelle, spricht im Spiel den Funk |
| Nick | Sohn, Flügelmann |
| Jan | Sohn, Bordmechaniker |
| Paula | Jans Freundin, Navigation (lockt mit „Charlie hat immer recht“) |
| Marina | Tochter, Pilotin, Juristin im Herzen, langes blondes Haar, Brille |
| Marvin | Erfinder (Kanupolo), Lockenkopf mit Brille und Bart |
| Oma Helga | Marcs Mutter, kurze rotblonde Haare, Brille, orange Jacke; steuert die „Ruhrperle“, strickt |
| Opa Hans | lange graue zurückgekämmte Haare, dunkles Jackett; findet den Streit unnötig (nur als Witz) |
| Oma Erika | Astrids Mutter; brauner Bob mit Pony, schmale dunkle Brille, weiße Perlenkette, pinker Pullover; schlägt am Ende den Griechen vor |
| Carsten | Astrids Bruder (mit C); kurzes dunkles Haar mit Seitenscheitel, schwarze Jacke; bestellt immer griechischen Salat ohne Feta und eine kleine Pommes |
| Mini | kleiner dunkelblauer Auto-Roboter im Clubman-Stil, Co-Pilot; klemmende Hecktür |
| Kanders | Gegenspieler, „Hauptgeschäftsführer Kanders“ (echter Name des Unternehmerverband-Geschäftsführers, Aussehen erfunden) |

## 9. Was noch offen ist

- **Echtes Tablet:** Bildrate, Installation („Zum Home-Bildschirm“) und Offline-Betrieb wurden nur im Testbrowser geprüft. Vor dem Verschenken selbst ausprobieren. Wenn es ruckelt: Einstellungen → Grafik „Niedrig“.
- **Switch-Hülle:** Maße (204×161 mm, Rücken 10 mm) stammen aus dem Gedächtnis. Nachmessen, dann `cover/huelle.html` anpassen und als PDF drucken.
- **Comic-PDF:** `npm run build`, dann `node werkzeuge/comic-pdf.cjs <Ziel.pdf>` (braucht Playwright). Das Skript meldet einen Fehler, wenn ein Bild fehlt, beschnitten ist oder eine Seite überläuft.
- Alt: Marina „Ball“ statt „Bein“ im Satz zu Marvin; ob Marina im Comic „Mimsi“ heißen soll; der „Fitnessring“ ist ein Trainingsreifen; das Mini-Foto der Vorlage war nie angekommen.
- Großschiffe (Rendite, Monopol), Türme, Generatoren, Tresorkern, Schildträger haben noch die eingebauten Formen.
- **Datenschutz:** Im Comic steht der echte Name Kanders. Der Comic-Link ist öffentlich, die Netlify-Seite nicht in Suchmaschinen, aber für jeden mit Link offen. Die Fotos in `referenzbilder/` sind private Familienfotos: nicht weitergeben und nicht ins Internet stellen.

## 10. Nicht mehr vorhanden

Das alte Cloud-System ist weg. Verloren sind: die ursprünglichen Fotos aus den ersten Sitzungen (nur die 20 in `referenzbilder/` sind erhalten), die rohen Meshy-Dateien, die Woop-Gutscheine (Bild und PDF), die früheren Marina-Entwürfe B bis H, das Comic-PDF und die Zwischenstände der Testbilder. Die fertigen Comic-Bilder in `assets/` sind der verlässlichste Stilanker für neue Bilder.

## Stand 22.12.2026: Einschläge, Aufprall, Klang, Tempo
- **Treffer:** `surface()` in `src/game.js` ermittelt per Strahl den echten Auftreffpunkt. `rockImpact` (Glutfleck, Splitter, Staub), `shatter` (Fels zerbricht), `hullImpact` (Funken am Rumpf). Zeichner dazu in `src/blast.js` (`chip`, `mark`, `dust`) und `src/fx.js` (`Streaks` für Laser und Funken, `shock` für Druckwellen).
- **Aufprall:** `checkSolids()` schaut entlang der Flugbahn, `collide()` lässt abprallen und dreht das Schiff in rund einer Sekunde weg (`P.auto`). Felsen unter Radius 11 zerschellen.
- **Sprung** am Anfang und Ende jedes Einsatzes: `updateJump`, Dauer `JUMP`.
- **Laserfarben:** eigene Seite rot (`src/data.js`), Gegner grün (in `updateFighter`/`updateStatic`).
- **Klang:** `werkzeuge/klang/effekte.py` und `musik.py` ändern, ausführen, neu bauen. Musik je Szene: `setScene` (Titel/Hangar `music_theme`, Comic `music_hangar`, Einsatz `music_battle`, Bosse `music_boss`).
- **Tempo:** `adapt()` senkt die Auflösung, wenn es ruckelt; `warmUp()` bereitet im Menü Texturen und Shader vor.
- **Tests:** `node serve.mjs`, dann `werkzeuge/tests/aufprall.cjs` und `werkzeuge/tests/durchspielen.cjs <Adresse> 0 1 2 …`.
- `werkzeuge/tests/steuerung.cjs <Adresse> pc|tablet|handy|handyquer [Bildordner]` prüft Steuerung und Pausemenü mit echten Eingaben. Regel (Marvin, 23.12.2026): Am PC steuert nur die Tastatur, die Maus schießt nur. Pause (Esc oder Pauseknopf) zeigt Steuerung und alle Einstellungen.
- `werkzeuge/tests/gefecht.cjs <Adresse> 1 2 … | wellen`: ein einfacher Pilot spielt selbst und misst Dauer und Abstände. Regel (Marvin, 24.12.2026): keine Begleiter von Anfang an (nur als Upgrade im Wellen-Gefecht), Gegner starten weit vorn (rund 850 bis 1150) und halten Abstand.
- `werkzeuge/tests/bildpunkte.cjs <Adresse> 0 1 2 …` sucht ungültige Bildpunkte. Nach jeder Änderung an Shadern laufen lassen: Ein einziger ungültiger Punkt wird auf echten Grafikkarten zu einem schwarzen Rechteck über dem Schiff (Fehler vom 23.12.2026). Regel: Die Basis von `pow()` nie negativ werden lassen.

## Stand 24.12.2026 (abends): Zusatzgrafik

- `src/grafik.js`: Lichtblitze (`Lichter`, feste Zahl: Hoch 3, Mittel 2, Niedrig 0), Schatten um Marc (`Schatten`, nur Hoch), Schildwelle (`Schilde`), Druckwelle im Bild (`Druck`, rechnet im `HeatShader` mit), Planeten mit Wolken und Nachtlichtern (`planetMat`), zweite Sternebene (`Sterne`), feste Leuchtfarbe je Gegnerart (`ART`).
- `src/verdeckung.js` ist erzeugt: nach Änderungen an `assets/models` `node werkzeuge/verdeckung-berechnen.cjs` ausführen, sonst fehlt die Verdunklung in Fugen (kein Fehler, nur flacher). `assets/planet_extra.jpg` kommt aus `werkzeuge/planet-karte.py`.
- Aufladen vor schweren Schüssen (`aufladen`) ist nur Anzeige, der Schusszeitpunkt hängt allein an `e.cd`.
- Einstellungen „Wackeln“ (`set.shake`) und „Starke Blitze“ (`set.blitz`); Vorgabe aus, wenn das Gerät reduzierte Bewegung wünscht.
- Prüfen: `werkzeuge/tests/grafik.cjs <Adresse> low medium high`, Bildvergleich `werkzeuge/tests/vorher-nachher.cjs <Adresse> <Bildvorsatz>`.
- Vorschau statt Live: `VORSCHAU=1 bash werkzeuge/deploy-netlify.sh` lädt auf eine eigene Adresse, die Live-Seite bleibt unverändert. Neue Grafik erst nach Marvins Test live stellen.
- Tablet: `werkzeuge/tests/tablet.cjs <Adresse> bedienung stoerung menue lage:1180x820` prüft mit echten Mehrfinger-Eingaben. Tasten im Einsatz müssen auf `touchstart` hören, `onclick` kommt nicht an, solange der andere Daumen lenkt (war beim Waffenwechsel so). Nach Anruf, Sperre oder App-Wechsel löst `allesLos()` alle Tasten, nach Grafikverlust wird das Umgebungslicht neu berechnet.

## Stand 25.12.2026: Steuerung auf dem iPad

- **Fehler:** iPadOS vergibt auch negative Fingernummern (`Touch.identifier`). Der Code nutzte `stickId < 0` als „kein Finger“, der Knopf wanderte mit, das Schiff blieb stur. „Kein Finger“ ist jetzt `null`. Test: `werkzeuge/tests/tablet.cjs <Adresse> fingernummer`.
- **Live ist nicht gleich dieser Zweig:** Live läuft Fassung `66e6174672`, Quelltext in Commit `c798d80562` (Stand 24.12. plus Tablet-Korrekturen, ohne Zusatzgrafik). Dieser Zweig enthält zusätzlich die neue Grafik und liegt auf der Vorschau-Adresse, Freigabe durch Marvin steht aus.
