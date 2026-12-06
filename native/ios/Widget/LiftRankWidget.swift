import WidgetKit
import SwiftUI

// MARK: - Daten (von der App über LiftRankNativePlugin.setWidgetData geschrieben)

struct LRSnapshot {
    var hasRank = false
    var elo = 0
    var tier = "Noch kein Rang"
    var progress = 0.0
    var streak = 0
    var coins = 0
    var steps = 0
    var goal = 10000
    /// Ablauf der App-Signatur (AltStore, 7 Tage) – nil = unbekannt / kein Ablauf
    var expires: Date? = nil
    /// im Shop gekaufte Widgets: "ringe", "ziel", "uhr"
    var owned: [String] = []
    var prices: [String: Int] = ["ringe": 150, "ziel": 200, "uhr": 300]
    var rings: [LRRing] = []
    var goals: [LRGoal] = []
    var tierColor: String = "#7b8494"

    static let sample = LRSnapshot(
        hasRank: true, elo: 1240, tier: "Platin I", progress: 0.36, streak: 12, coins: 340, steps: 7421, goal: 10000,
        expires: nil, owned: ["ringe", "ziel", "uhr"], prices: ["ringe": 150, "ziel": 200, "uhr": 300],
        rings: [
            LRRing(label: "Trainings", v: 2, goal: 3, color: "#EAD7A8"),
            LRRing(label: "Arbeitssätze", v: 28, goal: 40, color: "#5fd6c9"),
            LRRing(label: "Login-Tage", v: 5, goal: 7, color: "#ff7a4d"),
        ],
        goals: [
            LRGoal(name: "Latzug", tier: "Gold III", next: "Platin I", delta: 2.5, progress: 0.82, color: "#f2c14e"),
            LRGoal(name: "Butterfly", tier: "Silber II", next: "Silber III", delta: 4, progress: 0.6, color: "#b9c3cf"),
            LRGoal(name: "Hammer Curls", tier: "Platin I", next: "Platin II", delta: 1.5, progress: 0.45, color: "#3fd5c8"),
        ],
        tierColor: "#3fd5c8")

    func isOwned(_ id: String) -> Bool { owned.contains(id) }

    static func load() -> LRSnapshot {
        var s = LRSnapshot()
        guard let json = LRShared.defaults?.string(forKey: LRShared.key),
              let data = json.data(using: .utf8),
              let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return s }
        s.hasRank = (o["hasRank"] as? Bool) ?? false
        s.elo = (o["elo"] as? NSNumber)?.intValue ?? 0
        s.tier = (o["tier"] as? String) ?? s.tier
        s.progress = min(1, max(0, (o["progress"] as? NSNumber)?.doubleValue ?? 0))
        s.streak = (o["streak"] as? NSNumber)?.intValue ?? 0
        s.coins = (o["coins"] as? NSNumber)?.intValue ?? 0
        s.steps = (o["steps"] as? NSNumber)?.intValue ?? 0
        s.goal = max(1, (o["goal"] as? NSNumber)?.intValue ?? 10000)
        if let ms = (o["expires"] as? NSNumber)?.doubleValue, ms > 0 { s.expires = Date(timeIntervalSince1970: ms / 1000) }
        s.owned = (o["owned"] as? [String]) ?? []
        if let p = o["prices"] as? [String: Any] {
            for (k, v) in p { if let n = (v as? NSNumber)?.intValue { s.prices[k] = n } }
        }
        if let arr = o["rings"] as? [[String: Any]] {
            s.rings = arr.map { r in
                LRRing(label: (r["label"] as? String) ?? "",
                       v: (r["v"] as? NSNumber)?.intValue ?? 0,
                       goal: max(1, (r["goal"] as? NSNumber)?.intValue ?? 1),
                       color: (r["color"] as? String) ?? "#EAD7A8")
            }
        }
        if let arr = o["goals"] as? [[String: Any]] {
            s.goals = arr.map { g in
                LRGoal(name: (g["name"] as? String) ?? "",
                       tier: (g["tier"] as? String) ?? "",
                       next: (g["next"] as? String) ?? "",
                       delta: (g["delta"] as? NSNumber)?.doubleValue ?? 0,
                       progress: min(1, max(0, (g["progress"] as? NSNumber)?.doubleValue ?? 0)),
                       color: (g["color"] as? String) ?? "#EAD7A8")
            }
        }
        s.tierColor = (o["tierColor"] as? String) ?? s.tierColor
        return s
    }

    var stepFraction: Double { min(1, Double(steps) / Double(goal)) }

    /// Hinweis, wenn die App bald abläuft (≤ 2 Tage), sonst nil
    func expiryNote(now: Date = Date()) -> String? {
        guard let e = expires else { return nil }
        let hours = e.timeIntervalSince(now) / 3600
        if hours > 48 { return nil }
        if hours <= 0 { return "Abgelaufen – erneuern" }
        if hours < 24 { return "Heute erneuern" }
        return "Morgen erneuern"
    }
}

