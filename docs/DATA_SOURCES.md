# Datenquellen & Annahmen

Stand der Referenzdaten: **2026-12-02**. Rohdaten: `data/raw/strengthlevel.json` → `npm run standards` → `src/data/standards.generated.json`.

## Hauptquelle: Strength Level
- Selbst gemeldete Gym-Lifts, **Männer, 1RM in kg, nach Körpergewicht 50–140 kg** in 5-kg-Schritten.
- Stufen ≈ Perzentile: Beginner ≈ 5 %, Novice ≈ 20 %, Intermediate ≈ 50 %, Advanced ≈ 80 %, Elite ≈ 95 % (laut Strength Level).
- Schwäche: selbst berichtet, eher ambitionierte Nutzerbasis; Maschinen verschiedener Hersteller werden gemischt.

| standardsKey | Übung in LiftRank | Quelle | Stichprobe |
|---|---|---|---|
| smith_machine_incline_bench_press | Schrägbankdrücken an der Multipresse | **abgeleitet** aus Smith Machine Bench Press × (Incline ÷ Bench) | s. u. |
| chest_press | Brustpresse flach | strengthlevel.com/strength-standards/chest-press/kg | 180.929 Männer-Ergebnisse |
| machine_chest_fly | Butterfly | …/machine-chest-fly/kg | 145.334 Ergebnisse |
| seated_cable_row | Rudern am Kabel | …/seated-cable-row/kg | 210.395 Ergebnisse |
| lat_pulldown | Latzug | …/lat-pulldown/kg | 728.094 Ergebnisse |
| tricep_pushdown | Trizeps-Pushdown (V-Griff) | …/tricep-pushdown/kg | 237.995 Ergebnisse |
| cable_overhead_tricep_extension | Überkopf-Trizepsstrecken am Kabel | …/cable-overhead-tricep-extension/kg | 29.131 Ergebnisse |
| cable_bicep_curl | Bizeps-Curls am Kabel | …/cable-bicep-curl/kg | 44.801 Männer-Ergebnisse |
| one_arm_dumbbell_preacher_curl | Einarmige Preacher-Curls | …/one-arm-dumbbell-preacher-curl/kg | 21.968 Männer-Ergebnisse |
| machine_bicep_curl | Preacher-Curl-Maschine | …/machine-bicep-curl/kg | 38.537 Männer-Ergebnisse |
| hammer_curl | Hammer Curls | …/hammer-curl/kg | 198.427 Ergebnisse |
| bench_press | Bankdrücken (Weitere) | …/bench-press/kg | 9,9 Mio. Männer-Ergebnisse |
| incline_bench_press | Schrägbank Langhantel (Weitere) | …/incline-bench-press/kg | 568.407 Männer-Ergebnisse |
| smith_machine_bench_press | (Basis für Ableitung) | …/smith-machine-bench-press/kg | 58.928 Männer-Ergebnisse |

Plausibilitätsprüfung gegen CLAUDE.md §9.3 (Werte „Entire Community“): Die Tabellen liegen bei 75–80 kg Körpergewicht in derselben Größenordnung (z. B. Latzug Intermediate 81–85 kg vs. 82 kg).

## Altersvergleich: Symmetric Strength (via FitnessVolt „Age Curve of Strength“)
- Gym-Daten 2015–2026, Männer, alle Körpergewichte zusammen.
- Bankdrücken < 20 vs. 20–29 Jahre: p50 187/206 lb, p75 223/244 lb, p90 257/283 lb → **≈ 0,91**. Kniebeuge 0,94, Kreuzheben 0,94.
- Verwendet: Oberkörper-Faktor **0,91** für alle 11 Übungen (alles Oberkörper). Unterkörper-Faktor 0,94 ist hinterlegt, aber noch ungenutzt.
- Annahmen/Schwächen: siehe `DECISIONS.md`.

## Gerätedaten
- Hammer Strength Smith Machine: Startwiderstand **30 lb (13,6 kg)**, Stangenführung **7°** (Life-Fitness-Datenblatt).
- Hammer Strength Plate-Loaded Seated Biceps: Preacher-Position, drehbare Griffe (Life Fitness Katalog). Hebel/Grundgewicht unbekannt → Konfidenz „Grob“, Kalibrierungsfaktor möglich.
- Kabeltürme haben je nach Modell 1:1, 2:1 oder 4:1 Übersetzung (z. B. Life Fitness Dual Adjustable Pulley 4:1) → im Onboarding abgefragt.

## Was die Zahlen bedeuten
Rankings sind Schätzungen auf Basis öffentlicher, teils selbst berichteter Daten – kein Gesundheits- oder Leistungsgutachten.
