# LiftRank als echte iPhone-App (nur für dich) – mit GitHub und AltStore

Ergebnis: LiftRank als richtige App mit **Widgets**, **wechselndem Home-Symbol** (passend zum Logo aus dem Shop) und **Apple-Health-Schritten**. Kein App Store, kein Mac, kein Geld nötig. Du brauchst: einen Windows-PC, ein iPhone, ein USB-Kabel und deine Apple-ID.

> **Ehrlich vorab:** Die Swift-Teile (Widgets, Symbol-Wechsel) konnte ich hier nicht auf einem echten iPhone testen. Wenn beim ersten Bauen oder Installieren etwas hakt, schick mir die Fehlermeldung (Screenshot) – dann bessere ich nach.

## Schritt 0 – Backup (wichtig!)
Die App aus AltStore ist eine **neue** App mit eigener Datenbank. Deine Daten aus der Web-App ziehen nicht automatisch um.
1. Öffne die Web-App (Home-Symbol) → **Profil → Backup exportieren**.
2. Speichere die Datei in **Dateien / iCloud Drive**. Die alte Web-App bleibt, bis alles klappt, einfach auf dem iPhone.

## Schritt 1 – Quellcode auf GitHub
1. Konto auf **github.com** anlegen (kostenlos), falls noch keins da ist.
2. **New repository** → Name `liftrank` → *Private* reicht → Create.
3. Auf der Seite **uploading an existing file** wählen und den **Inhalt** von `liftrank-quellcode.zip` (entpackt) hineinziehen. Wichtig: auch der versteckte Ordner `.github` muss mit, sonst fehlt der Bau-Auftrag. Falls er beim Ziehen fehlt, lade `.github/workflows/ios.yml` über *Add file → Create new file* mit dem Namen `.github/workflows/ios.yml` und dem Inhalt der Datei nach.
4. **Commit changes**.

## Schritt 2 – App in der Cloud bauen
1. Im Repository oben auf **Actions** → links **iPhone-App bauen (.ipa für AltStore)** → **Run workflow** → grüner Knopf.
2. Warten (ca. 10–20 Minuten). Grüner Haken = fertig.
3. Auf den fertigen Lauf klicken → unten bei **Artifacts** → **LiftRank-ipa** herunterladen und entpacken. Darin liegt **LiftRank.ipa**.
4. Datei aufs iPhone bringen (iCloud Drive, AirDrop oder die GitHub-Seite im iPhone-Safari öffnen und das Artifact laden).

## Schritt 3 – AltStore auf dem PC und iPhone einrichten
1. Auf **altstore.io** AltServer für Windows laden. Außerdem **iTunes** und **iCloud** direkt von apple.com (nicht aus dem Microsoft Store!) installieren – AltServer braucht diese Version.
2. iPhone per Kabel anschließen, „Diesem Computer vertrauen“ bestätigen. In iTunes das iPhone anklicken und **„Mit diesem iPhone über WLAN synchronisieren“** anhaken.
3. AltServer starten (Symbol unten rechts in der Taskleiste) → **Install AltStore** → dein iPhone wählen → Apple-ID und Passwort eingeben (geht nur an Apple).
4. Auf dem iPhone: **Einstellungen → Datenschutz & Sicherheit → Entwicklermodus** einschalten (Neustart). **Einstellungen → Allgemein → VPN & Geräteverwaltung** → deine Apple-ID → **Vertrauen**.

## Schritt 4 – LiftRank installieren
1. AltStore öffnen → **My Apps** → **＋** oben links → **LiftRank.ipa** auswählen.
2. Warten, bis LiftRank auf dem Home-Bildschirm erscheint.
3. **Fehlermeldung wegen HealthKit?** Dann ist Apple Health mit einer kostenlosen Apple-ID nicht möglich. Schritt 2 wiederholen, aber bei *Run workflow* den Haken **Apple Health** ausschalten. Schritte zählt die App dann über den Bewegungssensor.
4. Alte Web-App kannst du erst danach löschen.

## Schritt 5 – Daten zurückholen und loslegen
1. LiftRank (die neue) öffnen → **Profil → Backup importieren** → die Datei aus Schritt 0.
2. **Widgets:** Home-Bildschirm lange drücken → **＋** → *LiftRank* → *Rang* oder *Schritte* wählen. Die Daten erscheinen, sobald du die App einmal geöffnet hast.
3. **Symbol wechseln:** Shop → Logos → anderes Logo aktivieren. iOS zeigt einmal „Du hast das Symbol für LiftRank geändert“ – das ist normal.

## Alle 7 Tage: erneuern
Apple lässt Apps mit kostenloser Apple-ID nur **7 Tage** laufen. AltStore erneuert sie von selbst, wenn der **PC an ist und im selben WLAN** wie das iPhone und AltServer läuft. Sonst: AltStore öffnen → **My Apps → Refresh All**. Deine Daten bleiben dabei erhalten. Abgelaufen = App startet nicht, nach dem Erneuern geht sie wieder.

## Grenzen der kostenlosen Apple-ID
- Maximal **3 Apps** gleichzeitig; LiftRank zählt mit dem Widget als 2 „App-IDs“ (Limit: 10 neue pro Woche).
- Wenn die Widgets nach der Installation „Öffne LiftRank“ oder nur Nullen zeigen: App einmal öffnen und 5 Sekunden warten. Bleibt es leer, schick mir den Hinweis – dann liegt es an der App-Group-Kennung von AltStore.

## Mit Apple-Developer-Account (99 USD/Jahr, Elternteil)
Dann entfällt das wöchentliche Erneuern (TestFlight: 90 Tage) und HealthKit/Widgets laufen ohne Einschränkung. Weg dahin: `docs/APPSTORE.md`.
