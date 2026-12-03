# Auftrag: Coin-System, Tages-Streak & Coin-Shop (LiftRank 1.3)

> Für den Agenten: Lies `CLAUDE.md` (v. a. §3 PWA, §7 Design, §8 Datenmodell, §11 Qualität). Arbeite ohne Rückfragen, dokumentiere Entscheidungen in `docs/DECISIONS.md`.

## 1. Idee des Nutzers – präzisiert

**Einloggen** heißt: Die App wird an einem Kalendertag (lokale Zeit) geöffnet und die Tagesbelohnung abgeholt. Pro Tag gibt es genau eine Belohnung. Wer einen Tag auslässt, verliert die Streak, außer ein **Streak-Schutz** greift (siehe Shop).

### 1.1 Belohnungsplan (Streak-Tag n → Coins)
Die Streak läuft in **Zyklen zu je 50 Tagen**. Innerhalb eines Zyklus gilt (Position p = 1 … 50):

| Fall | Coins |
|---|---|
| normaler Tag | **10** |
| Wochentag 7 (p = 7) | **25** |
| p = 14 | **30** |
| p = 21 | **35** |
| p = 28 („ein Monat“) | **40** |
| p = 35, 42, 49 | **40** (Deckel – „skaliert bis ein Monat“) |
| p = 50, Streak 50 | **100** |
| p = 50, Streak 100 | **250** |
| p = 50, Streak 150, 200, … | **250** |
| Streak 365 | **1000** (Jahres-Krone, ersetzt den Tageswert) |

Ab Tag 51 beginnt der nächste Zyklus wieder mit 25 an Tag 57, 30 an Tag 64 und so weiter. Ein Bonus ersetzt die 10 des Tages, er kommt nicht dazu.

Richtwerte: 7 Tage = 85 Coins, 28 Tage = 370, 50 Tage = 770, 100 Tage = 1.690.

### 1.2 Streak-Regeln
- Letzte Abholung gestern → Streak + 1. Heute schon abgeholt → nichts. Mehr als ein Tag Lücke → pro verpasstem Tag wird ein Streak-Schutz verbraucht. Reichen die Schutz-Items nicht, beginnt die Streak wieder bei 1.
- Uhr zurückgestellt (heutiges Datum liegt vor der letzten Abholung) → keine Belohnung, kein Fehler.
- Gespeichert werden: Kontostand, aktuelle Streak, beste Streak, letzte Abholung, Streak-Schutz-Vorrat, Besitz, aktive Auswahl und die letzten 60 Buchungen. Das alles liegt in der IndexedDB (`meta`-Store, `id: 'wallet'`) und gehört ins Backup.

### 1.3 Tagesbelohnung (UI)
- Sie erscheint beim ersten Öffnen am Tag automatisch als cinematisches Sheet: großes „Tag n“, Betrag mit Coin-Animation, eine Leiste der 7 Tage der aktuellen Woche mit Beträgen (abgeholt, heute, kommend), der nächste große Meilenstein („Noch 12 Tage bis 100 Coins“), beste Streak und Streak-Schutz-Vorrat.
- Knopf **„Abholen“**: Die Coins fliegen in die Coin-Anzeige, der Kontostand zählt hoch.
- Die Coin-Anzeige (Pille mit Coin-Symbol und Kontostand) steht oben auf „Training“ und „Profil“. Ein Tipp darauf öffnet den Shop.
- Mitternacht bei geöffneter App oder Rückkehr aus dem Hintergrund: Die App prüft erneut.

## 2. Coin-Shop

Drei Kategorien mit je **drei stark unterschiedlichen** Designs, dazu Extras. Gekauft wird mit Bestätigung („Für 350 Coins kaufen?“). Gekauftes bleibt für immer und lässt sich jederzeit aktivieren oder wechseln.

### 2.1 Hintergrund-Designs (komplettes Farbthema + Hintergrund-Effekt + Display-Schrift)
Gratis ist der Standard **„Monaco bei Nacht“**: Mitternachtsblau/Pflaume, Champagner-Gold, Serifen.

