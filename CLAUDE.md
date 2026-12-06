# Projekt-Prompt: „LiftRank“ – Gym-Tracker mit Elo-Ranking (iOS + Windows)

> **Für den Agenten:** Du baust dieses Projekt eigenständig von Grund auf. Lies dieses Dokument vollständig, bevor du Code schreibst. Lege es zusätzlich als `CLAUDE.md` (bzw. `AGENTS.md`) ins Repo-Root, damit jeder spätere Agent denselben Kontext hat. Triff vernünftige Entscheidungen selbst, statt nachzufragen, und dokumentiere jede nicht-triviale Entscheidung in `docs/DECISIONS.md` (Datum, Entscheidung, Begründung, Alternativen). Frag nur nach, wenn eine Entscheidung nicht rückgängig zu machen ist.

---

## 1. Ziel in einem Satz

Eine schöne, flüssige, offline-fähige Trainings-App, in der der Nutzer seine Übungen/Maschinen anlegt, Arbeits- und Aufwärmsätze (Gewicht × Wiederholungen) sowie sein Körpergewicht trackt und für jede Übung, jede Muskelgruppe und insgesamt einen **Elo-Wert von 0–2000** bekommt – wahlweise im Vergleich mit **17-jährigen trainierenden Männern** oder mit **trainierenden Männern allgemein**.

## 2. Nutzer & Kontext

- Primärnutzer: männlich, 17 Jahre, trainiert aktiv im Gym. Sprache der UI: **Deutsch**. Einheiten: **kg** (lb optional umschaltbar).
- Geräte: **iPhone (iOS/Safari)** und **Windows-PC**. Kein Mac vorhanden → keine native iOS-Entwicklung mit Xcode, kein App-Store-Zwang.
- Vorbild für Funktionsumfang und Gefühl: die App **„Liftoff – Ranked Gym Workouts“** (Ränge pro Übung und Muskelgruppe, Body-Graph, Streaks, Fortschritt). **Wichtig:** Liftoff ist eine kommerzielle, geschlossene App – es gibt **keinen öffentlichen Quellcode**. Orientiere dich nur an öffentlich sichtbaren Features und UX-Mustern (App-Store-Beschreibung, Screenshots). Kopiere **keine** Namen, Logos, Icons, Grafiken, Texte oder Rang-Bezeichnungen von Liftoff. Als offene Code-Referenzen für Architektur-Ideen darfst du dir Open-Source-Tracker ansehen, z. B. `github.com/astashov/liftosaur` (PWA) oder `github.com/LiamMorrow/LiftLog` – Lizenz beachten, nichts 1:1 übernehmen.

## 3. Plattform- und Tech-Entscheidung (verbindlich)

**Progressive Web App (PWA)**, ein Codebase für beide Plattformen:

- iOS: In Safari öffnen → „Teilen“ → „Zum Home-Bildschirm“ → startet im Vollbild wie eine native App, funktioniert offline.
- Windows: In Edge/Chrome öffnen → „App installieren“ → eigenes Fenster, Startmenü-Eintrag, offline.
- Optional später (Phase 6): Windows-`.exe` via **Tauri** aus demselben Frontend.

**Stack:**
- **Vite + React 18 + TypeScript (strict)**
- **Tailwind CSS** + eigene Design-Tokens; Animationen mit **Framer Motion**
- **Dexie.js** (IndexedDB) als lokale Datenbank – **local-first**, keine Pflicht-Anmeldung
- **vite-plugin-pwa** (Workbox) für Service Worker, Manifest, Offline-Cache, Update-Hinweis
- **Recharts** oder **uPlot** für Diagramme
- **Zustand** für UI-State, **React Router** für Navigation
- **Vitest** (Unit), **Playwright** (E2E inkl. iPhone-Viewport), **ESLint + Prettier**
- Hosting: **GitHub Pages, Netlify oder Vercel** (kostenlos, HTTPS ist Pflicht für PWA). Schreibe eine Schritt-für-Schritt-Anleitung `docs/DEPLOY.md` für einen Laien.

**iOS-Besonderheiten, die du lösen musst:**
- `navigator.storage.persist()` anfragen; iOS kann Daten nicht installierter Websites löschen → Nutzer im Onboarding zur Installation auf den Home-Bildschirm anleiten.
- **Backup:** JSON-Export/-Import (Datei teilen/speichern) + automatische Erinnerung „Backup machen“ alle 14 Tage. CSV-Export für Sätze.
- **Geräte-Sync** (iPhone ↔ PC) in v1 über Export/Import. Architektur so bauen (Repository-Layer, UUIDs, `updatedAt`, Soft-Deletes), dass in Phase 6 ein optionaler Cloud-Sync (z. B. Supabase) ohne Umbau ergänzt werden kann.
- iOS Safari unterstützt die Vibration-API **nicht**. „Haptik“ daher primär über Mikro-Animationen, Druck-Feedback (Scale/Spring), Sounds optional; echte Vibration nur, wo verfügbar (Feature-Detection). Safe-Areas (`env(safe-area-inset-*)`), keine Zoom-Sprünge bei Inputs (Font-Size ≥ 16 px), große Touch-Ziele (≥ 44 px).

## 4. Funktionsumfang

