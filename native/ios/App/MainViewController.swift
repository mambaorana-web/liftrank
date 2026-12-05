import UIKit
import Capacitor

/// Sicherheitsnetz: Das eigene Plugin wird normalerweise über die packageClassList in capacitor.config.json
/// beim Start registriert (siehe scripts/native-setup.mjs). Fehlt es dort, wird es hier nachgemeldet –
/// erreichbar ist es dann über die rohe Brücke (src/native/bridge.ts, Fallback ohne PluginHeader).
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        if bridge?.plugin(withName: "LiftRankNative") == nil {
            bridge?.registerPluginInstance(LiftRankNativePlugin())
        }
    }
}
