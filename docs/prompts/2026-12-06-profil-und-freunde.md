# Folgeauftrag: Profilkarte, Cosmetics und Freunde – LiftRank 2.8

> **Für den Agenten:** Lies zuerst `CLAUDE.md` und die Folgeaufträge zu Coins/Shop (`2026-12-03-coins-und-shop.md`) und Fortschrittsfotos (`2026-12-05-fortschrittsfotos.md`). Der Nutzer ist **17 Jahre alt**. Inspiration ist das Profil-Erlebnis von Chat-Apps wie Discord (Banner, Avatar-Rahmen, animierte Profileffekte, Abzeichen, Freundesliste). **Nichts von Discord übernehmen:** keine Namen („Nitro“, „Decoration“ als Produktname), Logos, Farben, Icons, Texte oder Grafiken. Nur das Muster: eine persönliche, gestaltbare Profilkarte und Freunde, mit denen man sich vergleicht. Entscheidungen in `docs/DECISIONS.md`, Änderungen in `docs/CHANGELOG.md`.

---

## 0. Ziel in einem Satz

Jeder Nutzer hat eine **Profilkarte**, die er mit Banner, Avatar-Rahmen, Profileffekt, Namensfarbe, Abzeichen und einer Rang-Vitrine gestaltet. Die Teile gibt es im Coin-Shop oder als Belohnung für Ränge und Serien. Über einen **Freundescode** tauscht er Karten mit Freunden aus und **vergleicht** dann Ränge, Übungen, Elo-Kurven und Fortschritt Seite an Seite.

## 1. Grundsatzentscheidung: Freunde ohne Server (v1)

- LiftRank ist local-first, ohne Konto und ohne Server (CLAUDE.md §3, §12). Freunde werden deshalb in v1 **direkt ausgetauscht**:
  - Jeder hat einen **Freundescode**, z. B. `LR-7K3P-9QX2`, zufällig erzeugt und lokal gespeichert.
  - **Profilkarte teilen:** Die App erzeugt eine kompakte, komprimierte Zeichenkette, `LRF1:` + base64url (deflate). Sie wird über das Teilen-Menü an genau die Freunde geschickt, die der Nutzer wählt, z. B. per WhatsApp oder AirDrop.
  - Der Freund tippt in LiftRank auf **„Freund hinzufügen“ → „Einfügen“**. Hilfreich: Die App erkennt in der Zwischenablage einen `LRF1:`-Code und bietet „Code aus der Zwischenablage einfügen?“ an.
  - **Aktualisieren:** Jeder kann seine Karte jederzeit neu teilen. Ein neuer Code mit derselben Freundes-ID ersetzt die alte Karte. Die Ansicht zeigt dazu „Stand: vor 3 Tagen“.
- **Warum so:** Es gibt kein Konto, keine Daten auf fremden Servern und keine Fremden, die einen finden. Nur Menschen, denen man selbst einen Code schickt, sehen etwas. Das ist für einen 17-Jährigen die sicherste Variante.
- Die Daten sind so gebaut, dass ein **optionaler Server-Sync** (Phase 6, z. B. Supabase) später nur den Transport ersetzt: gleiche Karte, gleiche IDs, `updatedAt`. Bewusst nicht in v1.
- Ehrlich im UI: „Die Werte stammen vom Freund selbst und werden nicht geprüft.“

## 2. Profilkarte („Mein Profil“)

### 2.1 Aufbau (von oben nach unten)

1. **Banner** (oben, Seitenverhältnis 5:2, abgerundete Ecken):
   - Standard: Verlauf im aktuellen App-Design.
   - Shop-Banner: statische Kunstwerke und **animierte Banner**, alle selbst gezeichnet (SVG/CSS/Canvas), z. B. „Nordlicht“, „Gold-Funken“, „Neon-Gym“, „Sternennacht“, „Lavastrom“.
   - **Eigenes Banner-Bild:** aus Mediathek, Datei oder Kamera, zugeschnitten auf 5:2. Fotos aus „Mein Weg“ sind ausgeschlossen, die bleiben privat.
