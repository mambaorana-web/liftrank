import Foundation

/// Gemeinsam genutzt von App und Widget: wo die Widget-Daten liegen.
/// Bei AltStore wird die App-Group-Kennung angepasst (Team-ID angehängt) und in Info.plist unter ALTAppGroups eingetragen –
/// deshalb wird sie von dort gelesen. Mit eigenem Entwickler-Account gilt der Standardwert.
enum LRShared {
    static let defaultGroup = "group.de.liftrank.app"
    static let key = "widgetData"

    static var groupID: String {
        if let list = Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String], let first = list.first, !first.isEmpty {
            return first
        }
        return defaultGroup
    }

    static var defaults: UserDefaults? { UserDefaults(suiteName: groupID) }
}