struct LRRing {
    let label: String
    let v: Int
    let goal: Int
    let color: String
    var fraction: Double { min(1, Double(v) / Double(max(1, goal))) }
}

struct LRGoal {
    let name: String
    let tier: String
    let next: String
    let delta: Double
    let progress: Double
    let color: String
}

struct LREntry: TimelineEntry {
    let date: Date
    let snap: LRSnapshot
}

struct LRProvider: TimelineProvider {
    /// Beispiel-Inhalt für die Widget-Auswahl – aber mit dem echten Kaufstatus: nicht gekaufte Shop-Widgets
    /// erscheinen dort schon gesperrt (Schloss + Preis), damit nichts gratis aussieht.
    static func gallerySnap() -> LRSnapshot {
        var s = LRSnapshot.sample
        s.owned = LRSnapshot.load().owned
        return s
    }

    func placeholder(in context: Context) -> LREntry { LREntry(date: Date(), snap: LRProvider.gallerySnap()) }

    func getSnapshot(in context: Context, completion: @escaping (LREntry) -> Void) {
        completion(LREntry(date: Date(), snap: context.isPreview ? LRProvider.gallerySnap() : .load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<LREntry>) -> Void) {
        let entry = LREntry(date: Date(), snap: .load())
        completion(Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(15 * 60))))
    }
}

// MARK: - Look

private let gold = Color(red: 0.90, green: 0.76, blue: 0.48)
private let ink = Color(red: 0.043, green: 0.055, blue: 0.133)

private extension Color {
    /// "#RRGGBB" → Color (bei Fehler: Gold)
    init(hex: String) {
        var h = hex.trimmingCharacters(in: .whitespaces)
        if h.hasPrefix("#") { h.removeFirst() }
        guard h.count == 6, let n = UInt64(h, radix: 16) else {
            self = Color(red: 0.90, green: 0.76, blue: 0.48)
            return
        }
        self = Color(red: Double((n >> 16) & 0xFF) / 255, green: Double((n >> 8) & 0xFF) / 255, blue: Double(n & 0xFF) / 255)
    }
}

private func fmtKg(_ v: Double) -> String {
    let rounded = (v * 10).rounded() / 10
    if rounded == rounded.rounded() { return String(Int(rounded)) }
    return String(format: "%.1f", rounded).replacingOccurrences(of: ".", with: ",")
}

private struct LRBackground: View {
    var body: some View {
        LinearGradient(colors: [Color(red: 0.10, green: 0.12, blue: 0.24), ink], startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}

private struct Bar: View {
    let value: Double
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(Color.white.opacity(0.15))
                Capsule().fill(gold).frame(width: max(6, g.size.width * value))
            }
        }
        .frame(height: 6)
    }
}

