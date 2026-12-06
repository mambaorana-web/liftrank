# Changelog

## 2.8.1 – YouTube Music entfernt
- Gym-Musik-Knopf (YouTube-Music-Playlist) samt Einstellungen, automatischem Öffnen beim Trainingsstart, Link-Prüfung (`src/native/music.ts`) und nativer Methode `openExternal` entfernt – auf Wunsch des Nutzers.
- Der eigene Beat im Monatsrückblick bleibt. App-Töne mischen sich weiter über laufende Musik anderer Apps, statt sie zu stoppen.

## 2.8.0 – Profilkarte, Cosmetics und Freunde (Auftrag `docs/prompts/2026-12-06-profil-und-freunde.md`)
- **Profilkarte**: Banner (statisch, animiert oder eigenes Bild 5:2), Avatar-Rahmen (animiert; Rang-Rahmen Platin-Kranz, Diamant-Facette, Drachenschwinge, Serien-Glut nur über Leistung), Profileffekte, Namensstile, Status, Über mich, eigene Kartenfarben, bis zu 6 automatisch verdiente Abzeichen, Rang-Vitrine mit bis zu 3 Übungen.
- **Editor** mit Live-Vorschau (Ausprobieren gratis) und neuer Shop-Reiter **„Profil“** – 35 Cosmetics, Shop-IDs als `kind:id`.
- **Freunde ohne Server**: Freundescode `LR-XXXX-XXXX`, Karte als Code `LRF1:…` teilen (deflate, ≤ 6 KB ohne Bilder), einfügen/aktualisieren/entfernen, Spitznamen, Bestenliste unter Freunden.
- **Vergleich**: Gesamt-Elo mit Differenz, Muskelgruppen als Balken und Netzdiagramm, gemeinsame Übungen mit Führung, Elo-Kurven beider (Gesamt/Gruppe/Übung, 4 W/3 M/6 M), letzte 4 Wochen. Nutzt den Vergleichsmodus des Betrachters (Karte enthält beide Modi).
- **Datenschutz**: Profilbild, eigenes Banner, Körpergewicht und Alter nur mit Schalter; Fotos, Ernährung, Geburtsdatum nie. Strenge Prüfung eingefügter Codes.
- DB-Version 4 (Store `friends`), Backup-Schema 3 (Freunde + Social-Profil).

## 2.7.4 – Shop-Widgets in der iOS-Widget-Auswahl gesperrt
- Die Vorschau in der Widget-Auswahl nutzt jetzt den echten Kaufstatus: Rang-Uhr, Wochenringe und Nächstes Ziel zeigen dort ein Schloss mit Preis, bis sie im Shop gekauft sind (vorher Beispielinhalt → wirkte gratis). Auf dem Home-Bildschirm waren sie schon gesperrt.
- Ganz ausblenden lässt iOS einzelne Widgets nicht: Die Widget-Liste wird beim Installieren festgelegt und zwischengespeichert; Apple empfiehlt für gekaufte Widgets genau diese gesperrte Ansicht.

## 2.7.3 – Eigenes iPhone-Plugin wird gefunden (App-Symbol, Widgets, Teilen, Face ID …)
- **Ursache (im iOS-Simulator nachgewiesen):** „LiftRankNative“ fehlte in `Capacitor.PluginHeaders`. Ohne Header wirft `registerPlugin` bei jedem Aufruf „plugin is not implemented on ios“ – damit waren Symbolwechsel, Widget-Daten, Ablaufdatum, Teilen-Menü, Face ID, Mediathek-Export und YouTube-Music-Öffnen still kaputt.
- **Fix:** `scripts/native-setup.mjs` trägt `LiftRankNativePlugin` nach `cap sync` in die `packageClassList` von `ios/App/App/capacitor.config.json` ein – Capacitor registriert es so schon beim Start und schreibt den Header. `MainViewController` meldet nur noch nach, falls es fehlt. `bridge.ts` nutzt ohne Header direkt die rohe Brücke.
- **Nachweis:** neuer Workflow `ios-diagnose.yml` (Simulator): Header enthält „LiftRankNative“, `getAppIcon`, `getSignature` und `setWidgetData` antworten. Der iOS-Build prüft jetzt bei jedem Lauf, dass das Plugin in der packageClassList steht.
- Symbolwechsel wartet, bis die App aktiv ist, und meldet nach 10 s eine Zeitüberschreitung statt still zu hängen.

