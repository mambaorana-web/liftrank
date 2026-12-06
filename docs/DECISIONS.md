# Entscheidungen

Format: Datum · Entscheidung · Begründung · Alternativen

## 2026-12-02 · Keine neuen npm-Pakete in Phase 1–4 (Abweichung vom Stack in CLAUDE.md §3)
- **Entscheidung:** Statt Vite, Tailwind, Dexie, Framer Motion, Recharts, Zustand, Vitest wurden verwendet: **esbuild** (Build), **React 19**, eigenes CSS mit Design-Tokens, ein eigener kleiner **IndexedDB-Wrapper** (`src/db/idb.ts`), CSS-/Web-Animationen, eigene **SVG-Diagramme**, `useSyncExternalStore` als Store, **node:test** + tsx für Unit-Tests, **Playwright** für E2E, ein handgeschriebener **Service Worker**.
- **Begründung:** In der Build-Umgebung war kein Paket-Download möglich; nur die genannten Pakete waren vorinstalliert. Ergebnis: weniger Abhängigkeiten, ~340 KB Bundle (davon ~42 KB Referenzdaten), volle Kontrolle über Offline-Verhalten.
- **Alternativen:** Später auf Vite/Dexie migrieren ist möglich; Datenmodell und Schichten (Store ↔ DB ↔ Ranking) sind getrennt.

## 2026-12-02 · Exakte Interpolation statt reinem Log-Normal-Fit (präzisiert CLAUDE.md §5.3)
- **Entscheidung:** Das Perzentil wird **stückweise linear im (ln kg, z)-Raum** zwischen den fünf Strength-Level-Ankern (≈ p5/p20/p50/p80/p95) interpoliert; außerhalb wird mit der Steigung des äußersten Segments extrapoliert. μ/σ des Log-Normal-Fits werden im Build-Skript trotzdem berechnet und in den Standards gespeichert (Dokumentation).
- **Begründung:** Der Log-Normal-Fit verfehlt die Anker bei 75 kg Körpergewicht um bis zu **10,9 %** (Cable Overhead Tricep Extension), bei den meisten Übungen 4–9 %. Die Interpolation trifft jeden Anker exakt, die Verteilung bleibt glatt und monoton.

## 2026-12-02 · Altersvergleich über Altersfaktor 0,91
- **Entscheidung:** `men_age17` = Strength-Level-Anker × **0,91** (Oberkörper).
- **Begründung:** Strength Level zeigt Alterstabellen nur dynamisch (nicht abrufbar). Symmetric-Strength-Gymdaten (Auswertung FitnessVolt, 2015–2026): Bankdrücken Männer < 20 vs. 20–29 Jahre: p50 90,9 %, p75 91,4 %, p90 90,8 % – die Streuung ist praktisch gleich, deshalb ist eine reine Skalierung aller Anker konsistent.
- **Bekannte Schwächen:** (1) Der Faktor stammt aus einer Auswertung, die alle Körpergewichte zusammenfasst – Jugendliche sind im Schnitt leichter, der echte Alterseffekt bei *gleichem* Körpergewicht ist daher eher etwas kleiner. (2) Die Klasse „< 20“ ist nicht genauer definiert. (3) Für Isolationsübungen gibt es keine eigenen Altersdaten. → Konfidenz im Altersmodus höchstens „Schätzung“.
- **Alternative:** Sobald Alterstabellen pro Übung verfügbar sind (z. B. Strength Level „By Age“), direkt verwenden.

## 2026-12-02 · Schrägbank an der Multipresse: Faktor ≈ 0,88 statt 0,72
- **Entscheidung:** `smith_machine_incline_bench_press[bw][stufe] = smith_machine_bench_press × incline_bench_press / bench_press` (zeilen- und stufenweise, Strength Level).
- **Begründung:** Das Verhältnis Schrägbank/Bankdrücken liegt in den Strength-Level-Daten bei ca. 0,87–0,90 und ist aus Millionen echter Lifts abgeleitet. Der Faktor 0,72 von FitnessVolt ist ein Modellwert relativ zum **Langhantel**-Bankdrücken und vermischt zwei Effekte (Multipresse und Winkel).

