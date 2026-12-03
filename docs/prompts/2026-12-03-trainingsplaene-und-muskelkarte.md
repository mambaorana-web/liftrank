# Auftrag: Trainingspläne & neue Muskelkarte (LiftRank 1.2)

> Für den Agenten: Lies zuerst `CLAUDE.md` (Abschnitte 4, 5.4, 7, 8, 10, 11). Dieser Auftrag ergänzt ihn. Arbeite ohne Rückfragen; dokumentiere Entscheidungen in `docs/DECISIONS.md`, Änderungen in `docs/CHANGELOG.md`.

## Ausgangslage
- Es gibt nur die fest eingebaute Vorlage „Oberkörper“. Der Nutzer kann keine eigenen Trainingspläne anlegen.
- Die Muskelkarte (`src/ui/components/BodyMap.tsx`) legt farbige Muskelflächen auf eine separate Körpersilhouette. Die Flächen passen nicht zur Silhouette: Arme und Schultern ragen sichtbar über den Körper hinaus, die graue Vorlage scheint durch (Screenshot des Nutzers, iPhone, 03.12.2026).

## Teil A – Trainingspläne erstellen und verwalten

### A1 Datenmodell
- `Template` bleibt: `{ id, name, items: { exerciseId, sets, warmups }[], createdAt, updatedAt, deletedAt? }`. Ergänze optional `lastUsedAt?: number`.
- `Workout` bekommt `templateId?: string`, damit „zuletzt trainiert“ pro Plan stimmt.
- Löschen ist ein Soft-Delete (`deletedAt`) mit „Rückgängig“-Toast. Keine DB-Schema-Änderung nötig (Dokument-Store).

### A2 Store-Aktionen (`src/app/store.ts`)
`newTemplate()`, `saveTemplate(t)`, `deleteTemplate(id)`, `restoreTemplate(id)`, `duplicateTemplate(id)` und `templateFromWorkout(workoutId, name)`. Jede Änderung wird sofort persistiert. `startWorkout(templateId)` setzt `templateId` und `lastUsedAt`.

### A3 Oberfläche „Training“
- Bereich **„Deine Trainingspläne“**: Der zuletzt genutzte Plan steht oben als große Karte mit „Training starten“ und „Bearbeiten“. Darunter stehen alle weiteren Pläne als kompakte Zeilen: Name, Anzahl Übungen, trainierte Muskelgruppen, „zuletzt am …“ und ein Start-Knopf.
- Knöpfe **„Neuer Trainingsplan“** und **„Leeres Training“**.
- Ohne Pläne: leerer Zustand mit „Ersten Trainingsplan erstellen“.

### A4 Plan-Editor (Sheet)
- Feld „Name“ (Pflicht, max. 40 Zeichen).
- Liste der gewählten Übungen in Trainings-Reihenfolge. Pro Zeile: Name, Muskelgruppen, Stepper **Arbeitssätze** (1–10) und **Aufwärmsätze** (0–5), Hoch/Runter, Entfernen.
- **„Übungen hinzufügen“** öffnet eine **Mehrfachauswahl aus dem vorhandenen Pool** (Mein Gym, Weitere Übungen und eigene Übungen, ohne Archivierte). Dazu gehören Suche, Filter-Chips nach Muskelgruppe und ein Häkchen pro Übung. Bereits enthaltene Übungen sind markiert. Der Knopf „N Übungen übernehmen“ hängt sie hinten an, mit Standard 3 Arbeitssätzen und 0 Aufwärmsätzen (bei Mehrgelenk-Geräten wie Multipresse, Brustpresse, Rudern und Latzug: 1).
- Kopfzeile mit Zusammenfassung: Anzahl Übungen, Arbeitssätze gesamt, abgedeckte Muskelgruppen.
- Speichern geht nur mit Name und mindestens einer Übung, sonst erscheint ein klarer Hinweis. Dazu „Plan löschen“ (mit Rückgängig) und „Duplizieren“.
- Nach dem Training in der Zusammenfassung: **„Als Trainingsplan speichern“**, wenn das Training nicht aus einem Plan kam.

### A5 Akzeptanz
- Einen Plan „Push“ mit 3 Übungen aus dem Pool anlegen, speichern, starten → das Training enthält genau diese Übungen mit den gewählten Satz-/Aufwärmzahlen.
- Plan bearbeiten (Reihenfolge, Sätze), löschen, Rückgängig.
- Pläne sind im Backup enthalten (schon über `templates`).

## Teil B – Muskelkarte neu

### B1 Ziel
Der Körper **besteht vollständig aus Muskel-Segmenten**. Es gibt keine separate Silhouette darunter. Trainierte Muskelgruppen leuchten in ihrer Rangfarbe, untrainierte bleiben dezent getönt. Nichts ragt über den Körper hinaus, nichts von einer „Vorlage“ scheint durch.

### B2 Anatomie (eigene Zeichnung, links/rechts gespiegelt)
- **Vorne:** Kopf, Hals, Hände, Knie und Füße als neutrale Flächen. Schulter (vorderer Deltamuskel → Schultern), Brust → Brust, Bauch/Seiten → Core, Bizeps → Bizeps, Unterarm → Unterarme, Oberschenkel vorne → Beine, Schienbein/Wade → Beine.
- **Hinten:** Nacken/Trapez → Rücken, Latissimus → Rücken, unterer Rücken → Rücken, hinterer Delta → Schultern, Trizeps → Trizeps, Unterarm → Unterarme, Gesäß → Beine, Beinbeuger → Beine, Wade → Beine.
- Die Segmente teilen sich ihre Kanten exakt (gleiche Koordinaten). Zwischen den Segmenten verläuft eine 1-px-Fuge in Hintergrundfarbe, das ergibt eine „gekachelte“, edle Optik.
- Jede Seite wird nur einmal definiert und für die andere gespiegelt, so bleibt sie exakt symmetrisch.

### B3 Darstellung
- Untrainiert: Elfenbein mit 10 % Deckkraft. Neutrale Teile: 6 %.
- Trainiert: Verlauf in der Rangfarbe (oben heller, unten satter), weicher Glanz (SVG-Blur-Filter, nur auf trainierten Gruppen) und ein feiner Glanzstreifen.
- Antippen einer Gruppe öffnet die Muskelgruppen-Ansicht (wie bisher). Fokus und Screenreader: jede Gruppe hat ein Label „Brust – Platin I, 1395 Elo“ bzw. „Brust – noch nicht bewertet“.
- Die Legende zeigt nur Stufen, die gerade auf der Karte vorkommen, plus „Nicht bewertet“.
- Desktop und iPhone: maximal 380 px breit, zentriert, nichts außerhalb der viewBox.

### B4 Akzeptanz
- Screenshot iPhone 13 + Desktop: Keine Fläche liegt außerhalb des Körpers, keine graue Silhouette sichtbar.
- Mit Trainingsdaten (Brust, Rücken, Bizeps, Trizeps, Unterarme, Schultern) sind genau diese Segmente farbig, Beine und Core dezent.

## Qualität
- `npm run check` grün (Typecheck, Unit-Tests, Build, E2E). Erweitere den E2E-Test: Plan anlegen → starten → Übungen stimmen.
- Kein neuer Konsolenfehler, `prefers-reduced-motion` respektiert, Design-Tokens aus „Monaco bei Nacht“ verwenden.
