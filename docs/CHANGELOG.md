# Changelog

## 2.1.0 – 2026-12-04 · Barcode-Scanner überall + App-Store-Vorbereitung
- **Eigener Barcode-Leser** (`src/nutrition/barcode.ts`) für EAN-13, EAN-8, UPC-A und UPC-E. Er braucht keine Browser-Schnittstelle und läuft deshalb **auch in Safari und Chrome auf dem iPhone** sowie in der späteren App-Store-Version.
  - Technik: adaptive Schwelle aus lokalem Min/Max, Kanten mit Subpixel-Genauigkeit, je 28 Zeilen und Spalten, beide Leserichtungen, Prüfziffer, Bestätigung über zwei Kamerabilder.
  - Liest Codes ab etwa 1,6 px pro Strich, schräg bis 8°, kopfüber, hochkant, unscharf, verrauscht und bei Licht-Verlauf. Braucht etwa 4 ms pro Kamerabild.
  - Wo der Browser einen eingebauten Detektor hat (Chrome auf Android, Windows, macOS), wird dieser genutzt.
- **Scanner-Oberfläche:** Live-Kamera mit Rahmen und Scanlinie, Licht-Schalter (wo die Kamera eine Lampe hat), **Foto-Fallback** (Barcode aus Foto lesen) und Nummer eintippen.
- **Wochenplan:** Proteinquellen werden bei großen Portionen höchstens 1,5-fach vergrößert, die Feinjustierung bringt das Protein in den Korridor 90–120 %.
  - Ergebnis über alle Profile: Kalorien ±3 %, Protein höchstens 120 % des Ziels (vorher bis 160 %), keine Zutat über 450 g.
- **Trainings- und Ruhetag:** Nach einem Training gilt automatisch das höhere Trainingstag-Ziel, mit zusätzlichen Kohlenhydraten, auch im Plan. An vergangenen Tagen ohne Training gilt das Ruhetag-Ziel.
- **App-Store-Vorbereitung mit Capacitor 8:**
  - `capacitor.config.json` und die native Brücke `src/native/bridge.ts`: Taptic-Engine-Haptik und Benachrichtigung bei Pausenende, im Browser mit automatischem Fallback.
  - Kein Service Worker in der App.
  - `scripts/native-setup.mjs` trägt Kamera- und Foto-Begründungen ein und setzt Hochformat und Verschlüsselungsangabe (iOS) bzw. die Berechtigungen (Android).
  - App-Icon 1024 px ohne Transparenz und Splash in `assets/`, Store-Screenshots mit 1320 × 2868 px (`e2e/store-screenshots.mjs`).
  - Anleitung `docs/APPSTORE.md` und Datenschutzerklärung `docs/DATENSCHUTZ.md`.
- Tests: 70 Unit-Tests (neu: Barcode, native Brücke, Planer mit echten Rezepten). Neuer E2E-Test `e2e/barcode.mjs` mit künstlicher Kamera in Chrome, also dem echten Kamera-Ablauf und dem eigenen Leser.

## 2.0.0 – 2026-12-04 · Ernährung & Trainings-Coach (Auftrag: docs/prompts/2026-12-03-liftrank-2.0.md, Analyse: docs/research/wettbewerb.md)
- **Neuer Tab „Ernährung“:** Kalorien-Ring, Makros, Ballaststoffe, Zucker, Wasser. Tage vor- und zurückblättern. Einträge bearbeiten und löschen (mit Rückgängig). „Gestern wiederholen“, Schnell-Eintrag nur mit kcal, eigene Lebensmittel, Favoriten und Zuletzt-Liste.
- **Ziel-Assistent:** Ziel (Aufbau, Halten, Abnehmen), Größe, Gewicht, **Körperfettanteil (KFA)**, Zielgewicht mit Prognose, Tempo, Alltag, Trainingstage, Ernährungsform (alles, pescetarisch, vegetarisch, vegan), laktose- und glutenfrei, Ausschlüsse (Nüsse, Schwein, Fisch, Ei, Soja), 3–5 Mahlzeiten.
  - Formeln: IOM für Jugendliche; ab 19 Mifflin-St Jeor bzw. Katch-McArdle, wenn der KFA bekannt ist.
- **Adaptiver Verbrauch:** Nach etwa zwei Wochen Tagebuch und Wiegen misst LiftRank den echten Verbrauch und passt das Ziel automatisch an. Der Wochenbericht zeigt Ø kcal, Ø Protein und den Gewichtstrend.
- **Automatischer Ernährungsplan:** 7-Tage-Plan aus 141 Rezepten, auf Kalorien (±3 %) und Protein abgestimmt.
  - Gerichte tauschen, Rezeptschritte ansehen, mit einem Tipp als gegessen eintragen.
  - **Einkaufsliste** nach Kategorien, abhaken, kopieren oder teilen.