private struct Ring: View {
    let value: Double
    var line: CGFloat = 9
    var body: some View {
        ZStack {
            Circle().stroke(Color.white.opacity(0.15), lineWidth: line)
            Circle().trim(from: 0, to: max(0.01, value))
                .stroke(gold, style: StrokeStyle(lineWidth: line, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
    }
}

// MARK: - Rang-Widget

struct RankView: View {
    @Environment(\.widgetFamily) var family
    let snap: LRSnapshot

    var body: some View {
        Group {
            if family == .systemMedium {
                HStack(alignment: .center, spacing: 18) {
                    rank
                    VStack(alignment: .leading, spacing: 10) {
                        stat("Serie", "\(snap.streak) Tage")
                        stat("Schritte", "\(snap.steps.formatted())")
                        stat("Coins", "\(snap.coins)")
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                rank
            }
        }
        .containerBackground(for: .widget) { LRBackground() }
    }

    private var rank: some View {
        VStack(alignment: .leading, spacing: 4) {
            if let note = snap.expiryNote() {
                Text(note).font(.caption2.weight(.semibold)).foregroundColor(.orange).lineLimit(1).minimumScaleFactor(0.7)
            } else {
                Text("Rang").font(.caption2.weight(.semibold)).foregroundColor(.white.opacity(0.6))
            }
            Text(snap.hasRank ? "\(snap.elo)" : "–")
                .font(.system(size: 40, weight: .bold, design: .serif))
                .foregroundColor(.white)
                .minimumScaleFactor(0.6)
            Text(snap.tier).font(.footnote.weight(.semibold)).foregroundColor(gold)
            Spacer(minLength: 4)
            Bar(value: snap.hasRank ? snap.progress : 0)
        }
    }

    private func stat(_ title: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(title).font(.caption2).foregroundColor(.white.opacity(0.6))
            Text(value).font(.headline).foregroundColor(.white)
        }
    }
}

struct RankWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LiftRankRank", provider: LRProvider()) { entry in
            RankView(snap: entry.snap)
        }
        .configurationDisplayName("Rang")
        .description("Dein Gesamt-Rang und die aktuelle Serie.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - Schritte-Widget

struct StepsView: View {
    @Environment(\.widgetFamily) var family
    let snap: LRSnapshot

    var body: some View {
        Group {
            if family == .accessoryCircular {
                Gauge(value: snap.stepFraction) {
                    Image(systemName: "figure.walk")
                } currentValueLabel: {
                    Text("\(Int(snap.stepFraction * 100))")
                }
                .gaugeStyle(.accessoryCircularCapacity)
            } else {
                ZStack {
                    Ring(value: snap.stepFraction)
                    VStack(spacing: 0) {
                        Text("\(snap.steps.formatted())")
                            .font(.system(size: 22, weight: .bold, design: .serif))
                            .foregroundColor(.white)
                            .minimumScaleFactor(0.6)
                        Text("von \(snap.goal.formatted())").font(.caption2).foregroundColor(.white.opacity(0.6))
                    }
                }
                .padding(4)
            }
        }
        .containerBackground(for: .widget) { LRBackground() }
    }
}

struct StepsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LiftRankSteps", provider: LRProvider()) { entry in
            StepsView(snap: entry.snap)
        }
        .configurationDisplayName("Schritte")
        .description("Deine Schritte heute im Vergleich zum Tagesziel.")
        .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}

// MARK: - Gesperrt (noch nicht im Shop gekauft)

struct LockedView: View {
    let name: String
    let price: Int
    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: "lock.fill")
                .font(.system(size: 22, weight: .semibold))
                .foregroundColor(gold)
            Text(name)
                .font(.system(size: 16, weight: .semibold, design: .serif))
                .foregroundColor(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Text("Im Shop freischalten")
                .font(.caption2)
                .foregroundColor(.white.opacity(0.65))
            Text("\(price) Coins")
                .font(.caption.weight(.bold))
                .foregroundColor(gold)
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

// MARK: - Rang-Uhr (Shop-Widget „uhr“)

/// Winkel auf dem Zifferblatt: 0 Elo unten links (135°), 2000 Elo unten rechts (405°), im Uhrzeigersinn.
private func dialAngle(_ elo: Double) -> Double { 135 + min(2000, max(0, elo)) / 2000 * 270 }

private func dialPoint(_ c: CGPoint, _ r: CGFloat, _ deg: Double) -> CGPoint {
    let t = deg * .pi / 180
    return CGPoint(x: c.x + r * CGFloat(cos(t)), y: c.y + r * CGFloat(sin(t)))
}

private let tierBands: [(Double, Double, String)] = [
    (0, 399, "#7b8494"), (400, 649, "#c47a45"), (650, 899, "#b9c3cf"), (900, 1149, "#f2c14e"),
    (1150, 1399, "#3fd5c8"), (1400, 1649, "#4f8dff"), (1650, 1849, "#a46bff"), (1850, 2000, "#ff5fa2"),
]

struct WatchDial: View {
    let snap: LRSnapshot
    var showStats = true

    var body: some View {
        GeometryReader { g in
            let side = min(g.size.width, g.size.height)
            let c = CGPoint(x: g.size.width / 2, y: g.size.height / 2)
            let r = side / 2
            ZStack {
                // Lünette + Zifferblatt
                Circle()
                    .fill(LinearGradient(colors: [Color.white.opacity(0.55), gold, Color.white.opacity(0.3)], startPoint: .top, endPoint: .bottom))
                    .frame(width: side, height: side)
                Circle()
                    .fill(RadialGradient(colors: [Color(red: 0.16, green: 0.18, blue: 0.32), ink], center: UnitPoint(x: 0.5, y: 0.35), startRadius: 0, endRadius: r))
                    .frame(width: side * 0.946, height: side * 0.946)
                // Rang-Bänder
                ForEach(0..<tierBands.count, id: \.self) { i in
                    let b = tierBands[i]
                    let lit = snap.hasRank && Double(snap.elo) >= b.0 && Double(snap.elo) <= b.1
                    Circle()
                        .trim(from: CGFloat(b.0 / 2000 * 0.75) + 0.002, to: CGFloat((b.1 + 1) / 2000 * 0.75) - 0.002)
                        .stroke(Color(hex: b.2).opacity(lit ? 1 : 0.45), lineWidth: side * 0.026)
                        .rotationEffect(.degrees(135))
                        .frame(width: side * 0.84, height: side * 0.84)
                }
                // Skala
                Path { p in
                    for i in 0...40 {
                        let a = 135 + Double(i) / 40 * 270
                        let major = i % 10 == 0
                        p.move(to: dialPoint(c, r * (major ? 0.70 : 0.735), a))
                        p.addLine(to: dialPoint(c, r * 0.78, a))
                    }
                }
                .stroke(Color.white.opacity(0.55), lineWidth: max(1, side * 0.006))
                // Wert
                VStack(spacing: 1) {
                    Spacer()
                    Text(snap.hasRank ? "\(snap.elo)" : "–")
                        .font(.system(size: side * 0.15, weight: .regular, design: .serif))
                        .foregroundColor(.white)
                        .minimumScaleFactor(0.5)
                    Text(snap.tier)
                        .font(.system(size: side * 0.055, design: .serif).italic())
                        .foregroundColor(snap.hasRank ? Color(hex: snap.tierColor) : .white.opacity(0.6))
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                    if showStats {
                        Text("Serie \(snap.streak) · \(snap.coins) Coins")
                            .font(.system(size: side * 0.04))
                            .foregroundColor(.white.opacity(0.6))
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                    }
                }
                .padding(.bottom, side * 0.12)
                .frame(width: side * 0.6, height: side)
                // Zeiger
                Path { p in
                    let a = dialAngle(snap.hasRank ? Double(snap.elo) : 0)
                    p.move(to: dialPoint(c, -r * 0.1, a))
                    p.addLine(to: dialPoint(c, r * 0.68, a))
                }
                .stroke(gold, style: StrokeStyle(lineWidth: max(2, side * 0.013), lineCap: .round))
                Circle().fill(gold).frame(width: side * 0.05, height: side * 0.05)
                Circle().fill(ink).frame(width: side * 0.02, height: side * 0.02)
            }
        }
    }
}

struct WatchView: View {
    let snap: LRSnapshot
    var body: some View {
        Group {
            if snap.isOwned("uhr") {
                WatchDial(snap: snap).padding(2)
            } else {
                LockedView(name: "Rang-Uhr", price: snap.prices["uhr"] ?? 300)
            }
        }
        .containerBackground(for: .widget) { LRBackground() }
    }
}

struct WatchWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LiftRankWatch", provider: LRProvider()) { entry in
            WatchView(snap: entry.snap)
        }
        .configurationDisplayName("Rang-Uhr")
        .description("Chronographen-Zifferblatt mit deiner Gesamt-Elo. Im Shop freischalten.")
        .supportedFamilies([.systemSmall, .systemLarge])
    }
}

