# Auftrag / Leitfaden: „Entwickler … kann nicht vertraut werden“ (Installation über AltServer)

> Für den Agenten und den Nutzer. Ziel: LiftRank startet wieder, **ohne Datenverlust**. Lies das ganz, bevor du etwas vorschlägst. Kein Code-Problem – die App-Datei (.ipa) ist korrekt gebaut; die Prüfung macht iOS selbst über Apples Server.

## 1. Lage (2026-12-06, 12:47)

- iPhone 15, LiftRank 2.8.0 per AltServer **„Sideload .ipa…“** (Shift + Klick am PC) installiert, signiert mit der kostenlosen Apple-ID (Team BTT2Y5S8CP).
- Beim Start: „Nicht vertrauenswürdiger Entwickler“. Unter Einstellungen → Allgemein → VPN und Geräteverwaltung → „noah.baechtle@icloud.com“ → **Vertrauen** erscheint: „… konnte nicht vertraut werden.“
- Vorher lief LiftRank, installiert über **AltStore** (auf dem iPhone).

## 2. Was „Vertrauen“ technisch macht

- Beim Antippen von „Vertrauen“ fragt iOS **online bei Apple** nach, ob das Entwickler-Zertifikat gültig ist (Dienst `ppq.apple.com`). Ohne erfolgreiche Antwort: „konnte nicht vertraut werden“ bzw. „Internetverbindung erforderlich“.
- Apple-Entwicklerforen 2026 berichten mehrfach von genau diesem Fehler, auch bei Xcode-Apps, teils durch Störungen bei Apple, teils durch Netzwerkfilter.

## 3. Mögliche Ursachen (wahrscheinlichste zuerst)

1. **Netzwerk blockiert die Prüfung:**
   - Werbeblocker- oder DNS-Profile (AdGuard, NextDNS, 1Blocker DNS, Schul- oder Firmen-WLAN), VPN.
   - iCloud Privat-Relay, „IP-Adresse verbergen“.
   - Bildschirmzeit-Inhaltsbeschränkungen.
2. **Kurzzeitige Störung bei Apple** (`ppq.apple.com`): geht nach einiger Zeit von selbst.
3. **Zertifikat wurde widerrufen:**
   - Eine kostenlose Apple-ID darf nur wenige Entwickler-Zertifikate gleichzeitig haben.
   - AltServer-„Sideload“ und AltStore können sich dabei gegenseitig das Zertifikat ersetzen. Eine mit einem widerrufenen Zertifikat signierte App lässt sich nicht mehr vertrauen.
   - Hinweis darauf: AltStore selbst startet auch nicht mehr oder meldet „ungültig“.
4. **Datum/Uhrzeit** am iPhone nicht automatisch.

## 4. Lösung in dieser Reihenfolge (nach jedem Schritt erneut „Vertrauen“ tippen)

1. **Datum & Uhrzeit:** Einstellungen → Allgemein → Datum & Uhrzeit → „Automatisch einstellen“ an.
2. **Netz wechseln:**
   - WLAN aus, mobile Daten an, erneut versuchen. Danach andersherum.
   - VPN aus (Einstellungen → VPN).
   - Werbeblocker-/DNS-Profile in Einstellungen → Allgemein → VPN und Geräteverwaltung vorübergehend entfernen bzw. in der jeweiligen App ausschalten.
   - iCloud Privat-Relay aus: Einstellungen → [Name] → iCloud → Privat-Relay.
   - Im WLAN bei „IP-Adresse verbergen“ beachten: Einstellungen → WLAN → ⓘ.
3. **iPhone neu starten**, dann erneut „Vertrauen“.
4. **Warten:** Klappt es immer noch nicht, nach 1–2 Stunden erneut probieren. Das hilft bei einer Apple-Störung.
5. **Über AltStore statt über „Sideload“ installieren** (umgeht ein widerrufenes Zertifikat, Daten bleiben):
   - Erst prüfen, ob **AltStore** auf dem iPhone noch startet.
     - **Ja:** PC an, AltServer läuft, iPhone per Kabel. In AltStore → My Apps → „+“ → `LiftRank.ipa` → „Keep App Extensions“. AltStore signiert neu und ersetzt die App **über** der alten.
     - **Nein:** Am PC auf das AltServer-Symbol → „Install AltStore“ → iPhone → Apple-ID. Danach in Einstellungen → VPN und Geräteverwaltung dem Entwickler vertrauen (gleiches Netzwerk wie in Schritt 2 prüfen) und dann wie oben weiter.
6. **Notlösung (Daten bleiben trotzdem):** Die nicht startende App **nicht löschen**. Die Daten liegen im App-Speicher und bleiben erhalten, solange sie nur überschrieben wird (gleiche Bundle-ID `de.liftrank.app`).

## 5. Was der Agent tun kann / nicht tun kann

- **Kann nicht:** Apples Vertrauensprüfung umgehen, Zertifikate erzeugen oder das Passwort/die Apple-ID des Nutzers benutzen.
- **Kann:** die .ipa neu bauen (unnötig, solange der Build grün ist), Anleitungen geben, prüfen, ob ein neuer Build fehlerhaft ist (CI-Log), und langfristig:
  - Die Web-Version als Notfall-Zugang veröffentlichen (GitHub Pages einschalten). Dann ist bei Installationsproblemen die App im Browser erreichbar. Die Daten liegen dort aber **getrennt** von der iPhone-App, übertragbar per Backup.
  - Mit einem kostenpflichtigen Apple-Entwicklerkonto (99 $/Jahr) entfällt das alles (TestFlight, 90 Tage statt 7). Entscheidung des Nutzers.

## 6. Abnahme
- LiftRank startet, Daten (Trainings, Coins, Fotos) sind vorhanden.
- Danach weiter wie gewohnt: wöchentlich in AltStore „Refresh All“.