### 4.1 Übungen & Maschinen
- Übungsbibliothek, vorbefüllt mit den **11 Übungen aus dem Gym des Nutzers** (Abschnitt 9, Bereich „Mein Gym“ – das ist der Startbildschirm der Bibliothek). Gängige Grundübungen kommen in einen zweiten, standardmäßig eingeklappten Bereich „Weitere Übungen“.
- Jede Übung hat: `id`, `name` (DE), `category` (`smith | plateMachine | stackMachine | cable | dumbbell | barbell | bodyweight | assisted`), `equipment` (`{ brand, model?, notes }`), `primaryMuscles[]`, `secondaryMuscles[]`, `loadType` (`smithPlates` | `platesTotal` | `stack` | `cableStack` | `dumbbellSingle` | `total` | `bodyweightPlus` | `assisted`), `barWeightKg?` (Multipresse), `maxStackKg?`, `cableRatio?`, `attachment?` (z. B. V-Griff, gerade Stange), `inclineDeg?`, `unilateral` (bool), `standardsKey`, `calibrationFactor` (Standard 1,0, siehe 5.6), Notiz, Foto optional.
- Gerät-Details sind im UI pro Übung unter „Geräte-Einstellungen“ editierbar (Stangengewicht, Max-Gewicht, Seilzug-Übersetzung, Winkel). Diese Werte beeinflussen das Ranking; Änderungen lösen eine Neuberechnung aus.
- Nutzer kann eigene Übungen/Maschinen anlegen, bearbeiten, archivieren.
- Suche, Filter nach Muskelgruppe und Gerätetyp.

### 4.2 Workout-Logging (Kernfeature, muss perfekt sein)
- Workout starten (leer oder aus Vorlage), Übungen hinzufügen, Reihenfolge per Drag & Drop.
- Pro Satz: **Typ** (`Aufwärmen` | `Arbeitssatz` | `Drop-Set` | `bis Versagen`), **Gewicht**, **Wiederholungen**, optional **RIR/RPE**, Abhaken-Button.
- Vorherige Werte („Letztes Mal: 60 kg × 8“) direkt neben jedem Satz; „Satz kopieren“ mit einem Tipp.
- Aufwärmsätze: optional automatisch vorschlagen (z. B. 40/60/80 % des Arbeitsgewichts). **Aufwärmsätze zählen nie fürs Ranking und nicht ins Volumen-Ranking** (Volumen separat anzeigbar).
- Pausentimer, startet automatisch nach Abhaken; läuft weiter, wenn die App kurz im Hintergrund ist (Zeitstempel-basiert, nicht Intervall-basiert).
- Eingabe mit Zahlen-Stepper (+/− 1,25 / 2,5 / 5 kg) und nativer Zahlentastatur (`inputmode="decimal"`, Komma **und** Punkt akzeptieren).
- Laufendes Workout überlebt App-Neustart (sofortiges Speichern jeder Änderung).
- Workout-Zusammenfassung am Ende: Dauer, Volumen, neue PRs, Elo-Veränderungen (+/−) mit Animation.
- Vorlagen/Routinen (z. B. Push/Pull/Legs) speichern und wiederverwenden.

### 4.3 Körpergewicht & Profil
- Profil: Geburtsdatum (→ Alter automatisch), Geschlecht (vorerst männlich, Datenmodell offen halten), Körpergröße, Trainingserfahrung.
- Körpergewicht-Log mit Datum, Diagramm (Rohwerte + 7-Tage-Durchschnitt).
- Für Rankings wird das **Körpergewicht zum Zeitpunkt des Satzes** verwendet (letzter Eintrag ≤ Satzdatum; ohne Eintrag: Profilwert).

### 4.4 Fortschritt
- Pro Übung: Verlauf von geschätztem 1RM (e1RM), bestem Satz, Volumen; PR-Liste (1RM, 3RM, 5RM, 10RM, bestes Volumen).
- Elo-Verlauf pro Übung, Muskelgruppe und gesamt (Liniendiagramm, Zeitraum wählbar).
- Kalender-Heatmap der Trainingstage, Streak (Wochen in Folge mit ≥ N Trainings, N einstellbar).
- **Body-Map** (eigene SVG-Illustration Vorder-/Rückseite), Muskelgruppen nach Rang eingefärbt.

### 4.5 Rankings & Vergleichsmodus
- Pro Übung, pro Muskelgruppe und gesamt: Elo (0–2000), Rang-Stufe, Perzentil („stärker als 73 % der …“), Abstand zur nächsten Stufe in kg („+4,5 kg bis Gold“).
- **Gut sichtbarer Toggle-Button** (Segmented Control, oben im Ranking-Screen und im Profil), der den Vergleich umschaltet:
  1. **„Altersgruppe (17)“** – Vergleich mit trainierenden 17-jährigen Männern. Das Alter kommt aus dem Profil; die Altersgruppe ist konfigurierbar, Standard 17.
  2. **„Alle Männer“** – Vergleich mit trainierenden erwachsenen Männern allgemein.
- Umschalten animiert alle Werte (Zahlen zählen hoch/runter). Der gewählte Modus wird gespeichert.
- Jede Ranking-Ansicht hat ein ⓘ, das erklärt, woher die Referenzdaten stammen und wie sicher der Wert ist (siehe 5.5).

## 5. Ranking-System (präzise Spezifikation)

### 5.1 Warum „Elo“ hier ein Perzentil-Mapping ist
Klassisches Elo entsteht aus Duellen. Hier gibt es keine Duelle, deshalb wird die Elo-Skala **aus dem Perzentil** abgeleitet – und zwar mathematisch konsistent mit der Elo-Formel: Ein Elo-Wert R bedeutet, dass man gegen einen zufälligen Lifter der Vergleichsgruppe (Median = 1000) mit Wahrscheinlichkeit p „gewinnt“ (= mehr hebt).

