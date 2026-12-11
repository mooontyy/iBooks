import Capacitor
import UIKit

/// Native bridge for iOS alternate app icons. Switching here changes the
/// icon on the iPhone Home Screen itself (UIApplication alternate icons),
/// not just a picture inside the app. The two alternates are registered
/// in Assets.xcassets (AppIconOrange/Cream.appiconset) and in
/// Info.plist under CFBundleIcons > CFBundleAlternateIcons; passing nil
/// restores the primary white icon.
@objc(AppIconPlugin)
public class AppIconPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppIconPlugin"
    public let jsName = "AppIcon"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setIcon", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getIcon", returnType: CAPPluginReturnPromise)
    ]

    private let alternateNames: Set<String> = [
        "AppIconOrange", "AppIconCream"
    ]

    @objc func getIcon(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve([
                "iconName": UIApplication.shared.alternateIconName ?? NSNull(),
                "supported": UIApplication.shared.supportsAlternateIcons
            ])
        }
    }

    @objc func setIcon(_ call: CAPPluginCall) {
        // nil (JS null) means "back to the primary white icon".
        let name = call.getString("iconName")
        if let name = name, !alternateNames.contains(name) {
            call.reject("Unknown app icon: \(name)")
            return
        }
        DispatchQueue.main.async {
            guard UIApplication.shared.supportsAlternateIcons else {
                call.reject("Alternate app icons are not supported on this device")
                return
            }
            if UIApplication.shared.alternateIconName == name {
                call.resolve(["iconName": name ?? NSNull()])
                return
            }
            UIApplication.shared.setAlternateIconName(name) { error in
                if let error = error {
                    call.reject(error.localizedDescription)
                } else {
                    call.resolve(["iconName": name ?? NSNull()])
                }
            }
        }
    }
}