## 2.7.2 – Shop-Widgets auf dem Home-Bildschirm
- Die drei Shop-Widgets gibt es jetzt auch als echte iPhone-Widgets: **Rang-Uhr** (klein/groß), **Wochenringe** (klein/mittel), **Nächstes Ziel** (mittel/groß) – zusätzlich zu Rang und Schritte.
- iOS zeigt alle Widgets einer App immer in der Auswahl. Noch nicht gekaufte zeigen deshalb ein Schloss mit „Im Shop freischalten“ und dem Preis; nach dem Kauf erscheint der Inhalt automatisch (Widget-Daten enthalten `owned`, `rings`, `goals`, `tierColor`).
- Wochenringe und Nächstes Ziel rechnen in App und Widget mit denselben Funktionen (`weekRings`, `nextGoals` in src/native/widgets.ts).
- Rang-Widget: „Rang“ statt „RANG“.
- **App-Symbol**: Das aktive Shop-Logo wird zum Home-Bildschirm-Symbol (gab es schon). Neu: Lehnt iOS den Wechsel ab, erscheint eine Meldung mit dem Grund; der Shop-Hinweis bei Logos erklärt das in der App richtig (statt der Safari-Anleitung). Symbole ohne Alphakanal gespeichert.

## 2.7.1 – Verbergen nach Wahl, Favoriten-Stern, Meldungen immer vorne
- **Verbergen** im Foto-Editor neu: statt eines festen Balkens frei verschieb- und skalierbare Formen (Oval, Balken – beliebig viele), Pinsel zum Übermalen und Radierer; Rückgängig und „Alles entfernen“. Vier Looks mit weicher Kante: Weich, Verpixelt (Mosaik), Milchglas, Nachtblau mit Gold-Linie. Live-Vorschau entspricht exakt dem gespeicherten Bild (`src/photos/cover.ts`).
- **Galerie**: Stern unten rechts auf jedem Bild markiert direkt einen Favoriten (mit Funkeln). Das Datenschutz-Popup vor dem ersten Foto und der Kasten „Gut zu wissen“ sind entfallen – „+ Foto“ führt direkt zur Aufnahme.
- **Profilbild**: Tipp auf den Kreis oben im Profil → Foto aufnehmen, aus der Mediathek, Datei hochladen oder ein Foto aus „Mein Weg“; danach rund zuschneiden (verschieben, zoomen). Gespeichert als 320-px-JPEG im Profil (lokal, im Backup enthalten), `src/ui/components/Avatar.tsx`.
- **Fotos löschen**: „Auswählen“ in der Galerie (oder Bild lange drücken) → mehrere Fotos auf einmal löschen, mit Rückgängig. Papierkorb oben in der Vollbild-Ansicht mit Rückfrage. „Zuletzt gelöscht“ hat „Alle endgültig löschen“.
- **Geschenk**: einmalig +1000 Coins beim ersten Start von 2.7.1 (`claimGift`, gemerkt in `wallet.gifts`).
- **Meldungen (Toasts) liegen jetzt über offenen Fenstern** statt dahinter. Schritte: Fehlt der Health-Zugriff, steht zusätzlich direkt im Fenster, wo man ihn erlaubt.

## 2.7.0 – Mein Weg (Fortschrittsfotos), Monatsrückblick mit Musik, Gym-Musik
- **Fortschrittsfotos „Mein Weg“** (Auftrag `docs/prompts/2026-12-05-fortschrittsfotos.md`): Aufnahme nach dem Training, auf der Startseite oder in der Galerie. Kamera mit Geister-Bild des letzten Fotos derselben Pose, Selbstauslöser 3/10 s, Gitter; Fotos auch aus der Mediathek. Posen (Vorne, Seite, Rücken, Bizeps, eigene), Zuschneiden 3:4, Drehen, Spiegeln, Helligkeit, Gesicht verbergen, Notiz.
- **Coins**: +5 für das erste Foto des Tages (pro Datum, nicht pro Foto; Löschen + Neu und nachgetragene Mediathek-Fotos geben keine Coins). Meilensteine 7/30/100 Foto-Tage: +15/+50/+150.
- **Galerie**: Monatsgruppen, Pose-/Favoriten-Filter, Wochen-Serie, Vollbild zum Durchwischen, Vergleich mit Schieberegler oder nebeneinander (mit Rangaufstiegen der Zeit), Zeitraffer 2–12 Bilder/s mit Video-Export in die Mediathek, „Zuletzt gelöscht“ (30 Tage), Rückblick „Vor 30/90/365 Tagen“, Punkte im Verlauf-Kalender.
- **Datenschutz**: Fotos bleiben nur auf dem Gerät (kein Upload, kein Teilen, keine Fotos in Widgets/Rangkarte), EXIF/Ort entfernt, Galerie-Sperre mit Face ID (Browser: unscharfer Vorhang). Keine Bewertung des Aussehens; Hinweis zu Körperbild mit Nummer gegen Kummer 116 111.
- **Foto-Backup** als eigene ZIP-Datei (Sichern/Importieren); normales Backup optional mit Fotos. Foto-Erinnerungen: nach dem Training, täglich oder wöchentlich.
- **Monatsrückblick** zum Durchtippen (Trainings, bewegte Kilos, Lieblingsübung, größte Verbesserung, Rang-Aufstiege, Fotos, Zusammenfassung) mit eigener, in der App erzeugter Musik; als Bild teilbar (ohne Fotos). Startseite vom 1. bis 14., im Verlauf jederzeit „bisher“.
- **Gym-Musik**: Knopf öffnet die eigene YouTube-Music-Playlist in der YouTube-Music-App (optional automatisch beim Trainingsstart). App-Töne mischen sich jetzt über laufende Musik, statt sie zu stoppen (iOS 17+).