## 2026-12-02 · Kabelturm: Ranking mit der Zahl am Block
- **Entscheidung:** Für `stack`/`cableStack` zählt die angezeigte Blockzahl, `cableRatio` wird nur gespeichert. Ab 2:1 sinkt die Konfidenz auf „Grob“.
- **Begründung:** Die Nutzer der Referenzdatenbanken loggen ebenfalls die Blockzahl; eine Umrechnung würde Äpfel mit Birnen vergleichen.

## 2026-12-02 · Workouts speichern Übungen und Sätze eingebettet (präzisiert CLAUDE.md §8)
- **Entscheidung:** Tabelle `workouts` enthält `exercises[].sets[]` als Dokument statt getrennter Tabellen `workoutExercises`/`sets`.
- **Begründung:** Jede Änderung im laufenden Training ist ein einziger atomarer Schreibvorgang (überlebt Neustarts zuverlässig), einfaches Backup/Sync pro Training. IDs, `updatedAt` und Soft-Deletes sind vorhanden → späterer Cloud-Sync bleibt möglich.

## 2026-12-02 · Ranking-Snapshots werden berechnet statt gespeichert
- **Entscheidung:** Der Elo-Verlauf wird bei Bedarf für jeden Trainingstag neu berechnet (`eloHistory`), keine Tabelle `rankingSnapshots`.
- **Begründung:** Bei neuen Referenzdaten, geänderten Geräte-Einstellungen oder gelöschten Trainings ist der Verlauf automatisch korrekt (CLAUDE.md §5.4: „Elo-Verlauf neu berechnen“). Bei realistischen Datenmengen (< 1000 Trainings) ist das schnell genug; bei Bedarf memoisieren.

## 2026-12-02 · Reihenfolge der Übungen per Hoch/Runter statt Drag & Drop
- **Begründung:** Zuverlässiger auf iOS Safari (kein Konflikt mit Scrollen), ohne Zusatzbibliothek. Drag & Drop steht in `TODO.md`.

## 2026-12-02 · Drop-Sets
- Alle Sätze vom Typ Drop-Set zählen; da sie leichter sind als der Ausgangssatz, ändert das den Bestwert praktisch nie – entspricht damit der Regel „erster Satz des Drops zählt“.

## 2026-12-02 · Erstes Ranking feiert einmal „Neuer Rang“
- Beim allerersten Rang einer Übung wird die Aufstiegs-Animation gezeigt (einmal pro Training, mit Hinweis „und X weitere“), danach nur bei echtem Stufenaufstieg. Abschaltbar im Profil.

## 2026-12-03 · Elo 2.0: eigene 2000-Ziele statt reinem Perzentil
- **Anlass:** Nutzer bekam für 120 kg × 8 an der Multipresse 2000 Elo – die Referenz-„Elite“ (p95) liegt weit unter dem, was er als Maximum ansieht.
- **Entscheidung:** 0–1000 bleibt Perzentil (Vergleichsgruppe & Toggle behalten ihren Sinn). 1000–2000 läuft eine konvexe Kurve vom Median zum Ziel-1RM (Ziel-Gewicht × 10 Wdh.): `Elo = 1000 + 1000 · t^1,3`. Weniger Gewicht oder Wdh. ⇒ kleineres e1RM ⇒ weniger Elo; Ziel ⇒ exakt 2000.
- **Warum nicht min(Perzentil, Ziel):** Bei Kabel-Curls (Ziel 50 × 10, Referenz-Elite höher) wäre das Ziel sonst nie 2000 – widerspricht der Vorgabe.
- **Exponent 1,3:** Beispiel 72 kg KG, Altersgruppe: Multipresse 100×8 → 1418, 120×8 → 1544, 150×8 → 1710, 180×10 → 1911, 200×10 → 2000. Zentral in `src/ranking/cap.ts` änderbar.
- **Annahmen:** „Klimmzüge 50“ = +50 kg Zusatzgewicht × 10; „Dips 200“ = +200 kg Zusatzgewicht (Eingabewert). Trizeps-Ziele hat der Nutzer nicht genannt → 50 kg (voller Kabelblock), analog zu seinen „Fullstack“-Vorgaben.
- **Migration:** Seed-Version 2 setzt die Ziele bei bestehenden Übungen, nur wenn noch keins gesetzt ist; ältere Backups bekommen sie beim Import.