2. **Avatar** (vorhandenes Profilbild, überlappt den Bannerrand):
   - **Avatar-Rahmen** aus dem Shop, mit Animation, z. B. „Goldring“, „Flammenkranz“, „Lorbeer“, „Pulsring“, „Orbit“.
   - Rang-Rahmen, die nur mit Rang freigeschaltet werden: „Platin-Kranz“ ab Gesamt Platin, „Diamant-Facette“ ab Diamant, „Drachenschwinge“ ab Legende.
3. **Name** (Anzeigename, max. 24 Zeichen) mit **Namensstil**:
   - Standard Elfenbein. Aus dem Shop: Gold, Verlauf, schimmernder Verlauf (animiert).
   - Darunter der Freundescode klein und kopierbar.
4. **Status-Zeile** (max. 60 Zeichen, frei), z. B. „Push-Day 💪“. Optional ein Emoji vorne.
5. **Abzeichen-Reihe** (max. 6 sichtbar, Auswahl per Editor), automatisch verdient, nicht kaufbar:
   - Höchster Gesamtrang (Emblem aus `Emblems.tsx`).
   - Serie 7/30/100 Tage, 10/50/100 Trainings, erster PR, 1/10/100 Tonnen bewegt, Monats-Rückblick abgeschlossen, Frühaufsteher (Training vor 7 Uhr), Nachteule (nach 22 Uhr).
   - Jedes Abzeichen zeigt beim Antippen Name, Bedingung und Datum.
6. **Über mich** (max. 190 Zeichen).
7. **Rang-Vitrine:** bis zu 3 ausgewählte Übungen als kleine Rangkarten (Emblem, Stufe, Gewicht × Wdh.), Stil wie die Rang-Galerie.
8. **Kennzahlen:** Gesamt-Elo + Stufe, Trainings gesamt, Serie, „Mitglied seit“.

- **Profileffekt** (Shop, animiert): Ein Effekt liegt über der ganzen Karte und läuft einmal, wenn die Karte geöffnet wird, danach leise weiter, z. B. „Goldregen“, „Funkenflug“, „Nebel“, „Sternschnuppen“.
- `prefers-reduced-motion`: Alle Animationen ruhen, die Karte bleibt schön.
- **Kartenthema:** Akzentfarbe für Rahmen und Hintergrund der Karte. Die zwei Farben sind frei wählbar (Farbwähler), Standard aus dem App-Design.

### 2.2 Editor
- Profil → **„Profil bearbeiten“**: Live-Vorschau oben, darunter Reiter **Banner · Rahmen · Effekt · Name · Abzeichen · Vitrine · Texte**.
- Jeder Gegenstand zeigt: ausgerüstet / besitzt du / Preis / Bedingung mit Fortschritt („Diamant-Rang erreichen – du bist Platin II“). Antippen zeigt ihn in der Vorschau. **„Ausrüsten“** speichert, **„Kaufen“** führt in den Shop-Kauf (gleiche Kaufbestätigung wie im Shop).
- Ausprobieren ist immer kostenlos. Gespeichert wird nur, was man besitzt.

### 2.3 Shop
- Neuer Shop-Reiter **„Profil“** mit Gruppen Banner, Rahmen, Effekte, Namensstile. Gleicher Kauf-Ablauf und gleiche Coin-Buchungen wie bisher, Vorschau als Mini-Profilkarte.
- Preise passend zur Coin-Wirtschaft in `2026-12-03-coins-und-shop.md` (dort nachrechnen und ergänzen):
  - statisches Banner 100–200
  - animiertes Banner 300–500
  - Rahmen 150–400
  - Effekt 250–600
  - Namensstil 100–300
- Rang-Cosmetics sind nicht kaufbar.

## 3. Freunde

### 3.1 Freundesliste (neuer Bereich im Profil, Reiter „Freunde“)
- Karten der Freunde als Liste: Mini-Banner, Avatar mit Rahmen, Name im Namensstil, Gesamtstufe, „Stand: vor 2 Tagen“.
- Sortierung: Gesamt-Elo, zuletzt aktualisiert, Name.
- **Freund hinzufügen:** Code einfügen oder aus der Zwischenablage. Ein eigener Code wird abgelehnt („Das ist dein eigener Code“). Ein Duplikat aktualisiert die Karte.
- **Meine Karte teilen:** Vorschau, was geteilt wird, mit Schaltern (siehe 3.4). Dann Teilen-Menü mit dem Text: „Füg mich in LiftRank hinzu: LRF1:…“.
- Freund entfernen mit Bestätigung. Spitzname vergeben (nur lokal sichtbar).

