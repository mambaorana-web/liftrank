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
- [ ] Vorlagen im UI anlegen/bearbeiten (aktuell: Seed-Vorlage + freies Training).
- [ ] lb-Umschaltung.
- [ ] Light Mode.

## Phase 6 (optional)
- [ ] Cloud-Sync (z. B. Supabase) – Datenmodell hat UUIDs, `updatedAt`, Soft-Deletes.
- [ ] Tauri-Windows-Build.
- [ ] Freunde-Vergleich.