## 2026-12-03 · Design „Monaco bei Nacht“
- **Anlass:** „Zu schwarz, zu langweilig – cinematic, luxuriös, sportlich.“ Das alte Design war das generische Muster „fast schwarz + ein Neon-Akzent“.
- **Entscheidung:** Mitternachtsblau/Pflaume, Champagner-Gold, Serifen-Display, Licht + Korn im Hintergrund, Metall-Abzeichen mit rotierendem Licht-Halo, zwei inszenierte Momente (Intro, Rang-Aufstieg). Alles andere bleibt ruhig.
- **Performance:** Hintergrund nur über Gradients + Transform-Animationen (kein Blur-Filter), Backdrop-Blur nur auf Tab-Kapsel, Kopfzeile und Sheets. `prefers-reduced-motion` schaltet alles ab.

## 2026-12-03 · Trainingspläne als bestehende `templates`-Tabelle
- Kein neues Schema: `Template` bekommt `lastUsedAt`, `Workout` bekommt `templateId`. Pläne sind dadurch automatisch im Backup.
- Standard-Aufwärmsätze beim Hinzufügen: 1 für Mehrgelenk-Übungen (Multipresse, Langhantel, Brustpresse, Rudern, Latzug, Klimmzüge, Dips, Beinpresse, Schulterdrücken), sonst 0.

## 2026-12-03 · Muskelkarte aus Segmenten
- Die alte Karte legte Muskelflächen auf eine separate Silhouette, die nicht deckungsgleich war. Neu besteht der Körper nur aus Segmenten (Muskeln + neutrale Teile wie Kopf, Hände, Knie, Füße), die sich Kanten teilen. Jede Seite wird einmal definiert und gespiegelt.

## 2026-12-03 · Coin-System
- **Belohnungsplan** in 50-Tage-Zyklen. „Bis ein Monat skalieren“ = Wochenbonus steigt 25 → 30 → 35 → 40 (Woche 4) und bleibt dann bei 40. Bonus ersetzt die 10 des Tages. Ab Tag 150 alle 50 Tage 250, Tag 365 = 1000 (Ergänzung).
- **„Einloggen“** = Belohnung am Kalendertag abholen (lokale Zeit). Die App öffnet das Sheet einmal pro Tag automatisch; geschlossen bleibt ein Hinweis auf der Startseite.
- **Streak-Schutz** ergänzt, weil eine einzige vergessene Öffnung sonst 50+ Tage zerstört.
- **Ehrliche Grenzen von Web-Apps:** Widgets erscheinen in der App (keine iOS-/Windows-Home-Widgets möglich). Das Home-Symbol auf dem iPhone ändert sich erst nach erneutem „Zum Home-Bildschirm“, unter Windows gar nicht (Manifest ist statisch).
- **Datenhaltung:** lokal im `meta`-Store (`wallet`). Wer die Geräteuhr vorstellt, kann schummeln – bei einer rein lokalen App bewusst in Kauf genommen; Zurückstellen bringt nichts.
- **Preise:** erstes Widget nach ~2 Wochen, erstes Design nach ~1 Monat, alles nach ~150 Tagen Streak.