```
Elo-Erwartungswert:  p = 1 / (1 + 10^((1000 − R) / 400))
umgestellt:          R = 1000 + 400 · log10( p / (1 − p) )
anschließend:        R = clamp(R, 0, 2000), gerundet auf ganze Zahlen
```

Daraus ergibt sich ungefähr:

| Perzentil p | Elo |
|---|---|
| 1 % | ≈ 202 |
| 5 % | ≈ 488 |
| 20 % | ≈ 759 |
| 50 % | 1000 |
| 80 % | ≈ 1241 |
| 95 % | ≈ 1512 |
| 99 % | ≈ 1798 |
| ≥ 99,7 % | 2000 (Deckel) |

p wird vor der Formel auf [0,001; 0,9999] begrenzt. Die Funktion liegt in `src/ranking/elo.ts` und ist voll durch Unit-Tests abgedeckt.

### 5.2 Von Sätzen zur Leistungszahl
1. Nur Sätze vom Typ `Arbeitssatz`, `bis Versagen`, `Drop-Set` (erster Satz des Drops) zählen. **Aufwärmsätze nie.**
2. Geschätztes 1RM pro Satz: Bei 1 Wdh. = Gewicht. Bei 2–10 Wdh. Mittelwert aus **Epley** (`w · (1 + r/30)`) und **Brzycki** (`w · 36 / (37 − r)`). 11–15 Wdh.: nur Epley, Konfidenz „niedrig“. > 15 Wdh.: zählt nicht fürs Ranking.
3. Effektive Last je nach `loadType` (Eingabe-Konvention ist im UI bei jeder Übung als kleiner Hinweis sichtbar):
   - `smithPlates`: Nutzer gibt **aufgelegte Scheiben gesamt (beide Seiten)** ein; App addiert `barWeightKg` (Standard 13,6 kg, siehe Abschnitt 9).
   - `platesTotal`: Plate-loaded-Maschine, Nutzer gibt **Scheiben gesamt** ein; kein Grundgewicht addiert (unbekannt), Ausgleich über `calibrationFactor`.
   - `stack` / `cableStack`: **Zahl am Gewichtsblock**, so wie sie dort steht. Für das Ranking wird diese angezeigte Zahl verwendet (so loggen es auch die Nutzer der Referenzdatenbanken); `cableRatio` wird nur gespeichert und optional als „effektive Last“ angezeigt.
   - `dumbbellSingle`: Gewicht **einer** Kurzhantel (gleiche Konvention wie Strength Level).
   - `bodyweightPlus` = Körpergewicht + Zusatzgewicht; `assisted` = Körpergewicht − Unterstützung.
   - Einarmige Sätze an beidarmigen Geräten (z. B. Iso-Lateral-Presse mit einem Arm) werden geloggt, aber nicht gerankt.
   - Danach × `calibrationFactor`.
   - Wird `maxStackKg` erreicht und steigen die Wiederholungen über 15, zeigt die App: „Gerät ausgereizt – Ranking über Wiederholungen begrenzt“.
4. Maßgeblicher Wert pro Übung: **bestes e1RM der letzten 3 Wochen (21 Tage, seit 2.6.0; vorher 28)** („aktueller Rang“). Zusätzlich wird „Allzeit-Rang“ gespeichert und angezeigt.
5. Vergleichsgröße: Referenzdaten sind meist **nach Körpergewicht** gestaffelt. Interpoliere linear zwischen den Körpergewichts-Zeilen; außerhalb des Tabellenbereichs Randwerte verwenden und Konfidenz senken.

### 5.3 Vom 1RM zum Perzentil
Referenzdaten liefern pro Übung, Körpergewicht und Vergleichsgruppe Ankerpunkte (z. B. Strength-Level-Stufen bei ≈ 5 / 20 / 50 / 80 / 95 %, oder p50/p75/p90). Vorgehen:
- Passe eine **Log-Normal-Verteilung** an die Ankerpunkte an (ln(1RM) ist näherungsweise normalverteilt; Fit per kleinster Quadrate auf die Probit-Werte der Anker).
- Perzentil des Nutzers = Normal-CDF von `(ln(e1RM) − μ) / σ`.
- Speichere μ und σ vorab berechnet in den Standards-Dateien (Build-Skript), damit zur Laufzeit nur noch gerechnet wird.

### 5.4 Muskelgruppen- und Gesamt-Elo
- Muskelgruppe: gewichteter Mittelwert der Übungs-Elos (primäre Muskeln Gewicht 1,0, sekundäre 0,3), nur Übungen mit Daten der letzten 3 Wochen.
- Muskelgruppen: **Brust, Rücken, Schultern, Bizeps, Trizeps, Unterarme, Beine, Core** (Bizeps und Trizeps getrennt, weil der Nutzer viel Armtraining macht).
- Gesamt-Elo: gleich gewichteter Mittelwert über die Gruppen **mit Daten**; fehlende Gruppen werden ausgewiesen („5/8 Gruppen bewertet – Beine fehlen“), nicht als 0 gezählt. Unterarme und Core gehen mit halbem Gewicht ein. Der aktuelle Geräteplan des Nutzers hat **keine Bein- und Core-Übungen** – die App zeigt das einmalig freundlich als Hinweis an, ohne zu nerven.
- Rohwerte werden nicht im Nachhinein durch neue Referenzdaten überschrieben: Bei einem Datenupdate wird der Elo-Verlauf neu berechnet und ein Hinweis angezeigt.

