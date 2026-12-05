# Folgeauftrag: Fortschrittsfotos („Mein Weg“) – LiftRank 2.7

> **Für den Agenten:** Lies zuerst `CLAUDE.md`. Dieser Auftrag ergänzt LiftRank um tägliche Fortschrittsfotos mit Galerie, Vergleich und Zeitraffer. Arbeite eigenständig, dokumentiere Entscheidungen in `docs/DECISIONS.md`, ergänze `CHANGELOG.md`, Tests und E2E. Der Nutzer ist **17 Jahre alt**. Datenschutz und ein gesunder Umgang mit dem eigenen Körperbild haben Vorrang vor jedem Feature (Abschnitt 1).

---

## 0. Ziel in einem Satz

Der Nutzer macht – am liebsten direkt nach dem Training – ein Foto von sich, bekommt dafür einmal am Tag Coins und kann in einer eigenen Galerie durch seinen ganzen Weg wischen, zwei Tage nebeneinander vergleichen und seinen Fortschritt als Zeitraffer abspielen. Alles bleibt ausschließlich auf seinem Gerät.

## 1. Leitplanken (verbindlich, vor allem anderen umsetzen)

### 1.1 Fotos verlassen nie das Gerät
- Speicherung nur lokal (IndexedDB, eigener Store `photos`). **Kein Upload, keine Cloud, kein Sync, keine Analyse durch Dritte.** Auch Open Food Facts o. Ä. bekommt nie ein Bild.
- Keine Fotos in den Widgets, im App-Symbol, in Mitteilungen oder in der Rangkarte zum Teilen.
- Teilen eines Fortschrittsfotos gibt es **nicht** in v1. (Begründung in `DECISIONS.md`: Minderjähriger, Körperfotos; ein versehentlich geteiltes Bild lässt sich nicht zurückholen.) Der Nutzer kann ein Bild bewusst über „In Fotos sichern“ in seine eigene iPhone-Mediathek exportieren – mit einem kurzen Hinweis vorher.
- **App-Sperre für die Galerie** (Schalter, Standard an): Galerie öffnet erst nach Face ID / Code, sobald die native App das kann; im Browser stattdessen ein unscharfer Vorhang „Zum Anzeigen tippen“. Vorschaubilder außerhalb der Galerie sind immer leicht unscharf.
- Beim ersten Öffnen ein kurzer, freundlicher Hinweis: „Deine Fotos bleiben nur auf diesem iPhone. Fotos ohne Shirt sind okay, aber mach nur Bilder, die du auch in einem Jahr noch auf dem Handy haben willst. Keine Nacktfotos.“

### 1.2 Gesundes Körperbild
- **Keine Bewertung des Aussehens.** Keine KI-„Körperfett-Schätzung“, kein „Score“, keine Ränge, keine Vergleiche mit anderen Menschen, keine Vorher-Nachher-Bilder fremder Personen.
- Formulierungen immer neutral bis stärkend und auf Konsequenz bezogen: „Tag 34 deines Wegs“, „12 Fotos diesen Monat – stark durchgezogen“. Nie „Du siehst schon besser aus“ oder „noch zu dünn/zu dick“.
- Coins belohnen **das Dranbleiben**, nie eine Veränderung am Körper.
- Erkennt die Ernährungs-Logik bereits Warnzeichen (siehe Prompt 2.0 §1, Schutzgrenzen für Jugendliche), zeigt die Foto-Funktion keine Gewichts- oder Körperzahlen im Vergleich an und erinnert nicht täglich ans Fotografieren.
- Im Info-Bereich ein Satz: „Wenn dich die Fotos eher stressen als motivieren, schalte die Erinnerung aus oder mach nur alle zwei Wochen eins. Bei Sorgen ums Essen oder den Körper: Eltern, Ärztin oder Arzt – oder anonym und kostenlos die Nummer gegen Kummer: 116 111.“

## 2. Fotos aufnehmen