## 2026-12-03 · LiftRank 2.0: Ernährung als zweiter Tab
- Wettbewerbsanalyse (`docs/research/wettbewerb.md`): Keine App kombiniert Kraft-Ranking, guten Logger und adaptive Ernährung gratis, werbefrei und offline. Barcode-Scan kostet bei MyFitnessPal/Lose It!/Cronometer Abo – bei uns gratis (Open Food Facts).
- **Formel:** unter 19 Jahren IOM-EER für Jungen (enthält Wachstum), ab 19 Mifflin-St Jeor × PAL. Mit Körperfettanteil (KFA) ab 19 Mittel aus Mifflin und Katch-McArdle; unter 19 wirkt der KFA nur aufs Proteinziel (Bezug: Gewicht bei 15 % KFA, wenn KFA > 20 %).
- **Schutzgrenzen Minderjährige:** max. 0,5 kg/Woche Abnahme, Defizit ≤ 15 %, nie unter 85 % des Bedarfs, absolut nie unter 1.500 kcal, Protein ≤ 2,0 g/kg, Zielgewicht nie unter BMI 18,5 (bewusst strenger als BMI-Perzentile – für Abnehmziele ist strenger sicherer), Hinweis auf Eltern/Ärztin und BIÖG-Beratungstelefon. Keine Coins für Defizite, keine Supplement-Tipps.
- **Adaptiver Verbrauch** nach MacroFactor-Prinzip: Energiebilanz über 28 Tage, Gewichtsänderung als Steigung der Ausgleichsgeraden aller Wiegungen (mind. 8 über ≥ 14 Tage). Ein reiner EWMA-Trend hinkt bei seltenem Wiegen hinterher und hat im Review den Verbrauch um bis zu 17 % unterschätzt. Das Vertrauen ergibt sich aus geloggten Tagen, das Ergebnis wird mit der Formel gemischt und auf 75–130 % begrenzt. Bei Jugendlichen bezieht sich die 85-%-Untergrenze immer auf den höheren Wert aus Formel und Messung.
- **Wochenplan-Stabilität:** Die beim ersten Erzeugen gewählten Gerichte werden in `nutri.plan.locked` festgeschrieben. Spätere Zieländerungen skalieren nur die Mengen. Jede Mahlzeit hat ihren eigenen Zufalls-Seed (Woche|Datum|Index).
- **Lebensmittel:** eigene, geprüfte Offline-DB (Mittelwerte aus USDA/Nährwerttabellen, Prüfskript gegen 4P+4C+9F+2Ballaststoffe) plus Open Food Facts online (ODbL, Namensnennung). BLS 4.0 als spätere Erweiterung vorgemerkt (Lizenzbedingungen prüfen).
- **Barcode (2.1):** Eigener Leser in TypeScript statt ZXing/WASM. Er war ohne Paket-Installation umsetzbar, ist klein (wenige KB) und läuft in jedem Browser und in WKWebView. `BarcodeDetector` wird bevorzugt, wo es ihn gibt. Chrome auf dem iPhone nutzt in der Regel ebenfalls WebKit, deshalb wäre ein „Chrome statt Safari“-Umweg keine Lösung gewesen.
- **Navigation:** Training · Ernährung · Ranking · Verlauf · Profil. „Übungen“ bleibt Route (`#/uebungen`) und ist von Training und Profil erreichbar.

