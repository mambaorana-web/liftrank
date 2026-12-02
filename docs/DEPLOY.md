# LiftRank online stellen – Schritt für Schritt

LiftRank ist eine Web-App (PWA). Damit du sie auf dem iPhone und unter Windows installieren kannst, muss sie einmal unter einer **https-Adresse** liegen. Beides geht kostenlos.

## Weg A: Netlify per Drag & Drop (am einfachsten, ca. 5 Minuten)
1. Entpacke `liftrank-app.zip`. Du bekommst einen Ordner mit `index.html`, `sw.js`, `assets/`, `icons/` …
2. Öffne am PC **app.netlify.com/drop** und melde dich kostenlos an (z. B. mit Google).
3. Zieh den **entpackten Ordner** in das Feld auf der Seite.
4. Netlify zeigt dir eine Adresse wie `https://irgendwas-123.netlify.app`. Unter *Site configuration → Change site name* kannst du sie z. B. in `liftrank-deinname` umbenennen.
5. Für ein Update: neuen Ordner unter *Deploys* wieder hineinziehen. Die App zeigt dann „Update verfügbar – Neu laden“.

## Weg B: GitHub Pages (automatisch bei jeder Änderung)
1. Lege auf github.com ein Repository an, z. B. `liftrank`, und lade den **Quellcode** hoch (Inhalt von `liftrank-quellcode.zip`).
2. Im Repository: *Settings → Pages → Build and deployment → Source: GitHub Actions*.
3. Der mitgelieferte Workflow `.github/workflows/deploy.yml` baut und veröffentlicht die App bei jedem Push auf `main`.
4. Adresse: `https://<dein-name>.github.io/liftrank/`.

## Installieren
- **iPhone:** Adresse in **Safari** öffnen → Teilen → „Zum Home-Bildschirm“. Nur so speichert iOS die Daten dauerhaft.
- **Windows:** Adresse in Edge oder Chrome öffnen → Symbol „App installieren“ in der Adressleiste.

## Daten zwischen Geräten
Jedes Gerät hat seine eigene Datenbank. Übertragen: **Profil → Backup exportieren** (Datei) → auf dem anderen Gerät **Backup importieren**.

## Lokal starten (für Entwickler)
```bash
npm install
npm run dev        # baut, beobachtet Änderungen, http://localhost:5173
npm run check      # Typecheck + Unit-Tests + Build + E2E
```