// MARK: - Wochenringe (Shop-Widget „ringe“)

struct RingsStack: View {
    let rings: [LRRing]
    var body: some View {
        GeometryReader { g in
            let side = min(g.size.width, g.size.height)
            let line = side * 0.095
            ZStack {
                ForEach(0..<rings.count, id: \.self) { i in
                    let d = side - CGFloat(i) * line * 2.5
                    ZStack {
                        Circle().stroke(Color.white.opacity(0.10), lineWidth: line)
                        Circle()
                            .trim(from: 0, to: max(0.001, rings[i].fraction))
                            .stroke(Color(hex: rings[i].color), style: StrokeStyle(lineWidth: line, lineCap: .round))
                            .rotationEffect(.degrees(-90))
                    }
                    .frame(width: max(1, d - line), height: max(1, d - line))
                }
            }
            .frame(width: g.size.width, height: g.size.height)
        }
    }
}

struct RingsView: View {
    @Environment(\.widgetFamily) var family
    let snap: LRSnapshot
    var body: some View {
        Group {
            if !snap.isOwned("ringe") {
                LockedView(name: "Wochenringe", price: snap.prices["ringe"] ?? 150)
            } else if family == .systemMedium {
                HStack(spacing: 16) {
                    RingsStack(rings: snap.rings).frame(width: 118, height: 118)
                    VStack(alignment: .leading, spacing: 9) {
                        Text("Diese Woche")
                            .font(.system(size: 17, weight: .semibold, design: .serif))
                            .foregroundColor(.white)
                        ForEach(0..<snap.rings.count, id: \.self) { i in
                            let r = snap.rings[i]
                            HStack(spacing: 6) {
                                Circle().fill(Color(hex: r.color)).frame(width: 8, height: 8)
                                Text(r.label).font(.caption).foregroundColor(.white.opacity(0.85))
                                Spacer(minLength: 4)
                                Text("\(r.v)/\(r.goal)").font(.caption.weight(.bold)).foregroundColor(.white).monospacedDigit()
                            }
                        }
                    }
                    .frame(maxWidth: .infinity)
                }
            } else {
                RingsStack(rings: snap.rings).padding(4)
            }
        }
        .containerBackground(for: .widget) { LRBackground() }
    }
}