## 2026-12-03 · Trainings-Coach
- **Doppelte Progression:** Grundübungen 6–10, Isolation 8–12 Wdh. Alle Arbeitssätze am oberen Ende → +2,5 % (mind. eine Schrittweite), Wiederholungen zurück an den Anfang; sonst gleiches Gewicht, +1 Wdh.; drei Einheiten ohne Fortschritt → Deload −10 %. Assistierte Übungen rechnen umgekehrt.
- **Scheibenrechner** für Multipresse, Plate-Loaded und Langhantel (Greedy über 25/20/15/10/5/2,5/1,25).
- **Muskel-Woche:** harte Sätze pro Muskelgruppe (sekundär halb), Zielkorridor nach Schoenfeld 2017/Pelland 2024; Erholungspunkt 48 h (kleine) bzw. 72 h (große Gruppen), +bis zu 33 % bei vielen Sätzen.
- **Coins fürs Training:** +5 pro Trainingstag, +15 pro echtem Rang-Aufstieg (erste Einstufung zählt nicht).

## 2026-12-04 · Native App über Capacitor statt Neuschreiben
- Ein Code für PWA, iOS und Android. Native Funktionen laufen über `window.Capacitor.Plugins`, nicht über gebündelte npm-Module, damit der Web-Build unverändert bleibt und ohne Capacitor funktioniert (`src/native/bridge.ts`).
- Richtlinie 4.2 (Mindestfunktionalität): Offline-Betrieb, Taptic Engine, Pausen-Benachrichtigung und Kamera-Scanner sind eingebaut. Ein Homescreen-Widget (WidgetKit) und Apple Health sind als nächste native Ausbaustufe geplant (`docs/APPSTORE.md`).
- Apple-Developer-Konto: Es braucht Volljährigkeit. Mit 17 legt ein Elternteil das Konto an, eine Übertragung ist später möglich.

## 2026-12-04 · Schritte: Health in der App, Live-Zähler im Browser
- Kein Browser kann den Schrittzähler des Handys lesen (keine Web-API für Health/Pedometer-Verlauf). Deshalb gibt es zwei Wege: in der App Apple Health / Health Connect über `@capgo/capacitor-health`, ein Plugin für beide Plattformen mit einheitlicher API und Tagessummen per `queryAggregated`. Im Browser zählt ein Live-Zähler per DeviceMotion, solange die App offen ist, oder der Wert wird eingetragen.
- Quelle „health“ ist die Wahrheit, außer eine eingetragene Zahl ist höher (z. B. Handy zu Hause gelassen). Live-Schritte werden addiert.
- Coins nur für gemessene Schritte (Health/Live), damit Eintippen nichts bringt.
- Schritte fließen bewusst **nicht** ins Kalorienziel ein. Der adaptive Verbrauch erfasst die Aktivität schon über Gewichtstrend und Zufuhr; zusätzliches Verrechnen würde doppelt zählen.

## 2026-12-04 · Serien-Flamme
- 7 Stufen mit Schwellen 1/3/7/14/30/100 Tage bzw. 1/2/4/8/16/52 Wochen. Die Abstände wachsen, damit jede Stufe etwas bedeutet.
- Evolutions-Kino erst ab Stufe 2 („Glut“). Der erste Tag soll nicht sofort ein Vollbild auslösen. Beim ersten Start und nach einem Rückfall wird die Stufe still gemerkt, damit beim Update auf 2.2 kein Schwall alter Animationen kommt.
- Reines SVG mit CSS-Animationen (kein Canvas, keine Bibliothek). Die Größe wird über eine äußere Gruppe gesetzt, weil eine CSS-`transform`-Animation das SVG-`transform`-Attribut überschreibt.

## 2026-12-04 · Rang-Fenster 4 Wochen (statt 90 Tage)
- Wunsch des Nutzers: Der aktuelle Rang soll die aktuelle Form zeigen. Mit 90 Tagen blieb ein einzelner Spitzensatz drei Monate lang stehen, auch nach Leistungsabfall oder Pause.
- 28 Tage sind lang genug für Deload-Wochen oder eine Woche Krankheit, ohne dass der Rang sofort fällt. `WINDOW_DAYS` in `src/ranking/engine.ts`; der Allzeit-Rang ist unverändert.