### 3.2 Freundesprofil
- Seine Profilkarte genau so, wie er sie gestaltet hat, mit Banner, Rahmen, Effekt, Namensstil, Abzeichen und Vitrine.
- **„Vergleichen“** öffnet den Vergleich.

### 3.3 Vergleich (Herzstück)
- **Kopf:** beide Avatare mit Rahmen, dazwischen „vs“. Darunter Gesamt-Elo beider, Stufen-Embleme und Differenz („+84 Elo für dich“).
- **Muskelgruppen:** zwei Balken pro Gruppe (Brust, Rücken, Schultern, Bizeps, Trizeps, Unterarme, Beine, Core) in den beiden Profil-Akzentfarben. Dazu ein Netzdiagramm (Radar) beider Profile übereinander. Gruppen ohne Daten grau mit „keine Daten“.
- **Übungen:** nur Übungen, die beide haben (gleicher `standardsKey`, sonst gleicher Name). Pro Zeile Bestsatz (Gewicht × Wdh.), e1RM, Elo und Stufe beider. Wer vorne liegt, bekommt ein dezentes Gold-Häkchen. Oben „Du führst in 6 von 9 Übungen“.
- **Elo-Kurven:** Liniendiagramm mit beiden Kurven übereinander (Gesamt-Elo, wöchentliche Punkte, bis 26 Wochen), umschaltbar auf jede Muskelgruppe und jede gemeinsame Übung. Zeitraum 4 W / 3 M / 6 M. Eigene Kurve in der eigenen Akzentfarbe, Freund in seiner.
- **Fortschritt:** Elo-Zuwachs der letzten 4 Wochen beider („+62 vs. +41“), Trainings letzte 4 Wochen, Serie, bewegte Tonnen.
- **Vergleichsmodus beachten:** Die Karte enthält Elo für beide Vergleichsgruppen („Altersgruppe“ und „Alle Männer“). Der Vergleich nutzt den aktuell gewählten Modus des Betrachters.
- Ton: sportlich-freundlich, nie herabsetzend. „Knapp hinter dir“ statt „schlechter“.
- **Rangliste unter Freunden:** im Reiter Freunde oben eine kleine Bestenliste für Gesamt-Elo und für jede gemeinsame Übung (Auswahl). Du bist hervorgehoben.

### 3.4 Was eine geteilte Karte enthält (Datenschutz)
- **Immer:** Freundes-ID (zufällig), Anzeigename, Namensstil, Banner-ID oder eigenes Banner, Avatar-Rahmen, Effekt, Kartenfarben, Status, Über mich, Abzeichen, Vitrine, Gesamt- und Muskelgruppen-Elo (beide Modi), pro Übung Bestsatz + e1RM + Elo (beide Modi) + `standardsKey`, wöchentliche Elo-Punkte (26 Wochen, Gesamt und Gruppen, je Übung max. 26 Punkte), Trainings gesamt / 4 Wochen, Serie, Tonnen, Mitglied seit, `updatedAt`, App-Version.
- **Nur mit Schalter, Standard aus:**
  - Profilbild: wird auf 128 px verkleinert.
  - Eigenes Banner-Bild: wird auf 640×256 verkleinert, JPEG.
  - Körpergewicht.
  - Alter (nur „17“, nie das Geburtsdatum).
- **Nie:** Fortschrittsfotos, Ernährung, Schritte-Details, Geburtsdatum, Notizen, Geräte-Details, Backup-Daten.
- Alle Bilder vor dem Teilen neu zeichnen, damit Metadaten wegfallen (wie bei den Fotos).
- Größe: ohne Bilder ≤ 6 KB Code, mit Bildern ≤ 40 KB. Bei Überschreitung zuerst die Kurven ausdünnen.
- **Prüfung beim Einfügen:** Format, Versionsfeld, Wertebereiche (Elo 0–2000, Längen) und Größe (max. 120 KB). Ungültig → „Der Code ist unvollständig oder beschädigt.“ Keine HTML-Inhalte rendern, nur Text.