### 5.5 Rang-Stufen (eigene Namen, nicht von Liftoff)

| Elo | Stufe | Farbe/Material |
|---|---|---|
| 0–399 | Eisen | dunkelgrau |
| 400–649 | Bronze | bronze |
| 650–899 | Silber | silber |
| 900–1149 | Gold | gold |
| 1150–1399 | Platin | türkis |
| 1400–1649 | Diamant | blau |
| 1650–1849 | Meister | violett |
| 1850–2000 | Legende | animierter Verlauf |

Jede Stufe hat 3 Unterstufen, aufsteigend I → II → III (seit 2.5.1; danach folgt die nächste Stufe mit I). Das Emblem wird von I (schlicht) bis III (alle Details) aufwendiger. Stufenaufstieg = Vollbild-Animation (Konfetti/Glow) – einmal pro Aufstieg, abschaltbar.

**Konfidenz-Anzeige** pro Wert: hoch (gute Referenzdaten, ≤ 10 Wdh.), mittel (Maschine mit Kalibrierung, Altersfaktor geschätzt), niedrig (11–15 Wdh., Körpergewicht außerhalb der Tabelle, keine direkte Datenquelle).

### 5.6 Maschinen – bekannte Schwäche, ehrlich behandeln
Maschinengewichte sind zwischen Herstellern nicht vergleichbar (Umlenkungen, Hebel, Schlittengewicht). Deshalb:
- Maschinen bekommen Referenzdaten der passendsten Maschinen-Variante (z. B. „Sled Leg Press“ vs. „Horizontal Leg Press“ sind verschieden!).
- Pro Maschine optionaler `calibrationFactor` (Standard 1,0) plus Feld „Schlitten-/Grundgewicht“, im UI erklärt.
- Maschinen-Rankings tragen standardmäßig Konfidenz „mittel“.

### 5.7 Elo 2.0 – eigene 2000-Ziele (gilt seit 2026-12-03, ersetzt 5.1 oberhalb von 1000)
- Jede Übung hat ein Ziel `eloCapWeight`: **dieses Eingabe-Gewicht × 10 Wiederholungen = 2000 Elo** (im UI unter Geräte-Einstellungen änderbar).
- 0–1000: Perzentil gegenüber der Vergleichsgruppe (wie 5.1). 1000–2000: `t = ln(e1RM/Median) / ln(Ziel-1RM/Median)`, `Elo = 1000 + 1000 · t^1,3` (progressiv schwerer). Ziel erreicht ⇒ exakt 2000.
- Übungen ohne Vergleichsdaten, aber mit Ziel: angenommener Median = 0,34 × Ziel-1RM, σ = 0,3; Konfidenz „niedrig“.
- Ziele des Nutzers: Multipresse-Schrägbank 200 (Scheiben), Brustpresse 200, Butterfly 145, Rudern 145, Latzug 145, Kabel-Curls 50, einarmige KH-Preacher 50, Preacher-Maschine 100, Hammer Curls 60, Bankdrücken 200, Schrägbank LH 200, Schulterdrücken 200, Seitheben 40, Klimmzüge +50, Dips +200, Kreuzheben 250. Trizeps-Kabel 50 (vom Agenten ergänzt = voller Block). Beine & Core: kein Ziel.

## 6. Referenzdaten – Recherche-Auftrag (eigene Phase, vor dem Ranking-Code)

Recherchiere öffentlich verfügbare Kraftstandards und erstelle daraus versionierte JSON-Dateien. **Jeder Zahlenwert braucht eine Quellenangabe** (URL, Abrufdatum, Stichprobenbeschreibung). Keine erfundenen Zahlen. Wo Daten fehlen, wird abgeleitet – und die Ableitung dokumentiert.

**Startpunkte (selbst prüfen und ergänzen):**
- **Strength Level** (strengthlevel.com): nutzergemeldete Gym-Lifts, Tabellen nach Körpergewicht **und nach Alter**, auch für viele Maschinen (Leg Press-Varianten, Lat Pulldown, Chest Press, Machine Shoulder Press, Leg Curl, Leg Extension, Cable Row …). Stufen entsprechen laut Seite ungefähr den Perzentilen 5/20/50/80/95. Achtung: selbstberichtet, eher stärkere Nutzerbasis.
- **Symmetric Strength** (bzw. Auswertungen davon, z. B. FitnessVolt „Age Curve of Strength“): Gym-Perzentile p50/p75/p90 nach Altersklasse, inklusive Klasse **„< 20“** – wichtigste Quelle für den Altersvergleich bei Squat/Bank/Kreuzheben.
- **OpenPowerlifting** (offener Datensatz, Wettkampf-Ergebnisse nach Alter, also auch 17-Jährige): nur als **Obergrenze / Elite-Anker** nutzen, weil Wettkampfathleten deutlich stärker sind als normale Gym-Gänger.
- **ExRx**-Standards, BarBend-, FitnessVolt-Tabellen: zur Plausibilitätsprüfung.
- Wissenschaftliche Literatur zu Kraftentwicklung bei Jugendlichen (z. B. Altersfaktoren, Reifung 15–19 Jahre) zur Begründung des Altersfaktors.