## Eigene native iOS-App für den Eigengebrauch (2.3.0)
Web-Apps (PWA) können weder Widgets noch das Home-Symbol ändern – das ist eine iOS-Grenze. Deshalb: Capacitor-App + WidgetKit, gebaut per GitHub Actions (kein Mac), installiert über AltStore. Datenübernahme per Backup-Datei, da die native App eine eigene Datenbank hat. App-Group-Kennung wird zur Laufzeit aus `ALTAppGroups` gelesen, weil AltStore sie anpasst. HealthKit ist im Workflow abschaltbar, falls die kostenlose Apple-ID es ablehnt.

## 2026-12-05 – Hammer-Strength-Katalog und skalierte 2000-Ziele (2.4.0)
- **Entscheidung:** 57 Hammer-Strength-Geräte (Plate-Loaded, Select, MTS laut Life-Fitness-Katalog) als eigener Bereich „Hammer-Strength-Geräte“; per Knopf in „Mein Gym“ übernehmbar. Geräte, die schon in „Mein Gym“ stehen, sind nicht doppelt drin.
- **Ziele:** Aus den eigenen Zielen des Nutzers abgeleitet. Ziel-1RM ÷ Median (Strength Level, 75 kg): Butterfly 2,30, Rudern 2,33, Latzug 2,39 → Steckgewicht **2,35**; Brustpresse 3,14, Preacher-Maschine 2,42 → Scheiben **2,8**. Neues Ziel = Faktor × Median × 0,75 (10 Wdh.), gerundet. Damit ist 2000 bei jedem neuen Gerät ungefähr gleich weit vom Durchschnitt entfernt wie bei den eigenen Geräten.
- **Referenzdaten:** Für 21 neue Übungen nur die 75-kg-Zeile von Strength Level abgerufen (2026-12-05); andere Körpergewichte mit dem Verlauf der Oberkörper-Maschinen bzw. der Sled Leg Press (vollständige Tabelle) skaliert. Abgeleitet: Maschinen-Schrägbank/-Negativ = Brustpresse × (Schrägbank bzw. Negativ ÷ Bankdrücken); Super-Incline = geometrisches Mittel aus Maschinen-Schrägbank und Maschinen-Schulterdrücken. Beine nutzen den Altersfaktor 0,94.
- **Ohne Daten:** Pullover (Median geschätzt 65 kg ≈ 0,8 × Latzug), kniender Beinbeuger (halber liegender Beinbeuger), Crunch-Maschinen (kein Rang, wie bisher). Konfidenz „niedrig“.
- **Alternativen:** Feste Werte von Hand (nicht nachvollziehbar); eine Skala für alle Geräte (passt nicht zu den unterschiedlich harten eigenen Zielen bei Steckgewicht und Scheiben).

## 2026-12-05 – Rang-Embleme als Motive (2.5.0)
- **Entscheidung:** Jede Stufe zeigt ein Motiv, das zum Namen passt, statt eines Sechsecks mit Winkeln (Wunsch des Nutzers: „Meister soll wie ein Meister aussehen“). Handgezeichnete SVGs, eigene Gestaltung; Liftoff nur als Anregung für das Prinzip, keine Motive übernommen.
- **Alternative:** KI-Bilder (z. B. Nano Banana) – kein Bild-Generator verbunden; Raster-Bilder wären außerdem größer und nicht farblich/animiert steuerbar.

## 2026-12-05 – Unterstufen aufsteigend I → II → III (2.5.1)
- **Entscheidung:** Auf Wunsch des Nutzers zählen die Unterstufen aufsteigend (I = Einstieg, III = höchste), statt III → I wie bei vielen Ranglisten. Gespeicherte Daten sind nicht betroffen (intern bleibt division 0–2), nur die Beschriftung.