## 4. Datenmodell
- `profile.social`: `{ friendId, displayName, status, about, cardColors: [a, b], equipped: { banner, frame, effect, nameStyle }, customBanner?: Blob-Ref, badges: string[] (Auswahl), showcase: exerciseId[], share: { avatar, banner, bodyweight, age } }`
- `wallet.owned` bleibt der einzige Besitznachweis für Shop-Cosmetics. Neue `ItemKind`s: `banner | frame | effect | nameStyle`.
- Neuer Store `friends`: `{ id (friendId), card: FriendCard, nickname?, addedAt, updatedAt }`
- Abzeichen werden aus dem Zustand **berechnet**, nicht gespeichert (`src/social/badges.ts`). Nur `earnedAt` wird beim ersten Erreichen festgehalten (`profile.social.badgeDates`).
- Backup: `profile.social` und `friends` gehören ins normale Backup. Das eigene Banner-Bild nur mit dem Schalter „Fotos ins Backup“.

## 5. Technik & Struktur
- `src/social/types.ts`: Typen `FriendCard`, `SocialProfile`, `CosmeticDef`.
- `src/social/card.ts`: `buildMyCard(state)`, `encodeCard(card): Promise<string>` (deflate über `CompressionStream('deflate-raw')`, Fallback ohne Kompression mit Präfix `LRF0:`), `decodeCard(text): Promise<FriendCard>` mit Validierung.
- `src/social/compare.ts`: `compareProfiles(me, friend, mode)`, reine Funktionen, voll getestet.
- `src/social/badges.ts`, `src/social/cosmetics.ts` (Katalog mit Preisen, Bedingungen und Renderer-Schlüssel).
- `src/ui/social/*`: `ProfileCard` (wiederverwendbar für mich und Freunde, Größen „voll“ und „mini“), `ProfileEditor`, `Friends`, `FriendProfile`, `Compare`, `RadarChart`. Die vorhandene `LineChart` um eine zweite Linie erweitern.
- Animationen: CSS/SVG, 60 fps, nur `transform`/`opacity`, Effekte pausieren außerhalb des Bildschirms (`IntersectionObserver`).
- Design „Monaco bei Nacht“, Texte Deutsch, keine ALL-CAPS-Labels, Touch-Ziele ≥ 44 px, Zahlen tabellarisch.

## 6. Tests & Abnahme
- **Unit:**
  - Karte bauen → kodieren → dekodieren ergibt dieselben Daten.
  - Größenlimits werden eingehalten.
  - Ungültige Codes werden abgelehnt (abgeschnitten, falsche Version, Elo 5000, 200-KB-Code, HTML im Namen bleibt Text).
  - Datenschutz: Standard-Karte enthält weder Körpergewicht, Alter noch Bilder; Fotos sind nie enthalten.
  - Vergleich: gemeinsame Übungen, Führungsanzahl, Differenzen, Modus „Alle Männer“ gegenüber „Altersgruppe“.
  - Abzeichen-Bedingungen, Rang-Cosmetics freigeschaltet bzw. gesperrt, Kauf von Cosmetics über die vorhandene Wallet-Logik.
- **E2E** (iPhone 13 + Desktop):
  - Profil gestalten: Banner kaufen und ausrüsten, Rahmen, Effekt, Namensstil, Status, Vitrine.
  - Karte teilen: Code erzeugen.
  - Zweites, frisches Profil: Code einfügen → Freund erscheint → Freundesprofil → Vergleich mit Kurven.
  - Neuer Code ersetzt alte Karte.
  - Freund entfernen.
  - Keine Konsolenfehler.
- **Screenshots** von Profilkarte (statisch und mit Effekt), Editor, Freundesliste und Vergleich ansehen und bewerten, Gestaltung nachbessern.
- `npm run check` grün, neuer iOS-Build erfolgreich.

## 7. Nicht in v1
Server/Konto, Suche nach Fremden, öffentliche Ranglisten, Chat und Nachrichten, Kommentare und Likes, Teilen von Fortschrittsfotos, Push bei Freundes-Updates.