### 2.1 Einstiegspunkte
1. **Trainings-Zusammenfassung** (nach „Training beenden“): Karte „Fortschrittsfoto machen?“ mit Knopf **„Foto machen“** und „Heute nicht“. Erscheint nur, wenn heute noch kein Foto existiert. Danach kein zweites Mal am selben Tag.
2. **Training-Tab** (Startseite): kleine Karte „Mein Weg“ mit dem letzten Bild (unscharf) und „Heutiges Foto“, solange heute keins existiert; danach „Heute erledigt ✓ – Tag 34“.
3. **Profil → Mein Weg** (Galerie) mit **+**-Knopf.
4. Optional: Ruhetage zählen genauso – das Foto ist nicht ans Training gebunden.

### 2.2 Aufnahme-Ablauf
- **Kamera mit Geister-Bild (Onion Skin):** Das letzte Foto derselben Pose liegt halb durchsichtig über dem Kamerabild, damit Abstand, Winkel und Haltung jedes Mal gleich sind. Das ist der wichtigste Trick für vergleichbare Bilder. Regler für die Deckkraft, Schalter zum Ausblenden.
- Umsetzung: `getUserMedia` mit Front- und Rückkamera umschaltbar (im Browser und im WKWebView der App; Kamera-Begründung ist schon in der Info.plist). Fallback ohne Live-Kamera: `<input type="file" accept="image/*" capture="user">` – dann ohne Geister-Bild, aber mit Ausrichtungs-Schritt (2.3).
- **Selbstauslöser** 3 s / 10 s mit großem Countdown und Ton, damit das Handy auf eine Ablage gestellt werden kann. Gitterlinien-Schalter.
- **Pose wählen** vor der Aufnahme: Vorne · Seite · Rücken · Bizeps (eigene Posen anlegbar, z. B. „Schulter“). Pro Tag darf jede Pose ein Bild haben. Standard-Pose = die zuletzt benutzte.
- Auch **aus der Mediathek wählen** (Foto vom Gym-Spiegel). Dann Datum aus den Bilddaten übernehmen, falls vorhanden, sonst heute; Datum änderbar.
- Nach der Aufnahme: Vorschau mit **Behalten / Nochmal**.

### 2.3 Bearbeiten (bewusst schlicht)
- Zuschneiden auf festes Format **3:4**, Drehen, Spiegeln (Selfies sind oft gespiegelt).
- **Gesicht verbergen** (optional, ein Tipp): schwarzer oder unscharfer Balken über den oberen Bildteil, frei verschiebbar. Empfohlen für alle, die ihre Bilder später exportieren.
- **Keine Schönheitsfilter**, kein Weichzeichnen der Haut, keine Körperformung. Nur Helligkeit ±, damit Gym-Licht ausgeglichen werden kann.

### 2.4 Speicherung & Daten
- Bild beim Speichern auf max. **1440 px lange Kante**, JPEG Qualität ≈ 0,82 verkleinern (≈ 200–400 KB); zusätzlich ein Vorschaubild 360 px (≈ 25 KB) für die Galerie. EXIF-Metadaten (Ort!) **entfernen** – durch das Neuzeichnen im Canvas automatisch erfüllt, im Test prüfen.
- Datensatz `ProgressPhoto`: `id`, `date` (lokales Datum JJJJ-MM-TT), `takenAt`, `pose`, `blob`, `thumb`, `width`, `height`, `workoutId?` (falls direkt nach einem Training), `bodyweightKg?` (zum Zeitpunkt, aus dem Gewichts-Log), `note?` (max. 140 Zeichen, z. B. „Push-Tag, gut gepumpt“), `favorite`, `createdAt`, `updatedAt`, `deletedAt?`.
- Speicherbedarf im Profil anzeigen („82 Fotos · 24 MB“). `navigator.storage.persist()` ist schon aktiv; zusätzlich Warnung, wenn `navigator.storage.estimate()` knapp wird.
- Löschen mit Bestätigung; gelöschte Fotos 30 Tage im „Zuletzt gelöscht“-Bereich (Soft-Delete), danach endgültig.

## 3. Coins (Anti-Spam)

