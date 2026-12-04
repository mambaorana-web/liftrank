# Wettbewerbsanalyse LiftRank – Training & Ernährung

Stand der Recherche: **03.12.2026**. Zielnutzer: 17-jähriger Gym-Gänger, deutschsprachig, iPhone + Windows-PC.
Bezug: `docs/prompts/2026-12-03-liftrank-2.0.md` (Masterplan 2.0). Was dort schon geplant ist, ist unten mit **(2.0)** markiert.

## Methodik und Quellenhinweise

- Primärquellen sind die **App-Store-Seiten** (Funktionen, Preise, Bewertungen, sichtbare Rezensionen) sowie Hersteller-Seiten. Dazu kommen unabhängige Tests (Garage Gym Reviews, Tom's Guide, GIGA, Netzwelt, Digital Trends).
- **Vorsicht bei Interessenkonflikten:** Mehrere gut recherchierte Reviews stammen von Konkurrenten, nämlich SensAI (Liftoff, Fitbod), Hevy (Vergleich mit Alpha Progression) und Feastgood (MyFitnessPal). Sie sind unten als solche gekennzeichnet.
- **Preise** stammen aus dem US-App-Store in USD, sofern nicht anders angegeben. Für Alpha Progression, Yazio und FDDB stammen sie aus dem deutschen Store in EUR. App-Stores listen oft mehrere Preispunkte ohne Zuordnung, deshalb sind die Preise als „ca.“ zu lesen. Preise können je nach Land, A/B-Test und Angebot abweichen.
- Reddit-Threads waren nicht direkt abrufbar. Typische Kritik stammt deshalb aus App-Store-Rezensionen, Trustpilot und Tests, die Nutzerstimmen zusammenfassen.
- Bewertungen vom Stand Dez. 2026 sind Momentaufnahmen.

---

## Teil A – Trainings-Apps

### Liftoff – Ranked Gym Workouts (größter direkter Konkurrent)
- **Kernfunktionen:** Jeder geloggte Satz wird in eine Rangstufe eingeordnet. Dazu kommen Freunde, Community-Challenges, globale Ranglisten, Streaks, Quests, Achievements und „Eggs“ als Ingame-Währung für Kosmetik, Ausrüstung und Pläne. Weiter gibt es Fortschrittscharts, „Body Graphs“, Apple Watch und seit Kurzem auch Ernährungs-Logging mit Barcode ([App Store](https://apps.apple.com/us/app/liftoff-ranked-gym-workouts/id6448081563)).
- **Ranking-Logik:** Das e1RM wird nach Epley berechnet (Wiederholungen auf 30 gedeckelt). Daraus entsteht ein Score von 1–1.000, bereinigt nach Körpergewicht und Geschlecht, mit 9 Rängen von „Wood“ bis „Olympian“ ([SensAI-Review, Konkurrent](https://www.sensai.fit/blog/liftoff-review)).
- **Stärken:** Das Ranking- und Belohnungssystem ist sehr motivierend für junge Nutzer. Die Bewertung liegt bei 4,8 aus etwa 105.000 Bewertungen (US).
- **Kritik:**
  - Das Ranking wird als unfair empfunden: Es gewichtet das Gewicht stark und die Wiederholungen kaum, Maschinen ranken leicht hoch, leichte Kurzhantelübungen bleiben gedeckelt. Ein Nutzer schreibt: *„the rank system is based heavily on the weight rather than the reps“* ([App Store](https://apps.apple.com/us/app/liftoff-ranked-gym-workouts/id6448081563)).
  - Die Lebensmitteldatenbank und der Barcode-Scan gelten als ungenau, Makros und Portionen lassen sich nicht bearbeiten.
  - Menüs verschieben sich häufig.
  - Laut SensAI gibt es ein langes Onboarding mit Trial-Push, unklar beschriftete Abos, keinen Offline-Modus und keinen dokumentierten Export.
- **Preis/Paywall:** Kern-Tracking und Ranking sind kostenlos. „Pro“ bietet KI-Food-Scan („Calorie Lens“), tiefere Rang-Analysen und lange Chart-Zeiträume. Es gibt 10 unbeschriftete Pro-Preispunkte zwischen 3,99 und 79,99 $ ([App Store](https://apps.apple.com/us/app/liftoff-ranked-gym-workouts/id6448081563)), am häufigsten 12,99 $/Monat und 79,99 $/Jahr ([SensAI](https://www.sensai.fit/blog/liftoff-review)).

### Hevy
- **Kernfunktionen:** Logger für iOS, Android, Web, Apple Watch und Wear OS mit über 400 Übungen. Dazu kommen Aufwärm- und Scheibenrechner, RPE, Supersätze, automatischer Pausentimer, Live-PR-Hinweise, Sync mit Apple Health und Strava, ein Social Feed, Ranglisten und ein „Strength Level“-Vergleich über 13 Lifts. „Hevy Trainer“ (Pro) erstellt Programme ([AI Tools Bakery](https://aitoolsbakery.com/blog/hevy-review/)).
- **Stärken:** Sehr günstig, große Plattformbreite und laut Hersteller fast vollständig offline nutzbar ([Hevy-Vergleichsseite, Hersteller](https://www.hevyapp.com/?p=18340)).
- **Kritik:**
  - Die Gratis-Version ist enger, als die Store-Beschreibung vermuten lässt: 4 Routinen, 7 eigene Übungen und 3 Monate Statistik.
  - Der Social Feed lässt sich nicht abschalten.
  - Es gibt keine Garmin-Anbindung.
  - Pro Workout sind höchstens 150 Sätze möglich ([AI Tools Bakery](https://aitoolsbakery.com/blog/hevy-review/)).
- **Preis:** 2,99–3,99 $/Monat, 23,99 $/Jahr oder 74,99 $ lebenslang.

### Strong
- **Kernfunktionen:** Schlichter Logger mit Satz-Tags (Aufwärmen, Versagen, Drop), Supersätzen, Aufwärm- und Scheibenrechner, e1RM- und Volumen-Charts, Körpermaßen, Fortschrittsfotos, CSV-Export, Apple Watch und animierten Übungsanleitungen ([App Store](https://apps.apple.com/app/strong/id464254577)).
- **Stärken:** Sehr ausgereift, Bewertung 4,9 aus etwa 109.000 Bewertungen.
- **Kritik:**
  - Die Übungsdatenbank ist starr: Übungen lassen sich nicht umbenennen oder löschen, und Gewicht lässt sich nicht mit Zeit kombinieren.
  - Der Scheibenrechner kennt nur Standardstangen, keine 25-lb-Multipresse.
  - Das Abo wird kritisiert: *„There is a subscription fee which is the most annoying part of the app“* ([App Store](https://apps.apple.com/app/strong/id464254577)).
- **Preis:** Gratis mit höchstens 3 eigenen Routinen. PRO kostet etwa 4,99 $/Monat, 23,99–29,99 $/Jahr oder 79,99–99,99 $ lebenslang.

### Fitbod
- **Kernfunktionen:** Erzeugt Workouts aus der Trainingshistorie, schlägt Gewichte passend zu den vorhandenen Scheiben vor und bietet Übungsersatz passend zum Equipment. Dazu kommen über 1.600 Übungen mit Video, Supersätze, Drop-Sets und Aufwärmrampen. Es gibt keinen Social Feed und kaum Gamification ([SensAI-Review, Konkurrent](https://www.sensai.fit/blog/fitbod-review-2026)).
- **Stärken:** Wenig Denkarbeit für den Nutzer: „Was mache ich heute?“ ist gelöst.
- **Kritik:**
  - Die App erklärt ihre Vorschläge nicht.
  - Die Personalisierung braucht einige Wochen.
  - Bei Plateaus reagiert sie mechanisch, meist mit kleiner Gewichtsreduktion oder Übungstausch.
  - Sie ist teuer ([SensAI](https://www.sensai.fit/blog/fitbod-review-2026)). TechRadar lobt sie als „Personal Trainer in der Tasche“ ([TechRadar](https://www.techradar.com/health-fitness/fitbod-app-review)).
- **Preis:** Kein dauerhaftes Gratis-Angebot. Nach dem 7-Tage-Trial erzeugt die App keine Workouts mehr. Das Abo kostet 15,99 $/Monat oder 95,99 $/Jahr.

### JEFIT
- **Kernfunktionen:** Über 1.400 Übungen mit Video, Pläne von Coaches, Supersätze, Satz-Tags, Körpermaße, Fortschrittsfotos, Volumen- und Wochensätze pro Muskel, Muskelkarte, „Muscle Recovery Chart“, Apple Watch sowie ein „Adaptive Plan“ mit KI-Progression (Elite) ([App Store](https://apps.apple.com/us/app/id449810000)).
- **Stärken:** Großes Gratis-Angebot und sehr viele Analysen.
- **Kritik:**
  - Die Gratis-Version zeigt viel Werbung ([Garage Gym Reviews](https://www.garagegymreviews.com/equipment/jefit)).
  - Rezensenten berichten von vielen Bugs, mehr Pop-ups nach Updates und schlechter unterscheidbaren Farben in der Muskelkarte. Ein Nutzer schreibt: *„There is not A DAY that goes by without having to report a bug“* ([App Store](https://apps.apple.com/us/app/id449810000)).
- **Preis:** Elite kostet 12,99 $/Monat oder 69,99 $/Jahr.

### Boostcamp
- **Kernfunktionen:** Über 14.000 Programme, davon 132 von Coaches (99 gratis), dazu ein eigener Programm-Builder ohne Limit, RPE, Pausentimer, PR-Boards, Wochenbericht und ein „Strength Score“ von 0–100. Pro bietet Muskel-Volumen-Tracker, Auto-Progression, Analysen und personalisierte Programme ([Boostcamp](https://www.boostcamp.app/is-boostcamp-free)).
- **Stärken:** Bewährte Programme, die letzte Woche ist im Workout sichtbar, Offline-Modus ([Garage Gym Reviews](https://www.garagegymreviews.com/boostcamp-review)).
- **Kritik:**
  - Es gibt nur Animationen statt Videos und ist deshalb weniger einsteigerfreundlich.
  - Die Navigation ist teils verwirrend.
  - Es gibt kaum Community-Funktionen und keine Ranglisten.
  - Viele Analysen sind kostenpflichtig.
- **Preis:** 14,99 $/Monat oder 59,99 $/Jahr. Der Scheibenrechner ist gratis auf 10 Nutzungen begrenzt.

### Alpha Progression (deutsch, wichtig)
- **Kernfunktionen:** Plangenerator für Erfahrung, Ziel, Zielmuskeln, Frequenz, Dauer und Gym. Dazu kommen Satz-für-Satz-Vorgaben (Gewicht, Wiederholungen, RIR), die sich aus dem Log anpassen, Periodisierung, Deloads (auch für ein einzelnes Workout), mehrere Gyms mit eigenem Equipment und berechnete Drop-Sets. Die Bibliothek umfasst 795 Übungsvideos ([AI Tools Bakery](https://aitoolsbakery.com/blog/alpha-progression-review/)).
- **Gratis:** Unbegrenztes Logging, alle Videos, eigene Pläne, Rekorde, Achievements, CSV-Export, **ohne Werbung und ohne Konto**.
- **Stärken:** Realistische, aber fordernde Vorgaben. Bewertung 4,9 aus 12.336 Bewertungen im deutschen Store ([App Store DE](https://apps.apple.com/de/app/gym-workout-alpha-progression/id1462277793)).
- **Kritik:**
  - Es gibt noch keine Apple-Watch-App.
  - Graphen sind nur in Pro verfügbar.
  - Der Jahrespreis gilt als hoch, und es gibt vereinzelte Berichte über Abbuchungen nach dem Trial.
  - Es fehlen Fortschrittsfotos, Rest-Pause und Feedback, ob das Wochenvolumen im sinnvollen Bereich liegt ([AI Tools Bakery](https://aitoolsbakery.com/blog/alpha-progression-review/)).
  - In deutschen Rezensionen werden ein Kalorientracker und mehr Calisthenics gewünscht ([App Store DE](https://apps.apple.com/de/app/gym-workout-alpha-progression/id1462277793)).
- **Preis (DE):** 12,99 €/Monat oder 79,99 €/Jahr (14 Tage Trial). Legacy-Tarife kosten 29,99 €/Monat oder 119,99 €/Jahr.

### Gymshark Training
- **Kernfunktionen:** Kostenlose Workouts und Pläne für Gym, Zuhause und HIIT von Athleten und Creators mit Videoanleitungen, eigenem Plan-Builder, Verlauf und persönlichen Bestleistungen sowie Apple Health ([App Store UK](https://apps.apple.com/GB/app/id1139151320?mt=8)).
- **Stärken:** Gratis, modernes und aufgeräumtes Design, Inhalte von Influencern. Tom's Guide schreibt: *„allows you to stream on-demand workouts to your phone for free“* ([Tom's Guide](https://www.tomsguide.com/wellness/fitness/gymshark-training-app-review-effective-workouts-for-free)).
- **Kritik:** Laut Tom's Guide gibt es wenig Personalisierung, kaum echtes Progress-Logging, keine Drop- oder Supersätze und keine Community. Die App-Store-Beschreibung nennt inzwischen Satz- und Wiederholungs-Tracking, der Test ist also womöglich älter. Rezensenten wünschen sich eine Körperkarte zur Übungsauswahl.
- **Preis:** Gratis. Ein optionales „Premium“ wird erwähnt, Preise sind nicht belegt.

---

## Teil B – Ernährungs-Apps

### MacroFactor (Vorbild für den adaptiven Bedarf)
- **Kernfunktionen:** Wöchentliche Check-ins passen Kalorien und Makros an. Der Verbrauch (TDEE) wird aus Zufuhr und Gewichtstrend geschätzt. Geloggt wird per KI-Foto, Beschreibung, Sprache, Barcode oder Nährwert-Etikett. Die Datenbank umfasst über 1,36 Mio. geprüfte Einträge. Training läuft über eine separate App „MacroFactor Workouts“ ([App Store](https://apps.apple.com/app/id1553503471)).
- **Algorithmus:**
  - Die Startschätzung kommt aus einer Formel und konvergiert nach etwa 14–30 Tagen.
  - Der Gewichtstrend ist ein gewichteter Durchschnitt.
  - Fehlende Tage werden überbrückt.
  - Jede Woche steht für sich: Es gibt keine „Strafkürzung“ nach einer Woche mit Überessen.
  - Kreatin und andere Wassereinlagerungen können 1–2 Wochen falsche Anpassungen auslösen.
  - Es gibt keine roten Zahlen und keine Warnungen. Der Leitsatz lautet: *„Recommendations are informative, not punitive.“* ([MacroFactor](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/))
  - Version V3 pausiert erst, wenn mehr als 3 von 7 Tagen ungeloggt sind, und schätzt die Zufuhr an ungeloggten Tagen ([MacroFactor V3](https://macrofactor.com/expenditure-v3/)).
- **Stärken:** Die genaueste Zielanpassung am Markt und keine Werbung. Bewertung 4,8 aus etwa 25.000 Bewertungen.
- **Kritik:** Lernkurve, zu Beginn überfordernd, der Algorithmus braucht Zeit, und das Abo ist teuer ([App Store](https://apps.apple.com/app/id1553503471)).
- **Preis:** **Keine Gratis-Stufe**, nur ein Trial. Das Abo kostet 11,99 $/Monat oder 71,99 $/Jahr.

### MyFitnessPal
- **Kernfunktionen:** Datenbank mit über 20,5 Mio. Lebensmitteln (inkl. Restaurants), KI-Coach, „Scan my Fridge“, Wasser, Schritte, GLP-1-Log, Meal Planner, Intervallfasten und über 40 Integrationen ([App Store](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718)).
- **Paywall:** Seit dem 1.10.2022 ist der Barcode-Scan nur in Premium verfügbar ([Digital Trends](https://digitaltrends.com/phones/myfitnesspal-barcode-scanning-not-free-premium-subscription)). Heute sind auch Meal- und Voice-Logging, eigene Makroziele und werbefreies Loggen Premium. Premium Plus enthält Ernährungspläne und Rezepte.
- **Kritik:**
  - Die nutzergenerierte Datenbank enthält viele widersprüchliche Doppel-Einträge.
  - Es gibt Vollbild-Werbung beim Loggen und ständige Bewertungs-Pop-ups.
  - Rezepte und zuletzt gesuchte Einträge gehen verloren.
  - Die Ziele passen sich nicht an den Gewichtstrend an.
  - Starre Tagesziele erzeugen Stress ([Feastgood, Konkurrent](https://feastgood.com/?p=41873)).
- **Preis:** Bei Einführung kostete Premium 20 $/Monat oder 80 $/Jahr ([Digital Trends](https://digitaltrends.com/phones/myfitnesspal-barcode-scanning-not-free-premium-subscription)). Der Store listet heute 9,99–19,99 $/Monat und 49,99–79,99 $/Jahr.

### Yazio (deutsch, wichtig)
- **Kernfunktionen:** Kalorienzähler mit Foto-Tracking und Barcode, Makros, Intervallfasten mit über 20 Plänen, über 3.000 Rezepte, Wasser und Aktivitätserfassung ([App Store DE](https://apps.apple.com/de/app/yazio-ki-kalorien-z%C3%A4hler/id946099227)).
- **Gratis vs. Pro:** Gratis sind Kalorienzähler, Mahlzeiten-Tracking und wenige Rezepte. Nur mit Pro gibt es Ernährungspläne, Fasten, Garmin/Fitbit, Mikronährstoffe, Körperwerte, Langzeit-Auswertung und Werbefreiheit. GIGA urteilt: *„Der Funktionsumfang der kostenlosen Option von Yazio ist jedoch stark eingeschränkt.“* Dazu kommen regelmäßige Abo-Abfragen ([GIGA](https://www.giga.de/artikel/yazio-kostenlos-nutzen-diese-funktionen-gibt-es/)).
- **Kritik:**
  - Die Werbung hat zugenommen (laut Rezension nach etwa jedem 3. Eintrag).
  - Barcode-Werte weichen vom Etikett ab, was der Entwickler bestätigt.
  - Nach Updates landen Funktionen in Untermenüs ([App Store DE](https://apps.apple.com/de/app/yazio-ki-kalorien-z%C3%A4hler/id946099227)).
  - Auf Trustpilot berichten Nutzer, dass nach dem Onboarding nur Bezahlpläne angeboten werden, dass der Kalorienbedarf überschätzt wird und dass sich Gamification und Animationen nicht abschalten lassen ([Trustpilot](https://au.trustpilot.com/review/yazio.com?page=4)).
- **Preis (DE):** Im Abo-Bereich werden 83,90 €/12 Monate angezeigt. Die Store-Liste nennt viele weitere Preispunkte (14,99 € bis 83,90 €) ohne klare Zuordnung. Bewertung 4,6 aus 451.547 Bewertungen.

### Cronometer
- **Kernfunktionen:** Bis zu 84 Nährstoffe einschließlich Mikronährstoffen, dazu Biometrie, Schlaf und Stimmung, Sync mit Fitness-Trackern sowie Web, iOS und Android ([Garage Gym Reviews](https://www.garagegymreviews.com/cronometer-review)).
- **Stärken:** Die beste Mikronährstoff-Abdeckung, eine starke Community und eine einfache Kündigung.
- **Kritik:**
  - Die Gratis-Version zeigt Werbung.
  - Die Menge an Daten überfordert manche Nutzer.
  - Die Genauigkeit wird nur mit 3,5/5 bewertet.
  - Für Menschen mit Essstörungs-Vorgeschichte wird die App ausdrücklich nicht empfohlen.
- **Preis:** Gold kostet 8,99 $/Monat oder 49,99 $/Jahr und enthält Barcode, Fasten und eigene Reports.

### Lose It!
- **Kernfunktionen:** Gratis gibt es Kalorien-Tracking, einen Abnehmplan und eine Community. Premium bietet Foto- und Sprach-Logging, **Barcode**, Makros und Mikronährstoffe, Fasten, Diätpläne und Syncs ([App Store](https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629?uo=4)).
- **Stärken:** Sehr einfach. Bewertung 4,8 aus etwa 785.000 Bewertungen. Ein Nutzer schreibt: *„Every time I use this app I end up eating less“*. Das zeigt, wie stark der Fokus auf dem Abnehmen liegt. Für Teenager ist das ein Warnsignal.
- **Kritik:** Die App wird mit der Zeit träge, und gescannte Portionsdaten sind teils grob falsch (etwa 90 statt 360 kcal).
- **Preis:** Zahlreiche Abo- und Lifetime-Preispunkte zwischen 9,99 und 79,99 $ ohne klare Zuordnung.

### FDDB (deutsch)
- **Kernfunktionen:** Ernährungstagebuch mit Tages- und Wochenauswertung, KI-Foodscanner, Barcode, Intervallfasten, über 1.000 Rezepte, über 600 Sportarten, Gewicht, Körperfett, Maße, Wasser, Apple Health, Garmin und Fitbit sowie eine **Nährstoffauswertung nach DGE-Referenzwerten** ([App Store DE](https://apps.apple.com/DE/app/id1105332761)). Netzwelt nennt eine Datenbank mit über 250.000 Produkten. Die Angabe ist womöglich älter ([Netzwelt](https://www.netzwelt.de/download/25265-fddb-extender.html)).
- **Stärken:** Deutsche Markenprodukte, eine lange etablierte Datenbank und günstiges Premium. Die Gratis-Version reicht laut Rezensenten weitgehend aus.
- **Kritik:**
  - Nach einem Barcode-Scan war das Bearbeiten nicht mehr möglich. Ein Rezensent schreibt: *„Man muss die App dann neu starten.“*
  - Die Suche zeigt bei exakten Produktnamen oft andere Treffer zuerst.
  - Die Portionsgrößen sind ungeschickt gelöst.
  - Die Aktivitätsenergie aus Apple Health wird nicht übernommen ([App Store DE](https://apps.apple.com/DE/app/id1105332761)).
  - Zur Werbung widersprechen sich die Quellen: Der Store sagt „werbefrei“, Netzwelt sagt, dass Pro die Werbung entfernt.
- **Preis (DE):** 3,99 €/Monat, 11,99 €/6 Monate oder 19,99 €/12 Monate. Weitere Jahresangebote kosten 39,99 €. Bewertung 4,6 aus 17.998 Bewertungen.

---

## 1. Feature-Matrix

Legende: **✓** = vorhanden (gratis) · **◑** = teilweise · **P** = nur Bezahlversion oder stark limitiert · **✗** = fehlt laut Quelle · **–** = in den geprüften Quellen nicht belegt · **(2.0)** = in LiftRank geplant

### 1a. Training

| Funktion | LiftRank | Liftoff | Hevy | Strong | Fitbod | JEFIT | Boostcamp | Alpha Prog. | Gymshark |
|---|---|---|---|---|---|---|---|---|---|
| Satz-Logging | ✓ | ✓ | ✓ | ✓ | P (nach Trial ✗) | ✓ | ✓ | ✓ | ✓ (laut Store) |
| Satz-Typen (Aufwärm/Drop/Versagen) | ✓ | – | – | ✓ | ✓ | ✓ | – | ✓ (Drop) | ✗ |
| Supersätze | ✗ | – | ✓ | ✓ | ✓ | ✓ | – | ✓ | ✗ |
| Pausentimer | ✓ | – | ✓ | ✓ | – | ✓ | ✓ | ✓ | – |
| RPE/RIR | ✓ (RIR) | – | ✓ | – | – | – | ✓ | P | – |
| Eigene Pläne | ✓ unbegrenzt | ✓ | P (4 gratis) | P (3 gratis) | – | ✓ | ✓ | ✓ | ✓ |
| Fertige Programme | ✗ | P | – | – | – | ✓/P | ✓ (99 von 132 gratis) | – | ✓ |
| Automatischer Plangenerator | ✗ | ✓ (neu) | P | – | P | P | P | P | ✗ |
| Progressions-Vorschlag | ✗ (2.0) | – | – | – | P | P | P | P | ✗ |
| Aufwärm-Rechner | ✓ | – | P | ✓ | ✓ | – | – | P | – |
| Scheibenrechner | ✗ (2.0) | – | ✓ | ✓ | ✓ (scheibengerecht) | – | P (10× gratis) | P | – |
| Übungsvideos/Anleitung | ✗ | – | – | ✓ (Animation) | ✓ | ✓ | ◑ nur Animation | ✓ (795) | ✓ |
| Rekorde/PRs | ✓ | – | ✓ | ✓ | – | – | ✓ | ✓ | ✓ |
| e1RM- und Progress-Charts | ✓ | P (lang) | P (3 Mon. gratis) | ✓ | – | ✓/P | P | P | – |
| Volumen pro Muskel | ◑ (2.0) | – | – | – | – | ✓ | P | – (fehlt laut Review) | ✗ |
| Muskelkarte | ✓ | ✓ | – | – | – | ✓ (+ Erholung) | P (Heatmap) | – | ✗ |
| Kraft-Ranking/Vergleich | ✓ Elo + Altersgruppe | ✓ 9 Ränge | ✓ Strength Level | ✗ | ✗ | – | ✓ Score/P | ✗ | ✗ |
| Gamification (Streak/Abzeichen/Shop) | ✓ Coins + Shop | ✓ Eggs, Quests | – | – | ✗ bewusst | – | – | ◑ Streak, Achievements | – |
| Freunde/Ranglisten | ✗ | ✓ | ✓ | – | ✗ | – | ✗ | ✗ | ✗ |
| Körpergewicht | ✓ | – | ✓ | ✓ | – | ✓ | – | ✓ | – |
| Körpermaße | ✗ (2.0) | – | P (nur Taille gratis) | ✓ | – | ✓ | – | ✓ (Charts P) | – |
| Fortschrittsfotos | ✗ | – | – | ✓ | – | ✓ | P | ✗ | – |
| Smartwatch | ✗ (PWA) | ✓ | ✓ | ✓ | ✓ | ✓ | – | ✗ | – |
| Apple-Health-Sync | ✗ (PWA) | – | ✓ | ✓ | – | – | – | – | ✓ |
| Export/Backup | ✓ Datei + CSV | ✗ dokumentiert | ◑ (Import aus Strong) | ✓ CSV | – | – | – | ✓ CSV | – |
| Offline | ✓ | ✗ | ✓ (fast) | – | – | – | ✓ | ◑ | – |
| Ohne Konto | ✓ | – | – | – | – | – | – | ✓ | – |
| Werbung in Gratisversion | nein | – | – | – | – | **ja, viel** | – | nein | – |
| Ernährung integriert | (2.0) | ✓ (+ KI P) | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Preis/Jahr (ca.) | 0 € | 79,99 $ | 23,99 $ | 23,99–29,99 $ | 95,99 $ | 69,99 $ | 59,99 $ | 79,99 € | 0 |

### 1b. Ernährung

| Funktion | LiftRank (2.0) | MacroFactor | MyFitnessPal | Yazio | Cronometer | Lose It! | FDDB |
|---|---|---|---|---|---|---|---|
| Gratis nutzbar | ✓ komplett | ✗ (nur Trial) | ✓ | ✓ (stark limitiert) | ✓ | ✓ | ✓ |
| Werbung (gratis) | nein | nein | ja | ja | ja | – | widersprüchlich |
| Datenbank | ca. 850 offline + Open Food Facts | 1,36 Mio. geprüft | 20,5 Mio. (nutzergeneriert) | „groß“ | – | – | über 250.000 (älter) |
| Barcode | ✓ (2.0, Kamera nur mit Fallback, s. u.) | ✓ (Abo) | P (seit 2022) | ✓ | P (Gold) | P | ✓ |
| KI-Foto-Logging | ✗ | ✓ (Abo) | P | ✓ | – | P | ✓ |
| Adaptiver Kalorienbedarf | ✓ (2.0) | ✓ Kern | ✗ | – | – | – | – |
| Wochen-Check-in, nicht wertend | ✓ (2.0) | ✓ | ✗ (starre Tagesziele) | – | – | – | Wochenauswertung |
| Automatischer Ernährungsplan | ✓ (2.0) | ✗ (nur Makro-Plan) | P (Premium+) | P | – | P | – |
| Rezepte | (2.0, Vorlagen) | – | P (Premium+) | ✓/P (über 3.000) | – | – | ✓ (über 1.000) |
| Einkaufsliste | ✓ (2.0) | – | P (Lieferdienst) | – | – | – | – |
| Mikronährstoffe | ✗ | – | ✓ | P | ✓ (84) | P | ✓ (nach DGE) |
| Intervallfasten | ✗ (bewusst) | – | ✓ | P | P | P | ✓ |
| Wearable/Health-Sync | ✗ (PWA) | ✓ | ✓ (über 40) | P | ✓ | P | ✓ |
| Krafttraining-Logger | ✓ (Kern) | separate App | Basis | ✗ | ✗ | ✗ | Sport-kcal |
| Offline/ohne Konto | ✓/✓ | – | – | – | – | – | – |
| Preis/Jahr (ca.) | 0 € | 71,99 $ | 49,99–79,99 $ | bis 83,90 € | 49,99 $ | – | 19,99–39,99 € |

**Kernaussage:** Keine App vereint Kraft-Ranking, guten Logger und adaptiven Ernährungsteil gratis, werbefrei und offline. Liftoff kommt dem am nächsten. Dort ist die Ernährung aber der schwächste Teil, und die App funktioniert nicht offline.

---

## 2. Die 25 wertvollsten fehlenden Funktionen (priorisiert für einen 17-jährigen Gym-Gänger)

Aufwand: **S** = bis 1 Tag · **M** = 2–5 Tage · **L** = über 1 Woche. Offline-PWA: **✓** machbar · **◑** teilweise (Online optional oder Plattformgrenzen) · **✗** nicht ohne Server oder native App.

| # | Funktion | Warum wertvoll für ihn | Vorbild | Aufwand | Offline-PWA |
|---|---|---|---|---|---|
| 1 | **Schnelles Ernährungs-Tagebuch**: Zuletzt, Favoriten, „Gestern wiederholen“, Schnell-kcal, Portionen statt Gramm (2.0) | Ohne schnelles Loggen hört jeder nach einer Woche auf | MacroFactor, MFP | L | ✓ |
| 2 | **Proteinziel als Haupt-Kennzahl**, sichtbar auch auf der Trainingsseite | Für Muskelaufbau die wichtigste Ernährungszahl, leicht verständlich | – (Lücke bei Gym-Apps) | S | ✓ |
| 3 | **Progressions-Vorschlag** „Nächstes Mal 62,5 kg × 8“ (2.0) | Nimmt die wichtigste Entscheidung im Gym ab und verbindet sich direkt mit dem Elo-Fortschritt | Alpha Progression, Fitbod | M | ✓ |
| 4 | **Adaptiver Bedarf + Gewichtstrend** (2.0) | Lean Bulk ohne Raten, kostenlos statt 72 $ pro Jahr | MacroFactor | M | ✓ |
| 5 | **Ranking für Beine/Unterkörper und Körpergewichtsübungen** (Kniebeuge, Beinpresse, Klimmzüge, Dips). Laut `DATA_SOURCES.md` sind bisher nur 11 Oberkörper-Übungen gerankt | Das Gesamt-Elo ist sonst verzerrt („Skip Leg Day“). Liftoff wird für unfaire Ränge kritisiert | Liftoff, Hevy (Strength Level) | M | ✓ |
| 6 | **Barcode-Scan mit Kamera auch auf dem iPhone** (WASM-Decoder als Fallback) + Open Food Facts | Markenprodukte wie Proteinriegel und Skyr in Sekunden. Bei anderen kostet das Geld | Yazio, FDDB | M | ◑ (Abfrage online, danach lokal gecacht) |
| 7 | **Übungsanleitungen** (Ausführung, häufige Fehler, Sicherheit, Bild oder kurze Animation) | Ein Einsteiger braucht Technik-Sicherheit und Verletzungsprävention | Alpha Progression, JEFIT, Strong | M–L | ✓ (Assets bündeln, Größe beachten) |
| 8 | **Wochenvolumen pro Muskel** (harte Sätze, Zielkorridor) + **Erholungskarte** (2.0) | Zeigt Ungleichgewichte. Passt zur vorhandenen Muskelkarte | JEFIT, Boostcamp Pro | M | ✓ |
| 9 | **Fertige Einsteiger-Programme** (Ganzkörper 3×, Oberkörper/Unterkörper 4×, PPL) als Vorlage | Wer neu ist, weiß nicht, was er trainieren soll | Boostcamp, JEFIT | M | ✓ |
| 10 | **Supersätze** | Spart Zeit im vollen Schul-Gym. Fehlt bisher als einzige Standardfunktion | Hevy, Strong, Alpha | M | ✓ |
| 11 | **Scheibenrechner** inkl. Multipresse (eigenes Stangengewicht) (2.0) | Alltagshilfe. Strong wird für fehlende Sonderstangen kritisiert | Strong, Hevy | S | ✓ |
| 12 | **Automatischer Ernährungsplan + Einkaufsliste** (2.0) | Für einen 17-Jährigen konkret: Was kaufe und esse ich? | Yazio Pro, MFP Premium+ | L | ✓ |
| 13 | **Teilbare Karte** (Rang-Aufstieg, Wochenbilanz, PR) als Bild über die Share-Funktion | Sozialer Antrieb ohne Server. Passt zu Instagram und WhatsApp | Liftoff, Hevy | M | ✓ (Canvas + `navigator.share`, existiert schon für Backup) |
| 14 | **Ziele & Wochen-Quests** („Bankdrücken 80 kg bis März“, „3 Trainings diese Woche“) mit Coins | Kurzfristige Motivation über den Login-Streak hinaus | Liftoff (Quests) | S–M | ✓ |
| 15 | **Körpermaße** (Arm, Brust, Taille, Oberschenkel, Wade) (2.0) | Muskelaufbau zeigt sich am Arm, nicht immer auf der Waage. FDDB-Nutzer wünschen sich das ausdrücklich | Strong, JEFIT | S | ✓ |
| 16 | **Freunde-Vergleich ohne Server**: Profil-Snapshot als QR-Code oder Datei, Vergleich lokal | Vergleich mit Kumpels ist für Teenager der stärkste Antrieb. Eine Live-Rangliste geht ohne Server nicht | Liftoff, Hevy | M | ◑ (nur Snapshots, keine Live-Liste) |
| 17 | **Übung tauschen im Training** (Gerät belegt → gleichwertige Alternative mit gleicher Muskelgruppe) | Im vollen Studio sehr häufig | Fitbod, Boostcamp | S | ✓ |
| 18 | **Plateau- und Deload-Hinweis** (3 Einheiten ohne e1RM-Fortschritt → Vorschlag) | Verhindert Frust und Überlastung | Alpha Progression | M | ✓ |
| 19 | **Fortschrittsfotos** (nur lokal, nicht im Shop/Teilen, optional im Backup) | Motivierend. Privatsphäre wird lokal gewahrt | Strong, JEFIT | M | ✓ (IndexedDB, Speicher beachten) |
| 20 | **Eigene Gerichte/Rezepte** aus Zutaten (z. B. „Mamas Lasagne, 1 Portion“) | Familienessen lässt sich sonst kaum loggen | FDDB, Yazio | S–M | ✓ |
| 21 | **Zeit- und Ausdauer-Sätze** (Plank, Dead Hang, Laufband in Minuten) | Strong wird für fehlende Gewicht-×-Zeit-Typen kritisiert | Strong, Gymshark | S | ✓ |
| 22 | **Mehrere Gyms/Geräteprofile** (Schul-Gym, Fitnessstudio, Zuhause) | Gerätedaten (Übersetzung, Startwiderstand) unterscheiden sich pro Studio | Alpha Progression Pro | S–M | ✓ |
| 23 | **Wasser-Tracker** (2.0) | Einfach, ein schneller Erfolg | Yazio, FDDB | S | ✓ |
| 24 | **Mikronährstoffe light** (Ballaststoffe, Calcium, Eisen, Vitamin D, Jod) nach DGE-Werten | Wichtig im Wachstum. Der BLS 4.0 liefert die Daten kostenlos | FDDB, Cronometer | M | ✓ |
| 25 | **Bildschirm wach halten im Training** + Timer-Ton/Vibration | Weniger Entsperren zwischen den Sätzen | Strong, Hevy | S | ◑ (Wake Lock auf iOS testen; Hintergrund-Alarme sind in PWAs eingeschränkt) |

**Bewusst nicht in der Liste, weil ohne Server oder native App nicht machbar:** Apple Watch, Sync mit Apple Health oder Google Health, Live-Ranglisten und Freundes-Feed, Push-Erinnerungen bei geschlossener App (Web Push braucht einen Push-Server), KI-Foto-Erkennung von Mahlzeiten (Cloud-Modell nötig, bei Liftoff und MacroFactor kostenpflichtig) sowie Cloud-Sync zwischen iPhone und PC (bisher per Backup-Datei gelöst, `TODO.md` Phase 6).

---

## 3. So wird der Ernährungsteil besser als Yazio, MyFitnessPal und MacroFactor

### 3.1 Produkt-Empfehlungen

1. **Alles gratis, was andere kostenpflichtig machen.** MFP hat den Barcode 2022 hinter die Paywall gesetzt ([Digital Trends](https://digitaltrends.com/phones/myfitnesspal-barcode-scanning-not-free-premium-subscription)), bei Lose It! und Cronometer ist er ebenfalls Premium. Bei Yazio sind Mikronährstoffe, Pläne und Werbefreiheit Pro ([GIGA](https://www.giga.de/artikel/yazio-kostenlos-nutzen-diese-funktionen-gibt-es/)). LiftRank sollte das als Leitsatz ins Onboarding schreiben: „Keine Werbung, kein Abo, kein Konto“.
2. **MacroFactor-Logik kostenlos, aber verständlicher.** Den wöchentlichen Check-in übernehmen und bei Lücken den letzten verlässlichen Verbrauch weiterführen. Jede Woche sollte eigenständig sein, ohne „Strafkürzung“ ([MacroFactor](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)). Gegen die Lernkurve von MacroFactor ([App Store](https://apps.apple.com/app/id1553503471)) hilft eine einfache Erklärung in 1–2 Sätzen („Du hast im Schnitt 2.950 kcal gegessen und 0,2 kg zugenommen, dein Verbrauch liegt also bei etwa 2.750“).
   - *Abgleich mit `src/nutrition/adaptive.ts`:* Die App verlangt dort mindestens 10 geloggte Tage und begrenzt den Wert auf 75–130 % der Formel. Das ist gut. Ergänzen sollte man, wie bei MacroFactor V3 ([Quelle](https://macrofactor.com/expenditure-v3/)), dass ungeloggte Tage nicht sofort pausieren, sondern erst ab mehr als 3 von 7 Tagen.
3. **Kreatin-, Wasser- und Salz-Hinweis im Check-in.** MacroFactor dokumentiert, dass nicht-energetische Gewichtssprünge wie durch Kreatin 1–2 Wochen falsche Anpassungen auslösen ([MacroFactor](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)). LiftRank sollte bei einem untypischen Sprung den Check-in pausieren können („Ungewöhnliche Woche, nicht anpassen“). Eine Empfehlung für Supplemente gibt die App bewusst nicht (siehe 3.2).
4. **Datenqualität statt Masse.** Die Datenbank von MFP gilt als aufgebläht und widersprüchlich ([Feastgood](https://feastgood.com/?p=41873)). Bei Yazio und Lose It! weichen Barcode-Werte vom Etikett ab ([Yazio](https://apps.apple.com/de/app/yazio-ki-kalorien-z%C3%A4hler/id946099227), [Lose It!](https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629?uo=4)). Empfehlungen:
   - Als geprüfte deutsche Basis den **Bundeslebensmittelschlüssel 4.0** nutzen. Er enthält 7.140 Lebensmittel mit bis zu 138 Nährstoffen, die Lizenzgebühren sind entfallen ([heise](https://heise.de/-11123877)). Die genauen Lizenzbedingungen vor der Bündelung auf blsdb.de prüfen.
   - Für Markenprodukte **Open Food Facts** nutzen. Die Daten stehen unter **ODbL**, es gelten also Namensnennungs- und Share-Alike-Pflichten für abgeleitete Datenbanken ([Open Food Facts](https://world.openfoodfacts.org/data)). Das gehört in `DATA_SOURCES.md` und in die Info-Seite der App.
   - Jeden Eintrag mit einer **Quellen-Plakette** versehen (BLS, OFF, eigener Eintrag). Online-Treffer vor dem Speichern **bearbeitbar** machen, also das Gegenteil der Liftoff-Kritik, wonach Makros und Portionen nicht editierbar sind.
   - Plausibilitätsprüfung: kcal ≈ 4·Protein + 4·KH + 9·Fett. Bei mehr als 15 % Abweichung einen Hinweis „Werte prüfen“ zeigen.
5. **Schnellstes Loggen am Markt.**
   - 3 Taps für wiederkehrende Mahlzeiten.
   - „Gestern wiederholen“ und Mahlzeit-Vorlagen („Mein Frühstück“).
   - Alltagsportionen (Scheibe, Becher, Hand voll, Schöpfkelle).
   - Deutsche Synonyme (Hähnchen/Hühnchen, Quark/Topfen).
   - Eine Suche, die exakte Produktnamen zuerst zeigt. Das ist ausdrücklich eine FDDB-Kritik ([App Store DE](https://apps.apple.com/DE/app/id1105332761)).
   - Bearbeiten direkt nach dem Scan, wo FDDB einen Bug hatte.
   - Keine Abo-Abfragen, keine Pop-ups, keine Animationen, die sich nicht abschalten lassen. Das ist Yazio-Kritik ([Trustpilot](https://au.trustpilot.com/review/yazio.com?page=4)).
6. **Wochen-Durchschnitt statt Tagesdruck.** Die Hauptanzeige ist ein 7-Tage-Durchschnitt mit einem Korridor (z. B. ±10 %). Es gibt keine roten Zahlen und keine Meldung „Ziel überschritten“. Diese Ton-Regel folgt MacroFactor ([Quelle](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/)) und ist für Minderjährige besonders wichtig (3.2).
7. **Barcode wirklich auf dem iPhone.** Die im 2.0-Plan vorgesehene `BarcodeDetector`-API wird von **Safari auf iOS nicht unterstützt** (bis iOS 27.2 standardmäßig deaktiviert). In Chrome und Edge auf dem Desktop ist sie nur teilweise verfügbar ([caniuse](https://caniuse.com/mdn-api_barcodedetector)). Ohne Fallback hätte der Hauptnutzer auf dem iPhone also nur die manuelle EAN-Eingabe. Empfehlung: Feature-Erkennung und ein WASM-Decoder (z. B. ZXing-basiert) als Fallback, lokal gebündelt, damit er offline lädt.
8. **Training und Ernährung verknüpft, die echte Lücke.** Alpha-Progression-Nutzer wünschen sich einen Kalorientracker ([App Store DE](https://apps.apple.com/de/app/gym-workout-alpha-progression/id1462277793)), und Liftoffs Ernährungsteil gilt als schwach.
   - Ein Wochenbericht zeigt „Gewichtstrend + Ø Protein + Elo-Δ“.
   - Ein Hinweis wie „Du isst genug, deine Elo steigt, der Bulk funktioniert“ macht die Verbindung sichtbar.
   - Protein wird pro Mahlzeit verteilt.
   - An Trainingstagen gibt es optional mehr Kohlenhydrate.
9. **Teen-taugliche Standard-Ziele.** Vorausgewählt sind „Aufbauen (Lean Bulk)“ oder „Halten/Recomp“, nicht „Abnehmen“. Der Grund ist AAP-Richtlinie 3.2.

### 3.2 Schutzgrenzen für Minderjährige (mit Quellen)

**Ausgangslage aus der Forschung**
- Die AAP empfiehlt, Jugendliche **nicht zum Diäten zu ermutigen**, „Weight Talk“ zu vermeiden und Bewegung auf Fitness statt Gewichtsverlust auszurichten. Kurz gesagt: *„Parents and doctors should not encourage dieting“* ([Stanford Medicine zur AAP-Leitlinie 2016](https://med.stanford.edu/news/all-news/2016/08/new-guidelines-offer-one-approach-to-prevent-teen-obesity-eating-disorders.html)).
- In einer Studie mit 105 Patientinnen und Patienten mit Essstörung hatten 75 % MyFitnessPal genutzt. Davon sagten 73 %, die App habe zumindest etwas zu ihrer Erkrankung beigetragen. Die Studie war retrospektiv, eine Kausalität ist also nicht belegt. Fazit der Autoren: *„My Fitness Pal, and possibly other calorie tracking applications, should be used with care.“* ([Levinson et al. 2017, PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700836)). Weiterführend und speziell zu Männern: [„My fitness pal usage in men: Associations with eating disorder symptoms and psychosocial impairment“ (PubMed)](https://pubmed.ncbi.nlm.nih.gov/30772765/).
- Die NICE-Leitlinie zu Kindern und Jugendlichen nennt für noch Wachsende oft das Ziel, **das Gewicht kurzfristig zu halten**. Der BMI verbessert sich dann durch das Wachstum ([NICE PH47](https://www.nice.org.uk/guidance/PH47/chapter/recommendations)).
- Das NHS bewertet den BMI für 2- bis 17-Jährige mit **altersbezogenen Perzentilen** (RCPCH-Wachstumskurven) und verweist erst ab 18 auf den Erwachsenen-Rechner ([NHS](https://www.nhs.uk/health-assessment-tools/calculate-your-body-mass-index/calculate-bmi-for-children-teenagers)).
- Selbst für Jugendliche mit Adipositas (ab der 95. Perzentile) und ärztlicher Behandlung empfiehlt das US-Expertenkomitee **im Schnitt höchstens etwa 0,9 kg (2 lb) pro Woche** ([Barlow et al., Pediatrics 2007](https://www.andeal.org/vault/2440/web/files/PWM/PWM2007/Ped2007DecV120.pdf)). Für einen normalgewichtigen Teenager ohne ärztliche Begleitung muss der Wert deutlich darunter liegen.
- **DGE-Richtwerte Energie**, männlich, 15 bis unter 19 Jahre: **2.600 / 3.000 / 3.400 kcal pro Tag** bei PAL 1,4 / 1,6 / 1,8. Es sind Orientierungswerte, keine persönlichen Ziele ([kita.de mit DGE-Tabelle](https://www.kita.de/wissen/kalorienbedarf-kind/); 2.600 kcal bei PAL 1,4 bestätigt in [DGE-FAQ Energie](https://www.dge.de/fileadmin/dok/gesunde-ernaehrung/faq/DGE-FAQ-Energie-2015.pdf)).
- **DGE-Referenzwert Protein**, männlich, 15 bis unter 19 Jahre: **0,9 g pro kg Körpergewicht und Tag**. Eine erhöhte Proteinzufuhr im Kindes- und Jugendalter kann laut DGE Übergewicht begünstigen. Eine Obergrenze ist mangels Daten nicht festgelegt ([DGEwissen 11/2020](https://www.dge.de/fileadmin/dok/wissenschaft/dgewissen/DGEwissen-Proteinzufuhr_bei_KundJ-11-2020-S112-117.pdf)).
- Die AAP rät Teenagern vom Kreatin ab und empfiehlt „Food first“: *„Supplements are not shortcuts to maximize athletic performance.“* ([HealthyChildren.org/AAP](https://www.healthychildren.org/English/tips-tools/ask-the-pediatrician/Pages/my-15-year-old-wants-to-take-creatine-for-sports-performance-Is-creatine-safe-for-teen-athletes.aspx)).
- Für Erwachsene gilt ohne ärztliche Begleitung als Untergrenze **1.500 kcal pro Tag für Männer** ([Harvard Health](https://www.health.harvard.edu/staying-healthy/calorie-counting-made-easy)).

**Empfohlene Grenzen für LiftRank** (Abgleich mit Masterplan §1 und `src/nutrition/energy.ts`)

| Regel | Status im Code/Plan | Empfehlung | Begründung |
|---|---|---|---|
| Abnehmtempo < 18 J. | max. 0,5 kg/Woche | **Beibehalten**. Bei normalem Gewicht (BMI-Perzentile im Normalbereich) „Halten/Recomp“ vorschlagen und Abnehmen nur nach bewusster Bestätigung erlauben | AAP: keine Diäten fördern. Barlow: max. ~0,9 kg/Woche selbst bei Adipositas mit Behandlung. NICE: Gewicht halten, während man wächst |
| Defizit < 18 J. | max. 15 %, Untergrenze 85 % des Bedarfs | **Beibehalten** und zusätzlich eine absolute Untergrenze von nie unter 1.500 kcal (Erwachsenen-Untergrenze für Männer). Warnen, wenn das Ziel unter dem DGE-Richtwert für PAL 1,4 (2.600 kcal) minus 15 % liegt, also unter etwa 2.200 kcal (*abgeleiteter Plausibilitätswert, keine offizielle Grenze*) | Harvard Health, DGE-Richtwerte |
| Untergrenze für das Zielgewicht | BMI 18,5 | **Für unter 18-Jährige auf BMI-Perzentilen umstellen** (alters- und geschlechtsbezogen). 18,5 ist ein Erwachsenen-Grenzwert | NHS nutzt für 2–17 Jahre Perzentilen und verweist erst ab 18 auf den Erwachsenen-BMI |
| Aufbau-Tempo | max. 0,5 kg/Woche, empfohlen 0,25 | Beibehalten | Mehr Überschuss wird vor allem Fett (eigene Produktentscheidung, bereits im Code begründet) |
| Protein | 1,4–2,4 g/kg wählbar | Für Minderjährige **Standard 1,4–1,6 g/kg, Obergrenze 2,0 g/kg**. Im „Warum?“ die DGE-Basis 0,9 g/kg nennen (*Produktentscheidung: Sportpraxis vs. konservative DGE-Werte*) | DGE: erhöhte Zufuhr in der Jugend kann Übergewicht begünstigen, keine Obergrenze festgelegt |
| Supplemente | – | Keine Empfehlungen für Kreatin, Fatburner oder Pre-Workout. Shakes nur als Lebensmittel ohne Werbung | AAP: „Food first“ |
| Fasten/Crash | ausgeschlossen | Beibehalten. Kein Intervallfasten-Timer, obwohl Yazio, FDDB und MFP einen haben | Essstörungsrisiko bei Kalorientracking |
| Ton | „Richtwerte, keine Ernährungsberatung“ | Ergänzen: keine roten Zahlen, kein „zu viel gegessen“, keine Ranglisten fürs Gewicht und **keine Coins für Kaloriendefizite**. Coins nur fürs Loggen oder für das Proteinziel | Levinson 2017; MacroFactor-Prinzip „nicht strafend“ |
| Warnsignale | – | Wenn das Ziel mehrere Wochen deutlich unterschritten wird (z. B. Ø < 80 % des Ziels), sich das Gewicht schnell abwärts bewegt oder die Untergrenze wiederholt umgangen wird: einmal pro Woche ein ruhiger Hinweis mit Hilfsangebot, etwa dem **BIÖG-Beratungstelefon 0221 892031** und [essstoerungen.bioeg.de](https://essstoerungen.bioeg.de) ([BMG](https://www.bundesgesundheitsministerium.de/themen/praevention/gesundheitsgefahren/essstoerungen/hilfe-fuer-betroffene.html)) | Prävention, niedrigschwellig |
| Abschalt-Option | – | Ein Modus „Nur Protein und Mahlzeiten, keine Kalorienzahl“ plus Option, das Ernährungsmodul komplett auszublenden | Cronometer wird bei Essstörungs-Vorgeschichte ausdrücklich nicht empfohlen ([GGR](https://www.garagegymreviews.com/cronometer-review)) |

---

## 4. Fallstricke, die LiftRank vermeiden sollte (aus Review-Kritik)

1. **Gratis-Versprechen brechen oder verwässern.** Yazio zeigt nach dem Onboarding nur Bezahlpläne. Bei Hevy ist die Gratis-Version enger als beschrieben. MFP hat den Barcode nachträglich kostenpflichtig gemacht. → Was gratis ist, bleibt gratis. Coins nie zur versteckten Paywall für Kernfunktionen machen, im Shop nur Kosmetik anbieten.
2. **Werbung und Pop-ups beim Loggen** (MFP-Vollbildwerbung, Yazio „nach jedem 3. Eintrag“, JEFIT „viel Werbung“, Bewertungs-Pop-ups). → Kein einziges Overlay im Logging-Flow. Die tägliche Coin-Belohnung nicht als Modal vor dem Training zeigen.
3. **Unfaires Ranking** (Liftoff: Maschinen ranken leicht, Wiederholungen zählen kaum, leichte Kurzhanteln sind gedeckelt). → Konfidenz-Stufen pro Übung (gibt es schon: „Grob“), e1RM nur im Bereich von etwa 1–10 Wiederholungen voll werten, Unterkörper und Körpergewicht ergänzen und die Rechnung transparent zeigen. Liftoff selbst nennt 2–10 Wiederholungen nahe am Versagen als zuverlässigsten Bereich ([SensAI](https://www.sensai.fit/blog/liftoff-review)).
4. **Ungenaue, nicht editierbare Lebensmittel** (Liftoff, Yazio, Lose It!, MFP). → Quellen-Plakette, editierbar, Makro-Plausibilitätsprüfung, BLS als Basis.
5. **Menüs, die sich mit jedem Update verschieben** (Liftoff, Yazio, JEFIT, Boostcamp). → Stabile 5-Tab-Navigation (2.0), Änderungen im `CHANGELOG.md` und als kurzer „Neu“-Hinweis.
6. **Bugs, Datenverlust und Abstürze** (JEFIT „jeden Tag ein Bug“, MFP verliert Rezepte und Einträge, FDDB-Barcode-Bug). → Für den Store Unit- und E2E-Tests beibehalten, IndexedDB-Migrationen versionieren und an die Backup-Erinnerung erinnern (es gibt nur lokale Daten). Rückgängig beim Löschen.
7. **Überfordernde Datenflut** (MacroFactor-Lernkurve, Cronometer mit 84 Nährstoffen). → Progressive Offenlegung: Start mit kcal und Protein, Details erst auf Antippen.
8. **Starre Übungsdatenbank** (Strong: nicht umbenennbar, keine Zeit-Typen, Scheibenrechner nur für Standardstangen). → Eigene Übungen und Stangengewichte frei konfigurierbar, Zeit-Sätze ergänzen.
9. **Unklare Abos und Trial-Fallen** (Liftoff unbeschriftete Pläne, Alpha Progression Abbuchungen nach Trial). → Für LiftRank irrelevant, solange es kostenlos bleibt. Das ist ein Marketing-Argument.
10. **Erzwungene Social Features** (Hevy-Feed nicht abschaltbar). → Teilen nur aktiv durch den Nutzer, keine öffentlichen Profile. Für Minderjährige ist das ohnehin besser.
11. **Abnehm-Fokus und „weniger essen“ als Erfolg** (Lose-It!-Rezension: „Every time I use this app I end up eating less“). → Erfolg ist Kraft-Fortschritt und Konstanz, nicht ein niedrigerer Kalorienwert (siehe 3.2).
12. **PWA-Grenzen verschweigen.** Der iPhone-Barcode braucht einen Fallback, Hintergrund-Timer und Push-Benachrichtigungen sind eingeschränkt, und Daten liegen nur lokal. → Ehrlich im Onboarding und in den Hilfetexten erklären („Daten nur auf diesem Gerät, Backup regelmäßig sichern“).

---

### Quellen (Auswahl, alle abgerufen am 03.12.2026)
Training: [Liftoff App Store](https://apps.apple.com/us/app/liftoff-ranked-gym-workouts/id6448081563) · [SensAI zu Liftoff](https://www.sensai.fit/blog/liftoff-review) · [Hevy-Review AI Tools Bakery](https://aitoolsbakery.com/blog/hevy-review/) · [Hevy vs. Alpha (Hevy)](https://www.hevyapp.com/?p=18340) · [Strong App Store](https://apps.apple.com/app/strong/id464254577) · [SensAI zu Fitbod](https://www.sensai.fit/blog/fitbod-review-2026) · [TechRadar Fitbod](https://www.techradar.com/health-fitness/fitbod-app-review) · [JEFIT App Store](https://apps.apple.com/us/app/id449810000) · [GGR JEFIT](https://www.garagegymreviews.com/equipment/jefit) · [Boostcamp gratis/Pro](https://www.boostcamp.app/is-boostcamp-free) · [GGR Boostcamp](https://www.garagegymreviews.com/boostcamp-review) · [Alpha Progression Review](https://aitoolsbakery.com/blog/alpha-progression-review/) · [Alpha Progression App Store DE](https://apps.apple.com/de/app/gym-workout-alpha-progression/id1462277793) · [Gymshark App Store](https://apps.apple.com/GB/app/id1139151320?mt=8) · [Tom's Guide Gymshark](https://www.tomsguide.com/wellness/fitness/gymshark-training-app-review-effective-workouts-for-free)

Ernährung: [MacroFactor App Store](https://apps.apple.com/app/id1553503471) · [MacroFactor Algorithmus](https://macrofactor.com/macrofactors-algorithms-and-core-philosophy/) · [MacroFactor V3](https://macrofactor.com/expenditure-v3/) · [MFP App Store](https://apps.apple.com/us/app/myfitnesspal-calorie-counter/id341232718) · [Digital Trends MFP-Barcode](https://digitaltrends.com/phones/myfitnesspal-barcode-scanning-not-free-premium-subscription) · [Feastgood MFP](https://feastgood.com/?p=41873) · [Yazio App Store DE](https://apps.apple.com/de/app/yazio-ki-kalorien-z%C3%A4hler/id946099227) · [GIGA Yazio](https://www.giga.de/artikel/yazio-kostenlos-nutzen-diese-funktionen-gibt-es/) · [Trustpilot Yazio](https://au.trustpilot.com/review/yazio.com?page=4) · [GGR Cronometer](https://www.garagegymreviews.com/cronometer-review) · [Lose It! App Store](https://apps.apple.com/us/app/lose-it-calorie-counter/id297368629?uo=4) · [FDDB App Store DE](https://apps.apple.com/DE/app/id1105332761) · [Netzwelt FDDB](https://www.netzwelt.de/download/25265-fddb-extender.html)

Technik/Daten: [caniuse BarcodeDetector](https://caniuse.com/mdn-api_barcodedetector) · [Open Food Facts Daten/Lizenz](https://world.openfoodfacts.org/data) · [heise BLS 4.0](https://heise.de/-11123877)

Gesundheit/Schutz: [AAP-Leitlinie 2016 (Stanford Medicine)](https://med.stanford.edu/news/all-news/2016/08/new-guidelines-offer-one-approach-to-prevent-teen-obesity-eating-disorders.html) · [Barlow et al. 2007](https://www.andeal.org/vault/2440/web/files/PWM/PWM2007/Ped2007DecV120.pdf) · [NICE PH47](https://www.nice.org.uk/guidance/PH47/chapter/recommendations) · [NHS BMI Kinder/Jugendliche](https://www.nhs.uk/health-assessment-tools/calculate-your-body-mass-index/calculate-bmi-for-children-teenagers) · [DGE-FAQ Energie](https://www.dge.de/fileadmin/dok/gesunde-ernaehrung/faq/DGE-FAQ-Energie-2015.pdf) · [DGE-Tabelle via kita.de](https://www.kita.de/wissen/kalorienbedarf-kind/) · [DGEwissen Protein](https://www.dge.de/fileadmin/dok/wissenschaft/dgewissen/DGEwissen-Proteinzufuhr_bei_KundJ-11-2020-S112-117.pdf) · [AAP Kreatin](https://www.healthychildren.org/English/tips-tools/ask-the-pediatrician/Pages/my-15-year-old-wants-to-take-creatine-for-sports-performance-Is-creatine-safe-for-teen-athletes.aspx) · [Harvard Health](https://www.health.harvard.edu/staying-healthy/calorie-counting-made-easy) · [Levinson et al. 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5700836) · [BMG Hilfe bei Essstörungen](https://www.bundesgesundheitsministerium.de/themen/praevention/gesundheitsgefahren/essstoerungen/hilfe-fuer-betroffene.html)