## 2.6.0 – Erinnerung vor dem Ablauf, Rangkarte teilen, Mahlzeiten, Prognose
- **AltStore-Ablauf**: Die iPhone-App liest ihr Ablaufdatum selbst aus (embedded.mobileprovision). Ab 2 Tagen vorher Hinweis oben in der App mit Anleitung und „Vorher Backup sichern“; Mitteilungen 24 h und 3 h vorher; das Rang-Widget zeigt „Morgen erneuern“ / „Heute erneuern“; im Profil steht, bis wann die App läuft.
- **Teilen-Menü in der App**: Backup, CSV und Bilder gehen jetzt über das iOS-Teilen-Menü (In „Dateien“ sichern, Bild sichern, Nachrichten …). In der App gab es vorher keinen Download.
- **Rangkarte als Bild**: Rückseite der Karte → „Teilen“ erzeugt ein 1080 × 1350-Bild (Stufe, Emblem, Elo, Gewicht × Wdh., Perzentil, Datum).
- **Pausen-Mitteilung** abschaltbar (Profil → Training), mit Hinweis, falls Mitteilungen in iOS aus sind.
- **Mahlzeiten speichern**: „Als Mahlzeit speichern“ unter jeder Mahlzeit, beim Hinzufügen neuer Reiter „Mahlzeiten“ – ein Tipp trägt alles ein. Dazu „Wie gestern“ für die gleiche Mahlzeit vom Vortag.
- **Rangfenster 3 Wochen** statt 4 (bester Satz der letzten 21 Tage).
- **Prognose** in den Übungsdetails und auf der Kartenrückseite: Tempo in kg pro Woche (Ausgleichsgerade durch die laufende Bestleistung der letzten 8 Wochen) und ungefähres Datum für die nächste Unterstufe.

## 2.5.2 – Suchblätter bleiben gleich groß
- Beim Essen-Hinzufügen, „Übung hinzufügen“ und „Übungen auswählen“ hat das Blatt jetzt eine feste Höhe (92 % des Bildschirms, Desktop max. 780 px). Präzisere Suche = weniger Einträge oben, darunter bleibt Platz frei – das Fenster springt nicht mehr.
- `Sheet` hat dafür die neue Option `tall`; E2E prüft die gleichbleibende Höhe.

## 2.5.1 – Unterstufen aufsteigend und sichtbar ausgebaut
- **Zählung aufsteigend**: I → II → III, danach die nächste Stufe wieder ab I (vorher III → I).
- Die drei Unterstufen jeder Stufe sehen unterschiedlich aus: **I** schlichtes Motiv, **II** mit Zubehör (Hammer, Helmbusch, Schwerter, Lorbeer, Flügel, Kristallsplitter, Runenkreis, Drachenschwingen), **III** mit allen Details (Funken und glühendes Eisen, leuchtende Augen, Strahlen, Heiligenschein, Energieflammen, Feuer, Funkeln, Edelsteine am Banner). Auch in kleinen Listen erkennbar.