- **+5 Coins für das erste Foto eines Tages** (lokales Datum), egal welche Pose. Weitere Fotos am selben Tag: 0 Coins, mit Hinweis „Heute schon belohnt – morgen gibt’s wieder Coins“.
- Gebucht wird pro **Datum**, nicht pro Foto: `wallet.photoCoinDates: string[]`. Löschen und neu aufnehmen bringt am selben Tag **keine** zweiten Coins. Fotos aus der Mediathek mit einem Datum in der Vergangenheit geben **keine** Coins (sonst könnte man rückwirkend 100 Tage nachtragen) – nur Bilder mit Datum = heute.
- **Foto-Serie** (eigene kleine Flamme in der Galerie, nicht mit der Login-Serie vermischt): Wochen in Folge mit mindestens 3 Fotos. Meilenstein-Boni einmalig: 7 Foto-Tage = +15, 30 = +50, 100 = +150. Zahlen in `src/rewards/schedule.ts` neben den anderen Werten, Wirtschaft im Prompt `2026-12-03-coins-und-shop.md` nachrechnen und dokumentieren.
- Gleiche Coin-Animation wie bei der Tagesbelohnung, aber kürzer (keine Vollbild-Szene).

## 4. Galerie „Mein Weg“

### 4.1 Ansichten
- **Zeitstrahl (Standard):** Raster mit Vorschaubildern, gruppiert nach Monat („Dezember 2026 · 14 Fotos“), neueste oben. Pose-Filter als Chips (Alle · Vorne · Seite · Rücken · Bizeps), Favoriten-Filter. Tage ohne Foto werden nicht als Lücke gezeigt, aber die Monatsüberschrift zeigt die Anzahl.
- **Vollbild-Betrachter:** horizontal **durchwischen** (Tag für Tag, innerhalb der gewählten Pose), mit Datum, „Tag 34“, Körpergewicht des Tages, Notiz und Trainings-Hinweis („nach Push-Training · Brust Gold II“). Zoom per Doppeltipp/Pinch. Nach unten wischen schließt.
- **Vergleich:** zwei Fotos wählen (Standard: erstes und neuestes derselben Pose) → **Schieberegler** über dem Bild (links vorher, rechts nachher) oder nebeneinander. Darunter neutral: Zeitabstand („98 Tage“), Gewichtsänderung, sofern vorhanden, und welche Ränge in der Zeit gestiegen sind (aus dem Elo-Verlauf: „Brust Silber III → Gold II“). Das verknüpft Aussehen mit Leistung, ohne das Aussehen zu bewerten.
- **Zeitraffer:** alle Fotos einer Pose als Daumenkino mit Geschwindigkeitsregler (2–12 Bilder/s), Datum unten eingeblendet. Export als Video **nur** in die eigene Mediathek (gleicher Hinweis wie beim Bild-Export), sonst nur in der App ansehen.
- **Kalender:** im bestehenden Trainings-Kalender (Verlauf) bekommen Tage mit Foto einen kleinen Punkt; Tippen öffnet das Foto.

### 4.2 Rückblicke (Eigenidee)
- **„Vor 30 Tagen“ / „Vor 90 Tagen“:** Gibt es ein Foto genau (± 2 Tage) vor 30/90/365 Tagen, erscheint am Tag des heutigen Fotos eine Karte mit dem automatischen Vergleich.
- **Monatsrückblick:** Am 1. eines Monats eine Karte „Dein November“: Anzahl Fotos, Trainings, Rangaufstiege, Vergleichsbild Monatsanfang ↔ Monatsende.

## 5. Erinnerungen (sanft, abschaltbar)

- Profil → „Mein Weg“: Erinnerung **aus / nach jedem Training / täglich um Uhrzeit X / wöchentlich (z. B. Sonntag)**. Standard: **nach jedem Training** (nur die Karte in der Zusammenfassung, keine Mitteilung).
- Tägliche/wöchentliche Mitteilung über die vorhandenen lokalen Mitteilungen (`LocalNotifications`, eigene IDs ab 4900). Text neutral: „Zeit für dein Fortschrittsfoto 📸“. Keine Mitteilung, wenn heute schon ein Foto existiert.
- Tipps im Info-Bereich der Kamera: gleiches Licht, gleiche Uhrzeit (am besten direkt nach dem Training oder morgens), gleicher Ort, gleiche Kleidung, Handy auf Brusthöhe.

## 6. Backup & Import