## 2026-12-05 – 2.6.0
- **Rangfenster 21 statt 28 Tage** (Wunsch des Nutzers): Der aktuelle Rang reagiert schneller auf Pausen und Fortschritt. Allzeit-Rang bleibt. Alternative 28 Tage verworfen.
- **Prognose über die Hüllkurve** (laufende Bestleistung) statt über alle Einzelwerte: Leichte Tage (nur Technik, Erschöpfung) würden sonst das Tempo kleinrechnen. Mindestens 3 Trainings über ≥ 10 Tage, Zeitraum 8 Wochen, unter 0,1 kg/Woche oder über 52 Wochen keine Datumsangabe. Alternativen: exponentielle Glättung (für 3–8 Punkte zu unruhig), Elo-Verlauf statt kg (nicht linear wegen Elo 2.0-Kurve).
- **Ablaufdatum aus embedded.mobileprovision** statt aus dem Installationsdatum: AltStore schreibt beim Signieren ein frisches Profil mit `ExpirationDate`; das ist genau und braucht keine Netzverbindung. Erinnerungen als lokale Mitteilungen (laufen auch, wenn die App schon abgelaufen ist).
- **Eigenes natives Teilen (UIActivityViewController)** statt Web-Share-API: In der Capacitor-App gibt es keine Downloads, und `navigator.share` mit Dateien ist in WKWebView nicht verlässlich.
- **Rangkarte per Canvas** gezeichnet, Emblem als bereits gerendertes SVG übernommen (Verläufe stecken in dessen `<defs>`): keine zusätzliche Bibliothek, gleiche Embleme wie in der App.

## 2026-12-05 – 2.7.0
- **Fortschrittsfotos ohne Teilen-Funktion**: Nutzer ist 17, Körperfotos; ein geteiltes Bild lässt sich nicht zurückholen. Nur bewusster Export in die eigene Mediathek mit Hinweis. Alternative (Teilen-Menü) verworfen.
- **Coins pro Datum statt pro Foto** (`wallet.photoCoinDates`), nur für Fotos mit Datum = heute: verhindert Spammen, Löschen-und-neu und rückwirkendes Nachtragen. Meilensteine nur zusammen mit dem Coin-Foto des Tages.
- **Bilder getrennt von Metadaten** (Stores `photos` und `photoblobs`, DB-Version 3): Galerie lädt nur 360-px-Vorschauen, Vollbild (1440 px, JPEG 0,82) erst beim Öffnen – Speicher auf dem iPhone.
- **Eigener ZIP-Writer/-Reader (unkomprimiert)** statt Bibliothek: JPEGs lassen sich ohnehin kaum komprimieren, kein zusätzlicher Code im Bundle.
- **`restoreBackup` löscht keine Fotos**: Ein Backup ohne Bilder darf vorhandene Fotos nicht vernichten.
- **Rückblick-Musik selbst erzeugt (WebAudio)** statt echter Songs: keine Lizenzen nötig, offline, pro Monat leicht anders (Seed).
- **YouTube Music nur per Universal Link** (`openExternal`): Es gibt keine offizielle Schnittstelle zum Abspielen oder Steuern; ein eingebetteter Player würde gegen die YouTube-Nutzungsbedingungen verstoßen. `navigator.audioSession.type = 'ambient'`, damit LiftRank-Töne die Musik nicht anhalten.

## 2026-12-05 · Fotos: Datenschutz-Popup und „Gut zu wissen“ entfernt, Verbergen frei wählbar (2.7.1)
- **Entscheidung:** Auf Wunsch des Nutzers öffnen „+ Foto“ und die Galerie direkt ohne einmaligen Hinweis; der Info-Kasten unter der Galerie (inkl. Satz zur Nummer gegen Kummer aus dem Foto-Auftrag) entfällt. Das Feld `photoSettings.introSeen` bleibt im Datenmodell (alte Backups), wird aber nicht mehr ausgewertet. Der feste Gesichtsbalken wird durch frei platzierbare Formen + Pinsel ersetzt.
- **Begründung:** Der Nutzer empfand die Texte als unnötig und den Balken als zu grob. Die Datenschutz-Technik (nur lokal, EXIF entfernt, Galerie-Sperre) bleibt unverändert. Verdeckt wird mit eigener Maske im Canvas (weiche Kante über Schatten-Trick, Weichzeichnen mit `ctx.filter` und Fallback über Verkleinern), damit es auch auf älterem iOS gleich aussieht.
- **Alternativen:** Hinweis nur in den Einstellungen anzeigen; automatische Gesichtserkennung (verworfen: kein zuverlässiges Offline-Modell im Browser, Nutzer will selbst bestimmen).