**Regeln für die zwei Vergleichsgruppen:**
- **„Alle Männer“** = trainierende Männer, Altersklassen ca. 18–39 zusammengefasst (Hauptstichprobe der Gym-Datensätze).
- **„Altersgruppe 17“** = trainierende männliche Jugendliche. Direkte Daten (Strength Level „by age“, Symmetric Strength „< 20“) bevorzugen. Für Übungen ohne Altersdaten (meist Maschinen): **Altersfaktor** aus den Grundübungen ableiten (Verhältnis Jugend-Median / Erwachsenen-Median, laut Symmetric-Strength-Auswertung grob 0,91–0,94) und dokumentiert anwenden. Faktor zentral in `data/standards/age-factors.json`.

**Format** (`data/standards/<standardsKey>.json`):
```json
{
  "standardsKey": "lat_pulldown",
  "unit": "kg",
  "version": "2026-12-01",
  "groups": {
    "men_all":   { "byBodyweight": [ { "bw": 60, "anchors": { "p5": 0, "p20": 0, "p50": 0, "p80": 0, "p95": 0 } } ] },
    "men_age17": { "byBodyweight": [ ], "derived": true, "derivation": "men_all × ageFactor 0.92 (siehe age-factors.json)" }
  },
  "sources": [ { "name": "", "url": "", "retrieved": "", "notes": "" } ]
}
```
Liefere außerdem `docs/DATA_SOURCES.md` (menschenlesbar: welche Quelle für welche Übung, Schwächen, Annahmen) und ein Skript `scripts/build-standards.ts`, das Anker validiert (monoton steigend!) und μ/σ vorberechnet.

## 7. Design & Gefühl

- **Leitbild (seit 2026-12-03): „Monaco bei Nacht“ – Luxus × Sport, cinematisch.** Mitternachtsblau #0E1326 → Pflaume #2B1631 statt Schwarz, Champagner-Gold (#EAD7A8 / #C9A35A) als Akzent, Elfenbein-Text #F5EEDF. Langsam treibender Licht-Hintergrund, feines Filmkorn, Vignette. Gold-Hairline-Rahmen, Glas-Flächen, schwebende Tab-Kapsel.
- Typografie: Serifen-Display für Überschriften und große Zahlen (`ui-serif` → „New York“ auf iOS, „Sitka“ auf Windows), System-Sans für Fließtext, **tabellarische Ziffern** für alle Zahlen. Keine ALL-CAPS-Labels.
- Kino-Momente sparsam: Intro einmal pro Sitzung, Rang-Aufstieg mit Lichtstrahlen, Letterbox-Balken und Gold-Konfetti.
- Bottom-Tab-Bar (iOS-typisch): **Training · Verlauf · Ranking · Übungen · Profil**. Auf Windows/Desktop: dieselbe App, breiteres Layout mit Seitenleiste.
- Bewegungen: Spring-Animationen für Satz-Abhaken (Häkchen + leichtes „Pop“), Zahl-Rollen bei Elo-Änderungen, sanfte Übergänge zwischen Screens. `prefers-reduced-motion` respektieren.
- Rang-Abzeichen als eigene SVG-Illustrationen, die den Stufennamen zeigen (seit 2.5, src/ui/components/Emblems.tsx): Amboss, Hoplitenhelm, Ritterhelm, Siegerpokal, Wächterschild, Brillant, Großmeister, Drache. Kein Fremd-Material.
- Leere Zustände mit klarer Handlungsaufforderung, nie leere Screens.
- Barrierefreiheit: Kontrast WCAG AA, Fokus-Ringe, Screenreader-Labels.
- Performance: Start < 1,5 s auf einem iPhone der letzten Jahre, 60 fps beim Scrollen, Lighthouse PWA/Performance/Accessibility ≥ 90.

## 8. Datenmodell (Dexie-Tabellen, alle mit `id: uuid`, `createdAt`, `updatedAt`, `deletedAt?`)

- `profile` (eine Zeile): birthDate, sex, heightCm, unit, comparisonMode (`age` | `all`), ageGroupOverride?
- `bodyweightEntries`: date, kg
- `exercises`: siehe 4.1
- `templates`: name, exerciseIds[], default sets
- `workouts`: startedAt, endedAt?, notes
- `workoutExercises`: workoutId, exerciseId, order
- `sets`: workoutExerciseId, order, type, weightKg, reps, rir?, completed, completedAt
- `rankingSnapshots`: date, scope (`exercise` | `muscle` | `overall`), scopeId, mode, elo, percentile, confidence – für den Elo-Verlauf
- Schema-Versionierung mit Dexie-Migrations von Anfang an.

## 9. Geräte und Übungen des Nutzers („Mein Gym“) – verbindliche Seed-Daten

Lege diese 11 Übungen in `data/exercises.seed.json` an, in genau dieser Reihenfolge (das ist auch die Standard-Reihenfolge der ersten Vorlage „Oberkörper“). Fast alle Geräte sind von **Hammer Strength** (gehört zu Life Fitness). Das genaue Modell ist bei einigen unsicher – deshalb ist im Onboarding ein kurzer Schritt „Geräte prüfen“ eingebaut, in dem der Nutzer im Gym Modell, Max-Gewicht und Stangengewicht bestätigen oder korrigieren kann (alles vorausgefüllt, ein Tipp auf „Stimmt“ reicht).

### 9.1 Übersicht

