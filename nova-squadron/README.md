# Trade Force (Nova Squadron)

3D-Weltraum-Shooter im Browser (three.js). Handelsverband gegen Unternehmerverband: der Krieg um das Essen-System.

- Story-Einstieg und Flugschule (Rolle, Schub und Bremse, Looping, Wende, Waffenwechsel, Nova-Welle)
- Wellen-Gefecht als Hauptspiel: nach jeder Welle eines von zwei Upgrades, jede fünfte Welle ein Boss mit Sonder-Upgrade
- Story „Der Krieg um Essen“ in acht Kapiteln, jedes mit Comic-Seite vorab (Held: Marc Heistermann vom Handelsverband)
- Waffen überhitzen bei Dauerfeuer kurz; jeder Gegnertyp hat einen eigenen Zerstörungsklang
- Einsätze mit mehreren Phasen (Abfangen, Bojenjagd im Asteroidengürtel, Geleitschutz, Kreuzer, Elitestaffel, Flaggschiff) und ein Endlos-Gefecht
- Fünf Waffen, sieben Upgrades, drei Schiffe, Flügelleute
- Unendlich Munition und unendlich Leben: fällt der Schild auf null, zündet ein Notschild, der Einsatz läuft weiter
- Steuerung: WASD oder Pfeiltasten (die Maus steuert nicht), Leertaste oder linke Maustaste feuert, Umschalt Schub, C Bremse, Q/E Rolle, R Looping, X Wende, F Nova-Welle, 1–5 Waffe, Esc Pause mit Steuerung und Einstellungen; auf dem Handy linker Daumen und Tasten rechts

## Starten

    node serve.mjs        # http://127.0.0.1:8188/

Zum Spielen ohne Server: `dist/Trade-Force.html` (eine Datei, erzeugt mit `node build-standalone.mjs`, braucht esbuild).

`page.html` ist die Quelle (auch für die Artifact-Fassung), `node build.mjs` erzeugt daraus `index.html`.

## Herkunft

- Code, Schiffsmodelle (prozedural), Musik und Effekte: eigens für dieses Spiel geschrieben
- Explosionen: Feuerball-Shader und 3D-Trümmer (`src/blast.js`); Asteroiden aus Fraktal-Rauschen mit Einschlagkratern
- Comic-Bilder (`assets/c_*.jpg`), Himmel, Planeten, Titelbild, Gesteins- und Solarzellentextur: mit Higgscheap (GPT Image 2) erzeugt, `assets/`
- three.js r170 (MIT) in `vendor/`
- Geräusche: eigene Klangsynthese, `python3 werkzeuge/klang/effekte.py` schreibt `src/klang.js` (43 Klänge, keine Film- oder Serienaufnahmen)
- Heldenmarsch (`music_theme`) und Marsch der Gegenseite (`music_boss`): eigene Kompositionen, `python3 werkzeuge/klang/musik.py`; Instrumente aus FluidR3 GM (MIT-Lizenz)
- Musik: „Imminent Threat“ von Matthew Pablo (matthewpablo.com), CC BY 3.0, und „Dark Orchestra“ von szegvari, CC0; beide aus https://github.com/naev/naev-artwork-production (`snd/SOUND_LICENSE.yaml`), als MP3 in `assets/`
- Eigene Entwürfe und Namen; keine Schiffe, Figuren oder Marken aus Filmen übernommen
