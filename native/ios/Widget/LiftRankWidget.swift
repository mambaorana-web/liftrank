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

    static let sample = LRSnapshot(hasRank: true, elo: 1240, tier: "Gold II", progress: 0.6, streak: 12, coins: 340, steps: 7421, goal: 10000)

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

struct LREntry: TimelineEntry {
    let date: Date
    let snap: LRSnapshot
}

struct LRProvider: TimelineProvider {
    func placeholder(in context: Context) -> LREntry { LREntry(date: Date(), snap: .sample) }

    func getSnapshot(in context: Context, completion: @escaping (LREntry) -> Void) {
        completion(LREntry(date: Date(), snap: context.isPreview ? .sample : .load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<LREntry>) -> Void) {
        let entry = LREntry(date: Date(), snap: .load())
        completion(Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(15 * 60))))
    }
}

// MARK: - Look

private let gold = Color(red: 0.90, green: 0.76, blue: 0.48)
private let ink = Color(red: 0.043, green: 0.055, blue: 0.133)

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
                Text("RANG").font(.caption2.weight(.semibold)).foregroundColor(.white.opacity(0.6))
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

@main
struct LiftRankWidgets: WidgetBundle {
    var body: some Widget {
        RankWidget()
        StepsWidget()
    }
}
