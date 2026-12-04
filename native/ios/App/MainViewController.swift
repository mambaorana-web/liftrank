import UIKit
import Capacitor

/// Meldet das eigene Plugin bei Capacitor an (lokale Plugins werden nicht automatisch gefunden).
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(LiftRankNativePlugin())
    }
}