| # | Übung (Anzeigename) | Gerät | loadType | standardsKey (Strength Level) | Primär | Sekundär |
|---|---|---|---|---|---|---|
| 1 | Schrägbankdrücken an der Multipresse | Hammer Strength Smith Machine + Schrägbank ~40° | `smithPlates` | `smith_machine_incline_bench_press` (abgeleitet, s. u.) | Brust (oben) | Schultern (vorne), Trizeps |
| 2 | Brustpresse flach | Hammer Strength, Modell bestätigen | `platesTotal` oder `stack` | `chest_press` | Brust | Trizeps, Schultern |
| 3 | Butterfly | Hammer Strength Select Pectoral Fly (Steckgewicht, bis ca. 145 kg) | `stack` | `machine_chest_fly` | Brust | Schultern (vorne) |
| 4 | Rudern am Kabel (sitzend) | Hammer Strength Ruderstation, Steckgewicht bis ca. 135–145 kg | `stack` | `seated_cable_row` | Rücken | Bizeps, Schultern (hinten), Unterarme |
| 5 | Latzug | Hammer Strength Select Lat Pulldown, bis ca. 145 kg | `stack` | `lat_pulldown` | Rücken | Bizeps, Unterarme |
| 6 | Trizeps-Pushdown (V-Griff) | Hammer Strength Kabelturm, Rolle oben, V-Griff | `cableStack` | `tricep_pushdown` | Trizeps | – |
| 7 | Überkopf-Trizepsstrecken am Kabel (sitzend, V-Griff) | Kabelturm, Bank davor, V-Griff hinter dem Kopf, nach vorne/oben strecken | `cableStack` | `cable_overhead_tricep_extension` | Trizeps (langer Kopf) | – |
| 8 | Bizeps-Curls am Kabel (gerade Stange, beidarmig) | Kabelturm, Rolle ganz unten, gerade Stange | `cableStack` | `cable_bicep_curl` | Bizeps | Unterarme |
| 9 | Einarmige Preacher-Curls (Kurzhantel) | Freihantel + Preacher-Bank | `dumbbellSingle`, `unilateral: true` | `one_arm_dumbbell_preacher_curl` | Bizeps | Unterarme |
| 10 | Preacher-Curl-Maschine (beidarmig, Scheiben) | Hammer Strength Plate-Loaded Seated Biceps | `platesTotal` | `machine_bicep_curl` (Fallback: `preacher_curl`) | Bizeps | Unterarme |
| 11 | Hammer Curls (Kurzhantel) | Freihantel | `dumbbellSingle` | `hammer_curl` | Unterarme (Brachioradialis) + Bizeps (Brachialis) | – |

Muskel-Gewichtung für 11: Unterarme 1,0 und Bizeps 0,6.

Einseitige Übungen (Nr. 9, und Nr. 11, falls abwechselnd ausgeführt): Gewicht pro Hand eingeben. Das passt direkt zur Konvention der Referenzdaten, deshalb keine Umrechnung.

### 9.2 Gerätespezifische Regeln (wichtig für korrekte Rankings)

**Nr. 1 – Multipresse (Hammer Strength Smith Machine)**
- Laut Hersteller-Datenblatt (Life Fitness) liegt der **Startwiderstand bei 30 lb = 13,6 kg**; die Stange läuft in einem **7°-Winkel**. Setze `barWeightKg: 13.6`. Es gibt auch eine vertikale Plate-Loaded-Variante; im Onboarding fragen „Läuft die Stange schräg oder senkrecht?“ (Gewicht bleibt in beiden Fällen 13,6 kg, nur als Info speichern).
- Bankwinkel: Standard `inclineDeg: 40` (typischer Winkel für die obere Brust). Feld editierbar. Liegt der Wert über 55°, Hinweis zeigen: „Ab etwa 55° arbeitet vor allem die Schulter“ – Übung bleibt aber der Brust zugeordnet, solange der Nutzer nichts ändert.
- Referenzdaten: Strength Level hat „Smith Machine Bench Press“ (flach), aber vermutlich keine eigene Schrägbank-Multipresse. Ableitung: `smith_machine_bench_press × (incline_bench_press / bench_press)`; dieses Verhältnis liegt bei Strength Level ungefähr bei 0,88–0,90. FitnessVolt rechnet seine „Smith Incline Bench Press“ dagegen mit 0,72 × Bankdrücken – recherchiere, welcher Faktor besser begründet ist, entscheide dich, dokumentiere in `DECISIONS.md`. Konfidenz: mittel.

**Nr. 2 – Brustpresse flach (Hammer Strength)**
- Modell unsicher. Zwei wahrscheinliche Varianten, im Onboarding mit Foto/Beschreibung zur Auswahl:
  a) **Plate-Loaded Iso-Lateral Bench Press / Iso-Lateral Horizontal Bench Press** (Scheiben auf beiden Seiten, Arme unabhängig) → `platesTotal`, Scheiben beider Seiten zusammen eingeben.
  b) **Select Chest Press** (Steckgewicht) → `stack`.
- Einarmige Sätze (bei Iso-Lateral möglich) werden geloggt, aber nicht gerankt.
- Referenz: Strength Level „Chest Press“ (Maschine). Konfidenz: mittel.

**Nr. 3 – Butterfly (Hammer Strength, bis ca. 145 kg)**
- Wahrscheinlich **Select Pectoral Fly** oder die kombinierte **Pectoral Fly/Rear Deltoid**. `maxStackKg: 145` (Nutzer schätzt, im Onboarding bestätigen).
- Referenz: „Machine Chest Fly“. Konfidenz: mittel.