| ID | Name | Charakter | Preis |
|---|---|---|---|
| `polar` | **Polarlicht** | eisiges Tiefblau, Chrom-/Eis-Akzent, animierte Nordlicht-Bänder, abgerundete Display-Schrift (SF Pro Rounded / Segoe UI Variable) | 350 |
| `emerald` | **Smaragd-Club** | tiefes Racing-Grün, Messing-Gold, feines Art-déco-Linienmuster, klassische Didot-Schrift | 450 |
| `carbon` | **Carbon Rosso** | Carbon-Gewebe-Textur, Rennrot-Akzent, Silber-Text, schmale Motorsport-Schrift (Avenir Next Condensed / Bahnschrift) | 550 |

### 2.2 App-Logos (In-App-Logo, Intro, Favicon und iPhone-Home-Symbol beim nächsten „Zum Home-Bildschirm“)
Gratis ist **„Klassik“** (Gold-Sechseck mit Winkeln).

| ID | Name | Motiv | Preis |
|---|---|---|---|
| `blitz` | **Carbon-Blitz** | roter Blitz auf Carbon-Schild | 120 |
| `krone` | **Chrom-Krone** | Chromkrone im Kreis auf Schwarz | 180 |
| `lorbeer` | **Lorbeer** | goldener Lorbeerkranz mit LR-Monogramm auf Smaragd | 250 |

Ehrlicher Hinweis im Shop: Ein Web-App-Symbol auf dem Home-Bildschirm lässt sich nicht automatisch tauschen. Auf dem iPhone übernimmt man es durch Entfernen und erneutes „Zum Home-Bildschirm“. Unter Windows bleibt das Startmenü-Symbol gleich.

### 2.3 Widgets (auf der Startseite „Training“, einzeln ein- und ausschaltbar)
Ehrlicher Hinweis: Web-Apps können keine echten iOS- oder Windows-Home-Widgets anlegen. Die Widgets erscheinen deshalb in der App auf der Startseite.

| ID | Name | Inhalt | Preis |
|---|---|---|---|
| `ringe` | **Wochenringe** | drei Ringe: Trainings / Wochenziel, Arbeitssätze / 40, Login-Tage / 7 | 150 |
| `ziel` | **Nächstes Ziel** | die 3 Übungen, die ihrer nächsten Stufe am nächsten sind, mit „+x kg“ und Fortschrittsbalken | 200 |
| `uhr` | **Rang-Uhr** | Chronographen-Zifferblatt 0–2000 mit Stufenfarben auf dem Ring, Zeiger auf der Gesamt-Elo | 300 |

### 2.4 Extras
| ID | Name | Wirkung | Preis |
|---|---|---|---|
| `schutz` | **Streak-Schutz** | rettet die Streak für einen verpassten Tag, max. 2 auf Vorrat | 75 |

Wirtschaft: Das erste Widget gibt es nach etwa 2 Wochen, das erste Design nach rund einem Monat. Alles zusammen kostet 2.550 Coins, das entspricht etwa 150 Tagen tägliche Streak (rund 5 Monate).

## 3. Technik
- Reine Logik in `src/rewards/schedule.ts` (Belohnung pro Tag, Abhol-Logik, Wochenleiste, nächster Meilenstein) und `src/rewards/catalog.ts` (Artikel, Preise), beide ohne DOM und voll getestet.
- Themes über `data-theme` am `<html>` und CSS-Variablen. Akzentfarben laufen über `--acc-rgb` und `--fg-rgb`, keine fest codierten Gold-Werte mehr. Dazu Hintergrund-Varianten in `.cine-bg`.
- Logos als SVG-Komponenten, PNGs für `apple-touch-icon` per `scripts/icons.mjs`.
- Beim Wechsel von Design oder Logo werden `theme-color`, Favicon und `apple-touch-icon` live getauscht.

## 4. Akzeptanz
- Unit-Tests: Belohnungstabelle oben (Tag 1, 7, 14, 21, 28, 35, 49, 50, 57, 64, 100, 150, 365), Summen 7/28/50/100, Streak-Folgetag, Lücke mit und ohne Schutz, gleicher Tag, Uhr zurück.
- E2E: Tagesbelohnung erscheint → Abholen → 10 Coins. Mit 2.000 Coins Design, Logo und Widget kaufen und aktivieren. Das Design wechselt sichtbar (Screenshot jedes Designs), das Widget erscheint auf der Startseite, der Kontostand stimmt.
- Kein Konsolenfehler, `prefers-reduced-motion` respektiert, alle vier Designs ohne Kontrastprobleme.