- **902 Lebensmittel offline** in 26 Kategorien: geprüfte Nährwerte, Portionsgrößen, Tags. Die Suche verzeiht Tippfehler und Umlaute.
  - Dazu **Markenprodukte online** über Open Food Facts, per Suche und per Barcode (Kamera-Scan auf Android/Windows, Nummer eintippen auf dem iPhone).
- **Schutzgrenzen für Jugendliche:**
  - höchstens 0,5 kg Abnahme pro Woche, Defizit höchstens 15 %
  - nie unter 85 % des Bedarfs und nie unter 1.500 kcal
  - Protein höchstens 2,0 g/kg, Zielgewicht nie unter BMI 18,5
  - Hinweise auf Eltern/Ärztin und das BIÖG-Beratungstelefon
- **Trainings-Coach:**
  - Progressions-Vorschlag pro Übung (doppelte Progression, Deload bei Stagnation), mit einem Tipp übernehmbar.
  - **Scheibenrechner** für Multipresse, Plate-Loaded und Langhantel.
  - **Muskeln diese Woche:** harte Sätze pro Muskel mit Zielbereich und Erholungs-Punkt.
- **Fertige Programme:** Ganzkörper 3×, Ober-/Unterkörper 4×, Push · Pull · Beine – aus deinen Geräten.
- **Körpermaße** im Profil (Arm, Brust, Taille, Hüfte, Oberschenkel, Wade) mit Verlauf.
- **Coins fürs Training:** +5 pro Trainingstag, +15 pro Rang-Aufstieg.
- Navigation: Training · Ernährung · Ranking · Verlauf · Profil. „Übungen“ ist über Training und Profil erreichbar. „Heute getankt“ (Protein und kcal) erscheint auf der Trainingsseite.
- **Unabhängiges Code-Review (25 Befunde) eingearbeitet:**
  - Untergewicht oder erreichtes Zielgewicht schalten automatisch auf „Halten“. Das Zielgewicht wird nie unter BMI 18,5 gespeichert, und Eingaben werden auf den erlaubten Bereich begrenzt.
  - Der adaptive Verbrauch wird per Regression über mindestens 8 Wiegungen bestimmt. Bei Jugendlichen gilt die 85-%-Grenze immer gegenüber der Formel. Auch der Ruhetag hält die Untergrenzen.
  - Der Wochenplan bleibt stabil: Gerichte werden festgeschrieben, und Tauschen ändert nur das eine Gericht. Kein Gericht kommt an zwei Tagen hintereinander, keine Riesenportionen, Ersatz bei fehlenden Frühstücksgerichten.
  - Coins für Rang-Aufstiege gibt es je Übung und Stufe nur einmal, die Tagesgrenze gilt nach lokaler Zeit.
  - Weitere Korrekturen:
    - Coach: richtige Wiederholungsbereiche, kein Fehlalarm-Deload.
    - Körpermaße werden nicht mehr mit alten Werten vorbelegt.
    - Geburtsdatum im Assistenten, wenn es fehlt.
    - Tageswechsel nach Mitternacht.
    - ml in der Einkaufsliste, 0-kcal-Produkte von Open Food Facts.
    - Bessere Suchreihenfolge: „Milch“ zeigt Milch, nicht Milchreis.
    - Keine doppelten Programme, Datenbank-Upgrade über mehrere Tabs.
- **UI-Typprüfung:** `tsconfig.ui.json` mit einer React-Ersatzdeklaration prüft jetzt auch alle `.tsx`-Dateien (`npm run typecheck`).
- 58 Unit-Tests. Neuer E2E-Test `e2e/nutrition.mjs` mit 13 Prüfungen je Gerät (iPhone und Desktop). Alle Designs geprüft.

## 1.3.0 – 2026-12-03 · Coins, Login-Streak & Coin-Shop (Auftrag: docs/prompts/2026-12-03-coins-und-shop.md)
- **Tagesbelohnung:** 10 Coins pro Tag, Wochenbonus 25/30/35/40, alle 50 Tage Meilenstein (100, danach 250), Tag 365: 1000. Cinematisches Belohnungs-Sheet mit Wochenleiste, fliegenden Coins und nächstem Meilenstein.
- **Streak-Schutz** (75 Coins, max. 2) rettet verpasste Tage. Zurückgestellte Uhr bringt nichts.
- **Coin-Shop:** 3 Designs (Polarlicht 350, Smaragd-Club 450, Carbon Rosso 550), 3 Logos (Carbon-Blitz 120, Chrom-Krone 180, Lorbeer 250), 3 Widgets (Wochenringe 150, Nächstes Ziel 200, Rang-Uhr 300). Kaufen mit Bestätigung, Aktivieren/Wechseln, Buchungsverlauf.
- Themes über `data-theme` + CSS-Variablen (Akzent-RGB, Flächen, Display-Schrift, Hintergrund-Effekt). Logo tauscht In-App-Logo, Intro, Favicon und iPhone-Home-Symbol (beim erneuten Hinzufügen).
- Wallet im Backup. 9 neue Unit-Tests (34 gesamt), E2E erweitert (Belohnung, Käufe, alle Designs).

