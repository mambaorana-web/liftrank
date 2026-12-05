# Auftrag: Native iPhone-Funktionen reparieren – App-Symbol, Home-Bildschirm-Widgets und alles, was über „LiftRankNative“ läuft

> Für den Agenten: Lies `CLAUDE.md` und diesen Auftrag ganz. Ziel ist eine **belegte Ursache** und eine **nachweislich funktionierende Lösung**, nicht ein weiterer Versuch auf Verdacht. Jede Vermutung wird mit Quelle (Capacitor-Quellcode, Apple-Doku, AltStore-Doku) oder mit einem eigenen Messergebnis (CI-Log, Simulator-Log) belegt oder verworfen. Ergebnisse in `docs/DECISIONS.md` und `docs/CHANGELOG.md`.

## 1. Ausgangslage (Fakten, 2026-12-05)

- App: Capacitor 8 (`@capacitor/ios ^8`), gebaut auf GitHub Actions (`.github/workflows/ios.yml`, macOS-Runner), unsigniert, installiert über AltStore/AltServer mit **kostenloser Apple-ID** (7-Tage-Signatur).
- Eigenes, lokales Plugin `LiftRankNativePlugin` (`native/ios/App/LiftRankNativePlugin.swift`, `jsName = "LiftRankNative"`, `CAPBridgedPlugin`) mit `setWidgetData`, `setAppIcon`, `getAppIcon`, `getSignature`, `shareFile`, `authenticate`, `saveToPhotos`, `openExternal`.
- Anmeldung: `native/ios/App/MainViewController.swift` (`CAPBridgeViewController`, `capacitorDidLoad` → `bridge?.registerPluginInstance(LiftRankNativePlugin())`), `scripts/native-setup.mjs` stellt `Main.storyboard` auf `customClass="MainViewController" customModule="App"` um (CI-Log: „✓ Main.storyboard nutzt MainViewController“), `scripts/ios-patch.rb` fügt die Swift-Dateien dem Ziel „App“ hinzu.
- JS-Seite: `src/native/bridge.ts` holt Plugins über `registerPlugin` aus `@capacitor/core` (gebündelt via `globalThis.__lrCapacitor`).
- **Fehler auf dem echten iPhone 15 (Version 2.7.2):** Beim Aktivieren eines Logos erscheint „Home-Symbol konnte nicht gewechselt werden: "LiftRankNative" plugin is not implemented on ios“.
- Folge: **Alle** LiftRankNative-Funktionen sind wahrscheinlich tot, sie scheitern bisher still: Widget-Daten (Widgets zeigen „Noch kein Rang“), App-Symbol, Ablauf-Erinnerung, Teilen-Menü für Backup/Bilder, Face ID, Mediathek-Export, YouTube-Music-Öffnen.
- Offizielle Plugins (Haptics, LocalNotifications, Health) laufen über npm-Pakete und sind davon vermutlich nicht betroffen.

## 2. Ziel

1. `LiftRankNative` ist in der App erreichbar, alle Methoden antworten.
2. Logo im Shop aktivieren → iOS-Hinweis „Du hast das Symbol … geändert“ → neues Home-Symbol (wie bei Duolingo: `setAlternateIconName`).
3. Home-Bildschirm-Widgets (Rang, Schritte, Rang-Uhr, Wochenringe, Nächstes Ziel) zeigen echte Daten; gekaufte Shop-Widgets sind freigeschaltet.
4. Ein Fehler dieser Art kann nie wieder still durchrutschen: automatischer Test im CI, der im iOS-Simulator prüft, dass das Plugin registriert ist.

## 3. Vorgehen mit mehreren Agenten

### Agent R – Recherche (nur lesen, nichts ändern)
- Capacitor-8-Quellcode (`ionic-team/capacitor`, Ordner `ios/Capacitor/Capacitor`): Wie entstehen `Capacitor.PluginHeaders` (JSExport), wann werden sie in die WebView eingespritzt, was macht `registerPluginInstance`, wann wird `capacitorDidLoad` aufgerufen? Wirft `registerPlugin` (core/src/runtime.ts) „not implemented“, wenn der Header zum Zeitpunkt des Aufrufs fehlt?
- Offizielle Capacitor-Doku „Custom Native iOS Code“ / „Creating plugins in your app“ für v6–v8: genau vorgeschriebene Schritte (Subklasse, Storyboard, `CAPBridgedPlugin`, `@objc`, Packaging).
- Bekannte Issues/Diskussionen zu „plugin is not implemented on ios“ bei lokalen Plugins.
- Gegencheck: `setAlternateIconName` und WidgetKit + App Group bei Sideloading mit AltStore (kostenlose Apple-ID, `ALTAppGroups`) – gibt es dort zusätzliche Hürden?
- Ergebnis: Liste der möglichen Ursachen, je mit Quelle und Prüfmethode.

### Agent D – Messung (Koordinator selbst, braucht CI)
- Neuer Workflow `.github/workflows/ios-diagnose.yml` (manuell startbar): gleicher Aufbau wie `ios.yml`, aber Debug-Build für den **iOS-Simulator**, App installieren, starten, 40 s Konsole mitschneiden (`xcrun simctl launch --console-pty`), dazu Bundle prüfen: kompiliertes Storyboard (Klassenname), Info.plist (`CFBundleIcons`, `ALTAppGroups`), Symbole im Binary (`nm`/`strings` → `LiftRankNativePlugin`, `MainViewController`), Widget-Erweiterung vorhanden.
- In `bridge.ts` eine einmalige Start-Diagnose: `console.info('[LiftRank] native', …)` mit `Capacitor.PluginHeaders`-Namen und dem Ergebnis eines harmlosen Aufrufs (`getAppIcon`). Capacitor leitet `console` im Debug-Build in die Xcode-Konsole weiter → steht im CI-Log.
- Ergebnis: eindeutige Ursache mit Log-Zeile.

### Agent F – Fix (nach R und D)
- Nur die belegte Ursache beheben. Kein Umbau ohne Beleg.
- Falls die Registrierung zu spät kommt oder die Storyboard-Klasse nicht greift: robusten, dokumentierten Weg wählen (z. B. Registrierung früher, korrekte Modul-Angabe, oder das Plugin als lokales Capacitor-Paket via `packageClassList` / `capacitor.config` einbinden) und begründen.
- JS: Fallback in `plugin()` über die rohe Brücke beibehalten, aber Fehler **nicht mehr verschlucken**: eine einmalige, verständliche Meldung, wenn das native Plugin fehlt.

### Agent P – Prüfung (unabhängig, hat die Arbeit nicht gemacht)
- Simulator-Lauf im CI muss zeigen: Plugin in `PluginHeaders`, `getAppIcon` antwortet, `setWidgetData` schreibt (Rückgabe ok), `setAppIcon('krone')` meldet `changed: true` (der Simulator unterstützt alternative Symbole).
- Diesen Simulator-Test dauerhaft in den iOS-Build aufnehmen (Build schlägt fehl, wenn das Plugin fehlt).
- `npm run check` grün.

## 4. Abnahme
- CI-Log mit Beweis (Plugin registriert, Symbolwechsel ok, Widget-Daten geschrieben).
- Neue `.ipa` gebaut, Installationsanleitung für den Nutzer.
- Ehrlicher Hinweis, was nur auf dem echten iPhone bestätigt werden kann (Home-Symbol-Hinweis, Widgets auf dem Home-Bildschirm).
