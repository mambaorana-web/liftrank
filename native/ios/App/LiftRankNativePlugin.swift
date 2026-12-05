import Foundation
import UIKit
import Capacitor
import WidgetKit

/// Eigenes Capacitor-Plugin „LiftRankNative“:
///  - setWidgetData: schreibt die Daten für die Home-Bildschirm-Widgets in die App Group und lädt die Widgets neu
///  - setAppIcon / getAppIcon: wechselt das Home-Symbol (Logos aus dem Shop)
///  - getSignature: Ablaufdatum der Signatur (AltStore / kostenlose Apple-ID: 7 Tage) aus embedded.mobileprovision
///  - shareFile: Datei (Backup, CSV, Rangkarte als Bild) über das iOS-Teilen-Menü weitergeben bzw. in „Dateien“ sichern
@objc(LiftRankNativePlugin)
public class LiftRankNativePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiftRankNativePlugin"
    public let jsName = "LiftRankNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setWidgetData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setAppIcon", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getAppIcon", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getSignature", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareFile", returnType: CAPPluginReturnPromise),
    ]

    /// Liest das Provisioning-Profil der App. Es ist eine signierte CMS-Datei, in der die Eigenschaften als
    /// Klartext-Plist stehen – deshalb reicht es, den Bereich von "<?xml" bis "</plist>" herauszuschneiden.
    @objc func getSignature(_ call: CAPPluginCall) {
        guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
              let data = try? Data(contentsOf: url),
              let text = String(data: data, encoding: .isoLatin1),
              let start = text.range(of: "<?xml"),
              let end = text.range(of: "</plist>", range: start.upperBound..<text.endIndex) else {
            call.resolve(["expires": NSNull()])
            return
        }
        let plistText = String(text[start.lowerBound..<end.upperBound])
        guard let plistData = plistText.data(using: .isoLatin1),
              let dict = (try? PropertyListSerialization.propertyList(from: plistData, options: [], format: nil)) as? [String: Any],
              let expires = dict["ExpirationDate"] as? Date else {
            call.resolve(["expires": NSNull()])
            return
        }
        var out: [String: Any] = ["expires": expires.timeIntervalSince1970 * 1000]
        if let created = dict["CreationDate"] as? Date { out["created"] = created.timeIntervalSince1970 * 1000 }
        call.resolve(out)
    }

    /// name: Dateiname, base64: Inhalt. Öffnet das Teilen-Menü (Bild sichern, Nachrichten, Instagram, In „Dateien“ sichern …).
    @objc func shareFile(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), let b64 = call.getString("base64"), let data = Data(base64Encoded: b64) else {
            call.reject("name/base64 fehlt")
            return
        }
        let safe = name.replacingOccurrences(of: "/", with: "-")
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(safe)
        do {
            try data.write(to: url, options: .atomic)
        } catch {
            call.reject("Datei konnte nicht geschrieben werden")
            return
        }
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else {
                call.reject("Keine Ansicht")
                return
            }
            var items: [Any] = [url]
            if name.lowercased().hasSuffix(".png"), let img = UIImage(data: data) { items = [img] }
            let avc = UIActivityViewController(activityItems: items, applicationActivities: nil)
            if let pop = avc.popoverPresentationController {
                pop.sourceView = vc.view
                pop.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.maxY - 80, width: 1, height: 1)
            }
            avc.completionWithItemsHandler = { _, completed, _, _ in
                call.resolve(["completed": completed])
            }
            vc.present(avc, animated: true)
        }
    }

    @objc func setWidgetData(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else {
            call.reject("json fehlt")
            return
        }
        guard let defaults = LRShared.defaults else {
            call.reject("App Group nicht verfügbar")
            return
        }
        defaults.set(json, forKey: LRShared.key)
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        call.resolve(["ok": true])
    }

    /// name = nil oder "" → Standard-Symbol (Klassik)
    @objc func setAppIcon(_ call: CAPPluginCall) {
        let requested = call.getString("name")
        let target: String? = (requested == nil || requested!.isEmpty) ? nil : requested
        DispatchQueue.main.async {
            let app = UIApplication.shared
            guard app.supportsAlternateIcons else {
                call.resolve(["changed": false, "reason": "nicht unterstützt"])
                return
            }
            if app.alternateIconName == target {
                call.resolve(["changed": false])
                return
            }
            app.setAlternateIconName(target) { error in
                if let error = error {
                    call.reject(error.localizedDescription)
                } else {
                    call.resolve(["changed": true])
                }
            }
        }
    }

    @objc func getAppIcon(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["name": UIApplication.shared.alternateIconName ?? ""])
        }
    }
}