## 2.5.0 – Rang-Embleme, die zum Namen passen
- Neue Illustrationen statt Sechseck mit Winkeln: **Eisen** Amboss mit Schmiedehammer und Funken, **Bronze** Hoplitenhelm mit Helmbusch auf Rundschild, **Silber** Ritterhelm vor gekreuzten Schwertern, **Gold** Siegerpokal im Lorbeerkranz, **Platin** geflügelter Wächterschild mit Heiligenschein, **Diamant** Brillant mit Eissplittern, **Meister** Großmeister mit Kapuze, leuchtenden Augen und Runenkreis, **Legende** Drache mit Schwingen und Flammen.
- Unterstufe (III–I) als Banner unter dem Emblem. Animiert: Funkenflug, Augenglühen, Flügelschlag, drehender Runenkreis, züngelnde Flammen, Funkeln.

## 2.4.0 – Hammer-Strength-Geräte, Rang-Galerie, neue Abzeichen, Töne
- **57 Hammer-Strength-Geräte** (Plate-Loaded, Select, MTS) im neuen Bereich „Hammer-Strength-Geräte“, nach Muskelgruppen sortiert; jedes Gerät per Knopf in „Mein Gym“ übernehmbar. 2000-Ziele aus den eigenen Zielen skaliert (Steckgewicht 2,35 × Median, Scheiben 2,8 × Median), Referenzdaten für 22 neue Übungen von Strength Level (u. a. Hack Squat, Beinpresse, Maschinen-Schulterdrücken, Maschinen-Rudern, Beinstrecker/-beuger, Waden, Ab-/Adduktoren).
- **Rang-Galerie** im Ranking: eine Karte pro Übung mit Stufe, Elo, Abzeichen, bestem Satz (kg und Wdh.), Fortschrittsbalken und Abstand zur nächsten Unterstufe; Suche und Muskelgruppen-Filter.
- **Karten umdrehen**: Antippen dreht die Karte (3D) – Rückseite zeigt den Rang-Satz (bester Satz der letzten 4 Wochen) mit Datum, kg, Wdh., geschätzter Maximalkraft, wie viele Tage er noch zählt, Allzeit-Bestwert und den Knopf „Rang-Statistiken“.
- **Neue Rang-Abzeichen**: jede Stufe mit eigenem Ornament – Nieten (Eisen), Lorbeer (Bronze), Klingen (Silber), Flügel und Krone (Gold), Edelstein (Platin), Kristalle (Diamant), Hörner (Meister), Strahlenkranz (Legende). Animiert: Lichtreflex, Flügelschlag, funkelnder Stein, Strahlen.
- **Rang-Aufstieg** neu inszeniert: Flügel entfalten sich, Druckwelle und Lichtblitz genau beim Kino-Schlag; deckt jetzt die ganze App ab.
- **Töne** (live synthetisiert, abschaltbar unter Profil → Töne): Hantelscheiben-Klirren beim Abhaken, Glocken beim Pausenende, Münzen, Freischalten, Rekord-Arpeggio, Flammen-Rauschen, Kino-Schlag beim Aufstieg.
- **Animationen**: Druckwelle und Funken beim Satz-Abhaken, federnde Tab-Symbole, gestaffeltes Einblenden der Galerie-Karten.

## 2.3.1 – Keine Installationshinweise mehr, wenn LiftRank schon als App läuft
- In der iPhone-App (AltStore) und in der installierten Web-App entfällt der Einführungsschritt „Fast fertig“ (Installationsanleitung) und der Profil-Eintrag „Auf dem Gerät installieren“. Im normalen Browser bleiben beide.
- Neuer E2E-Test `e2e/installed.mjs`.

## 2.3.0 – Eigene iPhone-App für den Eigengebrauch (AltStore)
- **Widgets** für den Home-Bildschirm (WidgetKit): *Rang* (klein/mittel, mit Serie, Schritten, Coins) und *Schritte* (klein + Sperrbildschirm-Ring).
- **Home-Symbol wechselt** mit dem Shop-Logo (Blitz, Krone, Lorbeer; Klassik = Standard) über ein eigenes Capacitor-Plugin „LiftRankNative“.
- **Cloud-Build ohne Mac:** `.github/workflows/ios.yml` baut eine ungesignierte `.ipa` (macOS-Runner), die AltStore mit der eigenen Apple-ID signiert; Berechtigungen (App Group, optional HealthKit) werden mit `ldid` eingebettet.
- `scripts/native-setup.mjs` kopiert Swift-Dateien/Symbole, patcht Storyboard und Info.plist; `scripts/ios-patch.rb` legt das Widget-Ziel im Xcode-Projekt an.
- Anleitung: `docs/ALTSTORE.md`. Nicht auf echtem iPhone getestet (Swift lässt sich unter Linux nicht kompilieren).