## 1.2.0 – 2026-12-03 · Trainingspläne & neue Muskelkarte (Auftrag: docs/prompts/2026-12-03-trainingsplaene-und-muskelkarte.md)
- **Trainingspläne:** beliebig viele Pläne anlegen, bearbeiten, duplizieren, löschen (mit Rückgängig). Übungen per Mehrfachauswahl aus dem Pool (Suche, Muskel-Filter), Arbeits- und Aufwärmsätze pro Übung, Reihenfolge. Zuletzt genutzter Plan steht oben. „Als Trainingsplan speichern“ nach freiem Training. Trainings merken sich ihren Plan (`templateId`).
- **Muskelkarte:** Körper komplett aus Muskel-Segmenten mit geteilten Kanten, gespiegelt; keine Silhouette darunter. Trainierte Gruppen mit Rangfarben-Verlauf und Leuchten, Legende nur mit vorkommenden Stufen, Tastatur- und Screenreader-Bedienung.
- E2E-Test erweitert (Plan anlegen → starten → Übungen und Sätze stimmen, Plan im Backup).

## 1.1.0 – 2026-12-03 · Elo 2.0 + Luxus-Redesign
- **Elo 2.0:** eigene 2000-Ziele je Übung (Gewicht × 10 Wdh.), progressive Kurve oberhalb des Medians, Übungen ohne Vergleichsdaten (Schulterdrücken, Seitheben, Klimmzüge, Dips, Kreuzheben) jetzt rankbar, Ziel im UI änderbar, Migration bestehender Daten. 25 Unit-Tests.
- **Design „Monaco bei Nacht“:** Mitternachtsblau/Pflaume statt Schwarz, Champagner-Gold, Serifen-Typografie, Licht-Hintergrund mit Filmkorn, schwebende Tab-Kapsel, Metall-Rang-Abzeichen mit Licht-Halo, Intro, cinematischer Rang-Aufstieg, neue Gold-Icons.

## 1.0.0 – 2026-12-02 · Phasen 1–4 + große Teile von Phase 5

**Phase 1 – Setup:** esbuild-Build mit gehashten Assets, PWA-Manifest, Service Worker (Offline-Cache, Update-Hinweis „Neu laden“), Icons, lokaler Server, GitHub-Pages-Workflow, Deploy-Anleitung.

**Phase 2 – Daten & Logging:** IndexedDB-Schicht mit Schema-Version, Seed „Mein Gym“ (11 Übungen, 7 Geräte) + 13 weitere Übungen, Vorlage „Oberkörper“. Workout-Logging mit Satz-Typen, Platzhaltern aus dem letzten Training, Abhaken, Aufwärmsatz-Vorschlag, RIR, einarmige Sätze, Notizen, Reihenfolge, Pausentimer (zeitstempelbasiert, ±15 s), Live-PR-Markierung. Körpergewicht mit Verlauf. Backup-Export/-Import (JSON) mit Validierung, CSV-Export, Backup-Erinnerung nach 14 Tagen. Onboarding inkl. „Geräte prüfen“ und Installationsanleitung.

**Phase 3 – Referenzdaten:** 13 Strength-Level-Tabellen + abgeleitete Schrägbank an der Multipresse, Altersfaktor 0,91 (Symmetric Strength), Build-Skript mit Monotonie-Prüfung und Log-Normal-Fit.

**Phase 4 – Ranking-Engine:** e1RM, Lasttypen (Multipresse inkl. 13,6 kg Stange, Scheiben, Steckgewicht, Kabel, Kurzhantel, Körpergewicht), Interpolation nach Körpergewicht, Perzentil, Elo, Stufen, Konfidenz mit Begründungen, Muskelgruppen/Gesamt (fehlende Gruppen werden ausgewiesen), 90-Tage-Fenster + Allzeit, „+X kg bis zur nächsten Stufe“, „Gerät ausgereizt“, Elo-Verlauf. 19 Unit-Tests.

**Phase 5 (teilweise):** Elo- und e1RM-Diagramme, Rekorde (e1RM, schwerster Satz, 1/3/5/10RM, Volumen), Muskelkarte, Kalender-Heatmap, Wochen-Streak, eigene Rang-Abzeichen, Rang-Aufstieg mit Konfetti, Zusammenfassung nach dem Training, Desktop-Layout mit Seitenleiste.

**Tests:** Unit 19/19 · E2E (iPhone 13 + Desktop): Onboarding → Training → Ranking → Toggle → Backup → Offline-Neustart, keine Konsolenfehler.
