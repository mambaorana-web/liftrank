import Foundation
import UIKit
import Capacitor
import WidgetKit
import LocalAuthentication
import Photos

/// Eigenes Capacitor-Plugin „LiftRankNative“:
///  - setWidgetData: schreibt die Daten für die Home-Bildschirm-Widgets in die App Group und lädt die Widgets neu
///  - setAppIcon / getAppIcon: wechselt das Home-Symbol (Logos aus dem Shop)
///  - getSignature: Ablaufdatum der Signatur (AltStore / kostenlose Apple-ID: 7 Tage) aus embedded.mobileprovision
///  - shareFile: Datei (Backup, CSV, Rangkarte als Bild) über das iOS-Teilen-Menü weitergeben bzw. in „Dateien“ sichern
///  - authenticate: Face ID / Touch ID mit Code als Ausweichweg (Sperre der Fortschrittsfotos)
///  - saveToPhotos: Fortschrittsfoto oder Zeitraffer auf ausdrücklichen Wunsch in die Mediathek sichern (nur Hinzufügen)
///  - openExternal: Link öffnen – bevorzugt in der passenden App (Universal Link, z. B. YouTube Music), sonst in Safari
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
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveToPhotos", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openExternal", returnType: CAPPluginReturnPromise),
    ]

    /// url: https-Link. universalOnly: zuerst nur als Universal Link öffnen (also in der installierten App);
    /// klappt das nicht, zweiter Versuch normal (Safari).
    @objc func openExternal(_ call: CAPPluginCall) {
        guard let raw = call.getString("url"), let url = URL(string: raw) else {
            call.resolve(["opened": false, "viaApp": false])
            return
        }
        let universalOnly = call.getBool("universalOnly") ?? true
        DispatchQueue.main.async {
            let app = UIApplication.shared
            let fallback = {
                app.open(url, options: [:]) { ok in
                    call.resolve(["opened": ok, "viaApp": false])
                }
            }
            if universalOnly {
                app.open(url, options: [.universalLinksOnly: true]) { ok in
                    if ok {
                        call.resolve(["opened": true, "viaApp": true])
                    } else {
                        DispatchQueue.main.async { fallback() }
                    }
                }
            } else {
                fallback()
            }
        }
    }

    /// Face ID / Touch ID, bei Bedarf mit Gerätecode. Bricht der Nutzer ab, wird trotzdem „resolve“ gemeldet.
    @objc func authenticate(_ call: CAPPluginCall) {
        let reason = call.getString("reason") ?? "Fortschrittsfotos anzeigen"
        let context = LAContext()
        var policyError: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &policyError) else {
            call.resolve(["ok": false, "error": "unavailable"])
            return
        }
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { success, error in
            DispatchQueue.main.async {
                if success {
                    call.resolve(["ok": true])
                    return
                }
                var code = "failed"
                if let laError = error as? LAError {
                    switch laError.code {
                    case .userCancel, .appCancel, .systemCancel, .userFallback:
                        code = "cancel"
                    case .biometryNotAvailable, .biometryNotEnrolled, .passcodeNotSet:
                        code = "unavailable"
                    default:
                        code = "failed"
                    }
                }
                call.resolve(["ok": false, "error": code])
            }
        }
    }

    /// base64: Inhalt, kind: "image" oder "video", name: Dateiname (Endung bestimmt den Typ beim Video).
    @objc func saveToPhotos(_ call: CAPPluginCall) {
        guard let b64 = call.getString("base64"), let data = Data(base64Encoded: b64) else {
            call.reject("base64 fehlt")
            return
        }
        let kind = call.getString("kind") ?? "image"
        let rawName = call.getString("name") ?? (kind == "video" ? "liftrank.mp4" : "liftrank.jpg")
        let name = rawName.replacingOccurrences(of: "/", with: "-")

        // Videos braucht PhotoKit als Datei; Bilder gehen direkt als Daten
        let tempURL: URL?
        if kind == "video" {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            do {
                try data.write(to: url, options: .atomic)
            } catch {
                call.resolve(["saved": false, "error": "write"])
                return
            }
            tempURL = url
        } else {
            tempURL = nil
        }

        let save: () -> Void = {
            PHPhotoLibrary.shared().performChanges({
                if let url = tempURL {
                    _ = PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url)
                } else {
                    let request = PHAssetCreationRequest.forAsset()
                    let options = PHAssetResourceCreationOptions()
                    options.originalFilename = name
                    request.addResource(with: .photo, data: data, options: options)
                }
            }, completionHandler: { success, error in
                if let url = tempURL { try? FileManager.default.removeItem(at: url) }
                DispatchQueue.main.async {
                    if success {
                        call.resolve(["saved": true])
                    } else {
                        call.resolve(["saved": false, "error": error?.localizedDescription ?? "failed"])
                    }
                }
            })
        }

        if #available(iOS 14, *) {
            PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
                if status == .authorized || status == .limited {
                    save()
                } else {
                    if let url = tempURL { try? FileManager.default.removeItem(at: url) }
                    DispatchQueue.main.async { call.resolve(["saved": false, "error": "denied"]) }
                }
            }
        } else {
            PHPhotoLibrary.requestAuthorization { status in
                if status == .authorized {
                    save()
                } else {
                    if let url = tempURL { try? FileManager.default.removeItem(at: url) }
                    DispatchQueue.main.async { call.resolve(["saved": false, "error": "denied"]) }
                }
            }
        }
    }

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

    /// name = nil oder "" → Standard-Symbol (Klassik).
    /// iOS wechselt das Symbol nur, wenn die App im Vordergrund aktiv ist – sonst wird bis zum Aktivwerden gewartet.
    @objc func setAppIcon(_ call: CAPPluginCall) {
        let requested = call.getString("name")
        let target: String? = (requested == nil || requested!.isEmpty) ? nil : requested
        DispatchQueue.main.async {
            let run: () -> Void = {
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
            if UIApplication.shared.applicationState == .active {
                run()
            } else {
                var token: NSObjectProtocol?
                token = NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
                    if let t = token { NotificationCenter.default.removeObserver(t) }
                    token = nil
                    run()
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
