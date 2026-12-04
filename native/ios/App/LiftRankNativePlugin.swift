import Foundation
import UIKit
import Capacitor
import WidgetKit

/// Eigenes Capacitor-Plugin „LiftRankNative“:
///  - setWidgetData: schreibt die Daten für die Home-Bildschirm-Widgets in die App Group und lädt die Widgets neu
///  - setAppIcon / getAppIcon: wechselt das Home-Symbol (Logos aus dem Shop)
@objc(LiftRankNativePlugin)
public class LiftRankNativePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiftRankNativePlugin"
    public let jsName = "LiftRankNative"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setWidgetData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setAppIcon", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getAppIcon", returnType: CAPPluginReturnPromise),
    ]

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
