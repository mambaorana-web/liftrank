# LiftRank in den App Store (und Google Play) bringen

LiftRank ist schon so programmiert, dass **derselbe Code** als Web-App (PWA) und als echte App läuft. Die Brücke ist
[Capacitor 8](https://capacitorjs.com): Es packt den fertigen Build (`dist/`) in eine native iOS- bzw. Android-App und
gibt ihm Zugriff auf native Funktionen.

## Was schon fertig ist

| Baustein | Datei | Zweck |
|---|---|---|
| Capacitor-Konfiguration | `capacitor.config.json` | App-ID `de.liftrank.app`, Name, Farben |
| Native Brücke | `src/native/bridge.ts` | Taptic-Engine-Haptik, Benachrichtigung bei Pausenende, **Schritte aus Apple Health / Health Connect**; im Browser automatisch Web-Fallback |
| Capacitor-Kern | `scripts/build.mjs` (Modul `liftrank:capacitor`) | bindet `@capacitor/core` automatisch ein, sobald installiert – nötig, damit native Plugins erreichbar sind |
| Barcode-Scanner | `src/nutrition/barcode.ts`, `scanner.ts` | eigener Leser, läuft auch in der iOS-App (WKWebView) |
| Berechtigungen | `scripts/native-setup.mjs` | trägt Kamera-/Foto-Begründungen (iOS) und Kamera-/Benachrichtigungsrechte (Android) ein |
| App-Icon & Splash | `assets/` (aus `npm run icons`) | 1024er-Icon **ohne Transparenz** (Apple-Pflicht), Splash 2732 px |
| Service Worker | `src/main.tsx` | wird in der App bewusst nicht registriert (Capacitor liefert lokal aus) |
| Store-Screenshots | `e2e/store-screenshots.mjs` | erzeugt 1320 × 2868 px (6,9″-iPhone) |
| Datenschutzerklärung | `docs/DATENSCHUTZ.md` | Vorlage für die Pflicht-URL im App Store |

## Voraussetzungen (ehrlich)

1. **Ein Mac mit Xcode** (kostenlos im Mac App Store). Ohne Mac geht iOS nur über Cloud-Build-Dienste (z. B. Ionic Appflow, Codemagic).
2. **Apple Developer Program: 99 USD pro Jahr.** Du musst dafür **volljährig** sein (in Deutschland 18). Mit 17 kann
   **ein Elternteil das Konto anlegen** und es mit dir teilen. Die App erscheint dann unter dem Namen des Elternteils;
   später kann sie auf dein eigenes Konto übertragen werden.
3. **Zum Ausprobieren auf dem eigenen iPhone** reicht oft schon eine normale Apple-ID in Xcode („Personal Team“) –
   kostenlos, aber die App läuft dann nur 7 Tage und muss neu installiert werden.
4. Internet für `npm install` (in dieser Entwicklungsumgebung war das gesperrt, deshalb ist der native Ordner `ios/` noch nicht erzeugt).

## Schritt für Schritt (iPhone)

```bash
npm install                 # lädt Capacitor & Plugins (stehen schon in package.json)
npm run icons               # App-Icons und Store-Quellen in assets/
npm run native:add:ios      # Build → ios/-Projekt → Berechtigungen → Icons/Splash
npm run native:ios          # öffnet Xcode
```

In Xcode:
1. Links **App** → Reiter **Signing & Capabilities** → **Team** wählen (das Developer-Konto).
2. Falls `de.liftrank.app` schon vergeben ist: Bundle Identifier ändern (und in `capacitor.config.json` angleichen).
3. iPhone per Kabel anschließen, oben als Ziel wählen, ▶︎ drücken. Auf dem iPhone ggf. *Einstellungen › Allgemein › VPN & Geräteverwaltung* → Entwickler vertrauen.
4. **Signing & Capabilities → + Capability → HealthKit** hinzufügen (das Setup-Skript legt `App.entitlements` schon an).
5. Testen: Kamera-Scan, Pausentimer bei gesperrtem Bildschirm (Benachrichtigung), Vibration beim Abhaken, Schritte-Karte → „Mit Apple Health verbinden“.
6. **Product › Archive** → **Distribute App** → **App Store Connect** → hochladen.
7. In [App Store Connect](https://appstoreconnect.apple.com) zuerst per **TestFlight** testen, dann zur Prüfung einreichen.

Nach jeder Code-Änderung: `npm run native:sync` (baut neu und kopiert in die App).

## Angaben in App Store Connect

- **Name:** LiftRank – Gym Tracker · **Untertitel:** Elo-Ranking, Ernährung, Coach
- **Kategorie:** Gesundheit & Fitness (zweite: Sport)
- **Beschreibung (Vorschlag):**
  > Tracke dein Training mit Aufwärm- und Arbeitssätzen, sieh deinen Fortschritt und vergleiche dich mit einem Elo-Ranking von 0 bis 2000 – mit Gleichaltrigen oder allen Männern. LiftRank schlägt dir pro Übung das nächste Gewicht vor, rechnet die Scheiben aus und zeigt, welche Muskeln diese Woche genug Sätze bekommen haben.
  > Ernährung: Kalorien- und Makroziel aus Alter, Größe, Gewicht und Körperfettanteil, über 900 Lebensmittel offline, Barcode-Scanner, automatischer Wochenplan mit Rezepten und Einkaufsliste. Das Ziel passt sich deinem echten Verbrauch an.
  > Alles bleibt auf deinem Gerät. Kein Konto, keine Werbung, funktioniert offline.
- **Datenschutz-Angaben („App Privacy“):** LiftRank speichert alles lokal und hat keinen eigenen Server, kein Tracking, keine Werbung. Schritte aus Apple Health werden nur auf dem Gerät gelesen und nie übertragen (Apple verlangt dafür die Begründungstexte, die das Setup-Skript einträgt; HealthKit-Daten dürfen nicht für Werbung genutzt werden). Einzige Verbindung: Produktsuche und Barcode-Abfrage bei Open Food Facts (nur der Suchbegriff bzw. die Barcode-Nummer, keine Personendaten). Prüfe beim Ausfüllen Apples Definitionen; nach ihnen gilt das in der Regel als „Keine Daten erfasst“.
- **Datenschutzerklärung-URL:** Pflicht. `docs/DATENSCHUTZ.md` z. B. per GitHub Pages veröffentlichen und den Namen des verantwortlichen Elternteils eintragen.
- **Altersfreigabe:** Fragebogen ehrlich ausfüllen (keine Gewalt, kein Glücksspiel, keine Käufe; Gesundheits-/Fitnessthemen ja).
- **Screenshots:** `npm run build && npx tsx e2e/store-screenshots.mjs` → `store/` (1320 × 2868 px).

## Richtlinie 4.2 („mehr als eine Webseite“) – die größte Hürde

Apple lehnt Apps ab, die sich wie eine verpackte Webseite anfühlen. LiftRank bringt schon mit:
- **Schritte automatisch aus Apple Health** (HealthKit),
- funktioniert **komplett offline** (Daten lokal, Lebensmittel-Datenbank eingebaut) – Prüfer testen oft den Flugmodus,
- **Taptic-Engine-Haptik** (Safari kann gar nicht vibrieren),
- **Benachrichtigung bei Pausenende**, auch bei gesperrtem Bildschirm,
- **Kamera-Barcode-Scanner**,
- echte App-Navigation, kein Browser-UI, kein Login.

Empfehlung, um das Risiko weiter zu senken (nächste Ausbaustufe, native Swift-Teile):
1. **Homescreen-Widget** (WidgetKit) mit Wochenringen, Schritten und nächstem Rang-Ziel.
2. **Apple Health**: Schritte werden schon gelesen (2.2) – zusätzlich Körpergewicht und Trainings in Health schreiben.
3. Optional **Live Activity** für den Pausentimer auf dem Sperrbildschirm.

Wird die App trotzdem nach 4.2 abgelehnt: In der Antwort an Apple die nativen Funktionen konkret aufzählen und ein kurzes Video anhängen.

## Android / Google Play

```bash
npm run native:add:android && npm run native:android   # öffnet Android Studio
```
Google Play kostet einmalig 25 USD, auch hier ist ein volljähriges Konto nötig. Die Kamera funktioniert in der
Android-App sogar mit dem eingebauten Barcode-Detector.

## Windows

Für Windows bleibt die PWA der einfachste Weg (Edge/Chrome → „App installieren“). Für den Microsoft Store kann
[PWABuilder](https://www.pwabuilder.com) die PWA ohne Codeänderung verpacken.
