# LiftRank

Gym-Tracker mit **Elo-Ranking von 0 bis 2000** – für iPhone und Windows, offline-fähig, ohne Konto.

- Deine 11 Übungen aus „Mein Gym“ (Hammer Strength + Kurzhanteln) sind schon angelegt, plus „Weitere Übungen“.
- Arbeits-, Aufwärm-, Drop- und Versagens-Sätze loggen, „Letztes Mal“ direkt daneben, Pausentimer, Vorlage „Oberkörper“.
- Körpergewicht mit Verlauf (Rohwerte + 7-Tage-Schnitt).
- Elo pro Übung, Muskelgruppe und gesamt, acht Stufen (Eisen → Legende) mit je drei Unterstufen, Muskelkarte, Elo-Verlauf.
- **Vergleichs-Toggle:** „Altersgruppe (17)“ ↔ „Alle Männer“.
- Trainingspläne aus deinem Übungs-Pool.
- Coins für jeden Login-Tag, Streak-Boni und ein Coin-Shop mit Designs, Logos und Widgets.
- Backup als Datei (iPhone ↔ PC), CSV-Export.

## Installieren
Siehe **[docs/DEPLOY.md](docs/DEPLOY.md)** – kurz: Ordner `dist/` kostenlos bei Netlify oder GitHub Pages hochladen, dann
- **iPhone:** in Safari öffnen → Teilen → „Zum Home-Bildschirm“,
- **Windows:** in Edge/Chrome öffnen → „App installieren“.

## Backup
Profil → **Backup exportieren**. Die App erinnert alle 14 Tage. Import auf dem anderen Gerät: Profil → **Backup importieren**.

## Wie das Ranking rechnet
Bester Arbeitssatz der letzten 4 Wochen → geschätztes 1RM (Epley/Brzycki, max. 15 Wdh.) → Perzentil gegenüber trainierenden Männern deines Körpergewichts (Strength Level) → `Elo = 1000 + 400 · log10(p / (1 − p))`. Details: [CLAUDE.md](CLAUDE.md) §5, [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md), [docs/DECISIONS.md](docs/DECISIONS.md).

## Entwicklung
```bash
npm install
npm run dev         # http://localhost:5173 (baut bei Änderungen neu)
npm test            # Unit-Tests Ranking-Engine (node:test)
npm run typecheck   # strikter TS-Check für Logik/Daten/Tests
npm run build       # → dist/
npm run e2e         # Playwright: iPhone- + Desktop-Durchlauf inkl. Offline
npm run standards   # Referenzdaten aus data/raw neu erzeugen
```

Struktur: `src/ranking` (reine Logik, getestet) · `src/data` (Typen, Seed, Referenzdaten) · `src/db` (IndexedDB) · `src/app` (Store, Router) · `src/ui` (Screens & Komponenten).

> Rankings sind Schätzungen auf Basis öffentlicher, teils selbst berichteter Daten – kein Gesundheits- oder Leistungsgutachten.
