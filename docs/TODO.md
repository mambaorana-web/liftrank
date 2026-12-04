# Offene Punkte

## Vom Nutzer im Gym zu prüfen (App fragt im Onboarding)
- [ ] Brustpresse flach: Scheiben (Iso-Lateral) oder Steckgewicht?
- [ ] Rudern am Kabel: Block bis 135 oder 145 kg?
- [ ] Kabelturm: Übersetzung (1:1 / 2:1 / 4:1)?
- [ ] Multipresse: Bankwinkel wirklich ~40°?

## Technik (sobald Paket-Installation möglich ist)
- [ ] `@types/react`, `@types/react-dom` installieren und `src/**/*.tsx` in `tsconfig.json` aufnehmen (UI ist bisher nur per esbuild/E2E geprüft).
- [ ] ESLint + Prettier einrichten.
- [ ] Optional: auf Vite + vite-plugin-pwa umstellen (DECISIONS.md).
- [ ] Lighthouse-Lauf (Ziel ≥ 90 PWA/Performance/Accessibility) dokumentieren.

## Ranking & Daten
- [ ] Alterstabellen pro Übung (Strength Level „By Age“) direkt einbinden statt Altersfaktor.
- [ ] Referenzdaten für „Weitere Übungen“ (Schulterdrücken, Seitheben, Klimmzüge, Dips, Beine, Core) – Phase 5.
- [ ] Altersfaktor für Unterkörper (0,94) aktivieren, sobald Bein-Übungen Referenzdaten haben.
- [ ] Bodyweight-Übungen mit Wiederholungs-Standards (Klimmzüge/Dips ohne Zusatzgewicht).

## UI
- [ ] Drag & Drop für Übungsreihenfolge (aktuell Hoch/Runter).
- [ ] lb-Umschaltung.
- [ ] Light Mode.

## Phase 6 (optional)
- [ ] Cloud-Sync (z. B. Supabase) – Datenmodell hat UUIDs, `updatedAt`, Soft-Deletes.
- [ ] Tauri-Windows-Build.
- [ ] Freunde-Vergleich.

## Nach 2.0 (aus der Wettbewerbsanalyse)
- [x] Barcode-Scan auch auf dem iPhone (2.1: eigener Leser).
- [ ] Bundeslebensmittelschlüssel 4.0 einbinden (Lizenzbedingungen auf blsdb.de prüfen) → >7.000 Lebensmittel.
- [ ] Supersätze/Zirkel im Training.
- [ ] Übungsanleitungen mit Technik-Hinweisen und Animation.
- [x] Planer: Protein bei hohen Zielen (2.1: Korridor 90–120 %).
- [x] Trainings-/Ruhetag-Ziel (2.1).
- [x] UI-Code typprüfen (2.0: `tsconfig.ui.json` mit React-Shim).

## App Store (siehe docs/APPSTORE.md)
- [ ] `npm install` + `npm run native:add:ios` auf einem Mac ausführen, auf dem iPhone testen.
- [ ] Apple-Developer-Konto (Elternteil), Bundle-ID festlegen, Datenschutzerklärung veröffentlichen.
- [x] Homescreen-Widget (WidgetKit) + Symbol-Wechsel – 2.3.0, noch nicht auf echtem iPhone getestet (docs/ALTSTORE.md)
- [x] Apple Health: Schritte lesen (2.2).
- [ ] Apple Health: Körpergewicht und Trainings schreiben.
- [ ] Live Activity für den Pausentimer.
- [ ] Schritte im Hintergrund auch im Browser: nicht möglich (keine Web-API) – erst mit der App.