## 2.2.1 – 2026-12-04 · Feinschliff nach iPhone-Test
- **Umschalter** (z. B. Ernährungsform, Mahlzeiten, Tempo): Die Markierung misst jetzt den tatsächlich gewählten Knopf aus. Sie sitzt exakt auf dem Wort, auch wenn die Wörter unterschiedlich lang sind („Alles“ und „Vegetarisch“). Vorher ging sie von gleich breiten Spalten aus und überdeckte Nachbarwörter. Auf sehr schmalen Displays wird die Schrift automatisch etwas kleiner.
- **Zahlenfelder:** Die Zahl hat Vorrang vor den +/−-Knöpfen. Eine dreistellige Größe wie 183 ist immer ganz sichtbar, ebenso 104,5 kg. Bei wenig Platz werden die Knöpfe kleiner, und zwei Felder nebeneinander rutschen auf schmalen Displays untereinander.
- **Ranking-Zeitfenster: 4 Wochen statt 90 Tage.** Der aktuelle Rang zeigt jetzt, was du gerade wirklich drückst. Nach längerer Pause rutscht er zurück; der Allzeit-Rang bleibt gespeichert.
- Neuer Layout-Test `e2e/layout.mjs` auf iPhone SE (320 px), iPhone 13 und Desktop. Er prüft die Abweichung zwischen Markierung und Knopf (< 1,5 px), ob Text abgeschnitten wird und ob sich Knöpfe überlappen.

## 2.2.0 – 2026-12-04 · Schritte-Tracker, evolvierende Serien-Flamme, Kino-Momente
- **Schritte:**
  - Tagesziel wählbar (6k–15k oder eigenes), Ring auf der Startseite, Wochenbalken, Strecke und kcal geschätzt, Schritte-Serie.
  - **App-Store-Version:** Die Schritte kommen automatisch aus **Apple Health / Health Connect** (`@capgo/capacitor-health`), beim Start, beim Zurückkehren in die App und alle 5 Minuten. Die Apple Watch ist eingeschlossen.
  - **Browser:** Ein ehrlicher Hinweis, dass der Schrittzähler des Handys dort nicht lesbar ist. Dafür gibt es **Live zählen** über den Bewegungssensor (eigener Algorithmus mit adaptiver Schwelle, Takt-Prüfung und Schüttel-Filter; der Bildschirm bleibt dabei an) und das Eintragen von Hand.
  - +3 Coins pro Tag mit erreichtem Ziel, nur für gemessene Schritte.
- **Serien-Flamme mit 7 Stufen:** Erloschen → Funke (1) → Glut (3) → Blauglut (7) → Plasma (14) → Sonnenfeuer (30) → Phönix (100 Tage). Für Wochen-Serien gelten 1/2/4/8/16/52.
  - Jede Stufe verändert Form, Farbe und Bewegung: Seitenzungen, steigende Funken, blau-weißer Kern, kreisende Glutteilchen, rotierende Strahlenkorona, Phönix-Flügel mit Prisma-Farbspiel.
  - Die Flamme steht im Tagesbelohnungs-Fenster, an der Wochen-Serie, an der Schritte-Serie und an der Login-Serie im Profil.
- **Kino-Momente:**
  - **Flammen-Evolution** ab „Glut“: Kinobalken, die alte Flamme zittert und implodiert, Lichtblitz, Schockwellen, Strahlenkranz, die neue Flamme schießt hervor, Funkenregen, Stufenname in Goldschrift.
  - **Schrittziel geknackt:** Der Ring füllt sich, ein Komet umkreist ihn, die Zahl zählt hoch, Blitz und Funken.
  - Jeder Moment läuft nur einmal pro Stufe bzw. Tag. Bei „Bewegung reduzieren“ erscheint er ohne Animation.
- **Native Brücke korrigiert:** `@capacitor/core` wird jetzt automatisch eingebunden, sobald es installiert ist. Ohne den Kern wären native Plugins in der App nicht erreichbar gewesen. Zusätzlich gibt es Ersatzwege über `Capacitor.Plugins` und die rohe Brücke.
- Setup-Skript: Apple-Health-Begründungen, `App.entitlements` mit HealthKit, Android-Berechtigung `READ_STEPS`.
- 79 Unit-Tests (neu: Schrittzähler, Serie, Flammenstufen, Health-Brücke). Neuer E2E-Test `e2e/steps.mjs`: Live-Zähler mit simuliertem Sensor, Evolution, Schrittziel-Moment, nur einmal pro Tag.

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