**Nr. 4 & 5 – Rudern am Kabel und Latzug (Hammer Strength, bis ca. 135–145 kg)**
- `maxStackKg` vorbelegt mit 145 (Rudern: Nutzer unsicher zwischen 135 und 145 → Onboarding fragt nach). Angezeigte Blockzahl eingeben.
- Referenzen: „Seated Cable Row“, „Lat Pulldown“. Konfidenz: hoch bis mittel (große Stichproben, Maschinen ähnlich).

**Nr. 6–8 – Kabelturm (Hammer Strength)**
- Kabeltürme und Functional Trainer haben oft eine **Übersetzung** (1:1, 2:1 oder 4:1); die Zahl am Block entspricht dann nicht der gefühlten Last. Feld `cableRatio` (Standard: „unbekannt“) mit Erklärung „Steht meist auf einem Aufkleber am Gerät“. Ranking nutzt trotzdem die **angezeigte Blockzahl** (siehe 5.2), weil die Referenzdaten so geloggt sind. Ist die Übersetzung 2:1 oder höher, Konfidenz auf „niedrig“ setzen und im ⓘ erklären.
- Alle drei Kabelübungen teilen sich dasselbe Gerät → in den Daten als **ein Gerät** mit drei Übungen modellieren, damit Übersetzung/Max-Gewicht nur einmal gepflegt werden.
- Nr. 7: Ausführung im Übungs-Info so beschreiben: Bank mit dem Rücken zum Kabelturm, Rolle tief bis mittel, V-Griff hinter dem Kopf, Ellbogen zeigen nach oben, Arme nach vorne-oben strecken.
- Referenzen: „Tricep Pushdown“ (nicht „Tricep Rope Pushdown“ – der Nutzer nimmt den V-Griff), „Cable Overhead Tricep Extension“, „Cable Bicep Curl“.

**Nr. 9 & 11 – Kurzhanteln**
- Gewicht **einer** Hantel. Referenzen: „One Arm Dumbbell Preacher Curl“, „Hammer Curl“. Konfidenz: hoch.

**Nr. 10 – Preacher-Curl-Maschine (Hammer Strength, Scheiben)**
- Sehr wahrscheinlich **Hammer Strength Plate-Loaded Seated Biceps** (Preacher-Position, drehbare Griffe, keine Ablagehörner am Gerät). `platesTotal`.
- Referenz: „Machine Bicep Curl“; das Grundgewicht/die Hebelwirkung der Plate-Loaded-Maschine ist unbekannt → Konfidenz „niedrig“, `calibrationFactor` gut sichtbar anbieten. Alternativ prüfen, ob „Preacher Curl“ (Langhantel/SZ) als Referenz besser passt, und Entscheidung dokumentieren.

### 9.3 Startwerte zur Plausibilitätsprüfung

Diese Werte stammen von Strength Level (**„Entire Community“, Männer, alle Körpergewichte und Altersgruppen zusammen, 1RM in kg**, abgerufen am 02.12.2026, teils aus lb umgerechnet und gerundet). Sie sind **nicht** die finalen Ranking-Daten – du musst die Tabellen nach Körpergewicht und nach Alter selbst abrufen (Abschnitt 6). Nutze sie als Test-Erwartung: Deine fertigen `men_all`-Anker sollten bei ~75–80 kg Körpergewicht in dieser Größenordnung liegen.

| standardsKey | Beginner (≈5 %) | Novice (≈20 %) | Intermediate (≈50 %) | Advanced (≈80 %) | Elite (≈95 %) |
|---|---|---|---|---|---|
| smith_machine_bench_press (flach) | 45 | 65 | 90 | 120 | 152 |
| chest_press | 34 | 56 | 86 | 121 | 161 |
| machine_chest_fly | 37 | 58 | 85 | 118 | 154 |
| seated_cable_row | 41 | 60 | 84 | 112 | 142 |
| lat_pulldown | 42 | 60 | 82 | abrufen | abrufen |
| tricep_pushdown | 17 | 34 | 57 | 86 | 119 |
| cable_overhead_tricep_extension | 12 | 24 | 41 | 62 | 86 |
| cable_bicep_curl | 13 | 29 | 51 | 81 | 115 |
| one_arm_dumbbell_preacher_curl | 8 | abrufen | 20 | abrufen | abrufen |
| machine_bicep_curl | 21 | 36 | 57 | 81 | 109 |
| hammer_curl (pro Hantel) | 9 | 15 | 23 | 32 | 43 |

Werte, die zwischen verschiedenen Strength-Level-Seiten leicht abweichen, kommen von unterschiedlichen Aktualisierungsständen der Seite – immer die Übungs-Hauptseite `/strength-standards/<übung>/kg` als maßgeblich nehmen.

### 9.4 Weitere Übungen (zweiter Bereich, eingeklappt)
Bankdrücken (Langhantel), Schrägbankdrücken (Kurzhantel), Schulterdrücken (Maschine), Seitheben, Klimmzüge, Dips, Kniebeuge, Kreuzheben, Beinpresse, Beinstrecker, Beinbeuger, Wadenheben, Crunch-Maschine. Diese Übungen bekommen Referenzdaten erst in Phase 5 – die 11 Übungen aus „Mein Gym“ haben Vorrang.

## 10. Vorgehen in Phasen (jede Phase endet mit lauffähigem, getestetem Stand + Commit)