## 2026-12-05 · Toasts per Portal über allen Fenstern
- **Entscheidung:** `ToastHost` rendert per `createPortal` in `<body>` mit `z-index: 150` (über Sheets 61 und Vollbild 120, unter Rang-Feier 200).
- **Begründung:** `#root` bildet eine eigene Stapelebene (`z-index: 1`); Sheets liegen als Portal darüber, deshalb waren Meldungen hinter offenen Fenstern unsichtbar (z. B. fehlender Health-Zugriff).

## 2026-12-05 – 2.7.2: Shop-Widgets als iPhone-Widgets
- **Gesperrte Anzeige statt Ausblenden**: WidgetKit kann Widget-Arten nicht zur Laufzeit aus der Auswahl nehmen – alle im Widget-Paket registrierten Widgets erscheinen immer. Deshalb zeigen nicht gekaufte Widgets ein Schloss mit Preis; der Kaufstatus kommt mit den Widget-Daten (App Group). Alternative (eigenes Widget-Paket pro Kauf) ist technisch nicht möglich.

## 2026-12-05 – 2.7.3: Registrierung des eigenen Plugins über packageClassList
- **Belegt:** Im Simulator fehlte „LiftRankNative“ in `Capacitor.PluginHeaders`, obwohl `MainViewController` (mit `capacitorDidLoad` → `registerPluginInstance`) im Storyboard und im Binary steht. Laut Capacitor-Quellcode (8.x, JSExport/registerPluginInstance) hätte das reichen müssen; warum der Header trotzdem fehlte, ist nicht abschließend geklärt.
- **Entscheidung:** Eintrag in `packageClassList` (gleicher Mechanismus, mit dem die CLI npm-Plugins anmeldet; Klasse über `@objc(LiftRankNativePlugin)` auffindbar) – nachgewiesen wirksam. Muss nach `cap sync` laufen, weil sync die Datei neu schreibt; der iOS-Build bricht ab, wenn der Eintrag fehlt.
- **Alternativen:** lokales Capacitor-Plugin-Paket (`file:` + Package.swift) – sauberer gegen `cap sync`, aber deutlich mehr Aufwand; nur ViewController-Weg – nachweislich nicht ausreichend.
- **Offen:** `setAlternateIconName` antwortet im Simulator auf dem CI-Server nicht (ohne Bildschirm, App evtl. nie „aktiv“). Auf dem echten iPhone zu bestätigen.

## 2026-12-06 – 2.8.0: Freunde ohne Server
- **Austausch per Code statt Server/Konto**: local-first wie der Rest der App, keine Daten bei Dritten, nur selbst gewählte Freunde sehen etwas (Nutzer ist 17). Nachteil: keine Live-Updates – Freunde teilen ihren Code neu. Datenmodell (friendId, updatedAt, gleiche Karte) erlaubt später einen optionalen Server-Transport.
- **Karte enthält Elo in beiden Vergleichsmodi**, damit jeder im eigenen Modus vergleicht.
- **Cosmetics-IDs `kind:id`** im Shop/Wallet, weil Namen wie „carbon“ schon als Design existieren.
- **Abzeichen werden berechnet**, nur das Datum des ersten Erreichens wird gespeichert; Rang-Rahmen bleiben freigeschaltet, wenn der Rang später sinkt.