- Fotos sind groß. Deshalb **getrennt** vom normalen Backup:
  - Normales JSON-Backup bleibt klein und enthält nur die Foto-Metadaten (ohne Bilder) – Schalter „Fotos ins Backup aufnehmen“ (Standard aus).
  - Eigener Export **„Fotos sichern“**: eine ZIP-Datei (`liftrank-fotos-JJJJ-MM-TT.zip`) mit `photos.json` + `JJJJ-MM-TT_pose.jpg`, über das native Teilen-Menü („In Dateien sichern“). ZIP ohne externe Bibliothek (store-only, eigener kleiner Writer in `src/ui/zip.ts`, Test mit bekannter CRC).
  - Import erkennt beide Formate, überspringt Duplikate (gleiche `id`).
- Die Ablauf-Erinnerung (2.6) erwähnt zusätzlich „Fotos sichern“, wenn das letzte Foto-Backup älter als 30 Tage ist.
- **„Alle Daten löschen“** löscht auch die Fotos (Text der Bestätigung entsprechend ergänzen).

## 7. Technik

- Neuer Store `photos` in `src/db` (Schema-Migration, Blobs direkt in IndexedDB). Die Galerie lädt **nur Vorschaubilder**; Vollbilder erst beim Öffnen, Objekt-URLs nach dem Schließen wieder freigeben (`URL.revokeObjectURL`) – wichtig für den Speicher auf dem iPhone.
- Bildverarbeitung in `src/photos/process.ts` (Canvas: Zuschneiden, Drehen, Spiegeln, Gesichtsbalken, Verkleinern, JPEG). Reine Rechenfunktionen (Zielgröße, Zuschnitt-Rechteck, Coin-Regel, Serien) in `src/photos/logic.ts` mit Unit-Tests.
- Kamera-Komponente `src/ui/components/Camera.tsx` mit sauberem Stoppen aller Tracks beim Schließen (sonst bleibt die Kamera-Anzeige im iOS-Statusbalken an).
- Face-ID-Sperre: neue native Methode `authenticate({ reason })` im Plugin `LiftRankNative` (LocalAuthentication, `NSFaceIDUsageDescription` in `native-setup.mjs` ergänzen: „LiftRank schützt deine Fortschrittsfotos mit Face ID.“). Im Browser Fallback auf den Vorhang.
- Export in die Mediathek: native Methode `saveToPhotos({ base64 })` (`NSPhotoLibraryAddUsageDescription`), sonst Teilen-Menü.
- Wischgesten mit Pointer-Events, 60 fps, `prefers-reduced-motion` respektieren (dann Überblenden statt Gleiten).
- Design im Stil „Monaco bei Nacht“: Galerie mit dunklem Passepartout, Gold-Haarlinie um das aktive Bild, Datum in Serifen-Ziffern. Kein Filmkorn über den Fotos.

## 8. Tests & Abnahme

- **Unit:** Coin-Regel (erstes Foto am Tag +5, zweites 0, Löschen + Neu 0, Mediathek-Foto mit altem Datum 0, Tageswechsel um Mitternacht lokal), Foto-Serie und Meilensteine, Zuschnitt-/Größenberechnung, ZIP-Writer (CRC, gültige Struktur), Rückblick-Suche (± 2 Tage), Soft-Delete nach 30 Tagen.
- **E2E (iPhone-13- und Desktop-Viewport, Kamera über Datei-Fallback):** Training beenden → „Foto machen“ → Bild wählen → zuschneiden → speichern → +5 Coins → zweites Foto → keine Coins → Galerie zeigt 2 Bilder → Vollbild wischen → Vergleich mit Schieberegler → Zeitraffer startet → Foto löschen → „Zuletzt gelöscht“ → wiederherstellen → „Fotos sichern“ erzeugt ZIP → Import auf frischem Profil stellt Fotos wieder her.
- Prüfen: gespeichertes JPEG enthält keine EXIF-/GPS-Daten; Kamera-Tracks sind nach dem Schließen gestoppt; kein Foto taucht in Widget-Daten, Rangkarte oder normalem Backup (Standard) auf.
- Screenshots von Aufnahme mit Geister-Bild, Galerie, Vergleich und Zeitraffer ansehen und bewerten, bevor ausgeliefert wird.

## 9. Nicht in diesem Auftrag

KI-Körperanalyse, Körperfett-Schätzung, Teilen mit Freunden oder in sozialen Netzen, Cloud-Speicher, Vergleich mit anderen Nutzern, Filter, die den Körper verändern.