1. **Setup:** Repo, Vite/React/TS, Tailwind, Lint, Tests, PWA-Grundgerüst, Deploy-Pipeline (GitHub Actions → Pages/Netlify). App lässt sich auf iPhone und Windows installieren.
2. **Daten & Logging:** Dexie-Schema, Übungsbibliothek mit den 11 Übungen aus „Mein Gym“ (Abschnitt 9), Geräte-Einstellungen und Onboarding-Schritt „Geräte prüfen“, Workout-Logging inkl. Aufwärmsätzen, Timer, Vorlage „Oberkörper“, Körpergewicht. Export/Import.
3. **Referenzdaten:** Recherche nach Abschnitt 6, **zuerst nur die 11 standardsKeys aus 9.1**, jeweils nach Körpergewicht **und** nach Alter (Altersgruppe mit 17). JSON-Dateien, `DATA_SOURCES.md`, Build-Skript, Plausibilitätstest gegen 9.3.
4. **Ranking-Engine:** e1RM, Perzentil, Elo, Stufen, Konfidenz, Muskelgruppen/Gesamt, Snapshots, Vergleichsmodus-Toggle. ≥ 95 % Testabdeckung in `src/ranking/`.
5. **Fortschritt & Feinschliff:** Diagramme, Body-Map, PRs, Streaks, Animationen, Rang-Abzeichen, Onboarding (inkl. „Zum Home-Bildschirm“-Anleitung für iOS), Leere Zustände.
6. **Optional:** Cloud-Sync, Tauri-Windows-Build, Freunde-Vergleich, Light Mode.

## 11. Qualitätsregeln / Definition of Done

- TypeScript strict, keine `any` ohne Kommentar. Keine Konsolenfehler.
- Unit-Tests für: e1RM-Formeln, loadType-Umrechnung, Interpolation nach Körpergewicht, Log-Normal-Fit, Elo-Formel (Tabellenwerte aus 5.1 als Testfälle), Stufen-Grenzen, Aufwärmsätze werden ignoriert.
- E2E (Playwright, iPhone-13- und Desktop-Viewport): Workout anlegen → Sätze loggen → beenden → Ranking erscheint → Toggle wechselt Werte → Export/Import stellt Daten wieder her → Offline-Neustart funktioniert.
- Lighthouse ≥ 90 in PWA, Performance, Accessibility.
- `README.md` (Deutsch): Was ist die App, wie installiere ich sie auf iPhone und Windows, wie mache ich ein Backup.
- Nach jeder Phase: kurze Zusammenfassung in `docs/CHANGELOG.md` und offene Punkte in `docs/TODO.md`.

## 12a. Folgeaufträge
- `docs/prompts/2026-12-03-trainingsplaene-und-muskelkarte.md` – Trainingspläne & neue Muskelkarte (umgesetzt in 1.2.0).
- `docs/prompts/2026-12-03-coins-und-shop.md` – Coins, Login-Streak & Coin-Shop (umgesetzt in 1.3.0).
- `docs/prompts/2026-12-03-liftrank-2.0.md` – LiftRank 2.0: Ernährung (Kalorien, Makros, adaptiver Verbrauch, Ernährungsplan, Einkaufsliste, große Lebensmittel-DB + Open Food Facts) und Trainings-Coach (umgesetzt in 2.0.0). Wettbewerbsanalyse: `docs/research/wettbewerb.md`.
- 2.2: Schritte-Tracker (Apple Health/Health Connect in der App, Live-Zähler im Browser), Serien-Flamme mit 7 Stufen, Kino-Momente.
- 2.4: 57 Hammer-Strength-Geräte mit skalierten 2000-Zielen (src/data/hammer.ts), Rang-Galerie, neue Abzeichen je Stufe, synthetische Töne (src/ui/sound.ts).
- 2.6: Ablauf-Erinnerung für AltStore (Banner, Mitteilungen, Widget), natives Teilen (Backup/CSV/Bilder), Rangkarte als Bild, gespeicherte Mahlzeiten + „Wie gestern“, Prognose bis zur nächsten Stufe (src/ranking/forecast.ts).
- `docs/prompts/2026-12-05-fortschrittsfotos.md` – Fortschrittsfotos „Mein Weg“ (umgesetzt in 2.7.0, src/photos/**, src/ui/photos/**). Dazu 2.7: Monatsrückblick mit eigener Musik (src/recap/, src/ui/screens/Recap.tsx, src/ui/music.ts) und Gym-Musik-Knopf für YouTube Music (src/ui/components/GymMusic.tsx). 2.7.1: Verbergen mit eigenen Formen/Pinsel (src/photos/cover.ts), Favoriten-Stern in der Galerie, kein Foto-Intro mehr.
- `docs/prompts/2026-12-06-profil-und-freunde.md` – Profilkarte, Cosmetics, Freunde & Vergleich ohne Server (umgesetzt in 2.8.0, src/social/**, src/ui/social/**).
- 2.1: eigener Barcode-Leser (läuft auf dem iPhone) und App-Store-Vorbereitung mit Capacitor – Anleitung `docs/APPSTORE.md`.

## 12. Nicht-Ziele (v1)

Kein Account-Zwang, keine Werbung, keine Abo-Funktionen, (Ernährung seit 2.0 enthalten – mit Schutzgrenzen für Jugendliche, siehe Prompt 2.0 §1), keine Social-Feeds, keine medizinischen oder Trainingsplan-Versprechen. Hinweis im Profil: Rankings sind Schätzungen auf Basis öffentlicher, teils selbstberichteter Daten – kein Gesundheits- oder Leistungsgutachten.