struct RingsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LiftRankRings", provider: LRProvider()) { entry in
            RingsView(snap: entry.snap)
        }
        .configurationDisplayName("Wochenringe")
        .description("Trainings, Arbeitssätze und Login-Tage dieser Woche. Im Shop freischalten.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - Nächstes Ziel (Shop-Widget „ziel“)

struct GoalView: View {
    @Environment(\.widgetFamily) var family
    let snap: LRSnapshot
    var body: some View {
        Group {
            if !snap.isOwned("ziel") {
                LockedView(name: "Nächstes Ziel", price: snap.prices["ziel"] ?? 200)
            } else {
                VStack(alignment: .leading, spacing: family == .systemLarge ? 14 : 7) {
                    Text("Nächstes Ziel")
                        .font(.system(size: 16, weight: .semibold, design: .serif))
                        .foregroundColor(.white)
                    if snap.goals.isEmpty {
                        Text("Nach deinem ersten Training siehst du hier, wo der nächste Aufstieg am nächsten ist.")
                            .font(.caption)
                            .foregroundColor(.white.opacity(0.65))
                        Spacer(minLength: 0)
                    } else {
                        ForEach(0..<min(snap.goals.count, family == .systemLarge ? 3 : 2), id: \.self) { i in
                            row(snap.goals[i])
                        }
                        Spacer(minLength: 0)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
        }
        .containerBackground(for: .widget) { LRBackground() }
    }

    private func row(_ g: LRGoal) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack {
                Text(g.name).font(.caption.weight(.semibold)).foregroundColor(.white).lineLimit(1)
                Spacer(minLength: 6)
                Text("+\(fmtKg(g.delta)) kg").font(.caption.weight(.bold)).foregroundColor(gold).monospacedDigit()
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color.white.opacity(0.12))
                    Capsule().fill(Color(hex: g.color)).frame(width: max(5, geo.size.width * g.progress))
                }
            }
            .frame(height: 5)
            Text("\(g.tier) → \(g.next)").font(.caption2).foregroundColor(.white.opacity(0.6)).lineLimit(1)
        }
    }
}

struct GoalWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LiftRankGoal", provider: LRProvider()) { entry in
            GoalView(snap: entry.snap)
        }
        .configurationDisplayName("Nächstes Ziel")
        .description("Die Übungen, die ihrer nächsten Stufe am nächsten sind. Im Shop freischalten.")
        .supportedFamilies([.systemMedium, .systemLarge])
    }
}

@main
struct LiftRankWidgets: WidgetBundle {
    var body: some Widget {
        RankWidget()
        StepsWidget()
        WatchWidget()
        RingsWidget()
        GoalWidget()
    }
}
