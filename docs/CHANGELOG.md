# Changelog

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
