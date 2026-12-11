import Capacitor
import UIKit

/// Bridge view controller (set as the custom class in Main.storyboard).
/// Registers the app-local AppIcon plugin so JavaScript can reach it via
/// Capacitor.registerPlugin("AppIcon").
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppIconPlugin())
    }
}
