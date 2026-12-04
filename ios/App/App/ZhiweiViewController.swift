import UIKit
import Capacitor

// Both the scene delegate and storyboard must use this controller.
class ZhiweiViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ZhiweiIOSInfoPlugin())
        webView?.allowsBackForwardNavigationGestures = true
    }
}

@objc(ZhiweiIOSInfoPlugin)
public class ZhiweiIOSInfoPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ZhiweiIOSInfoPlugin"
    public let jsName = "ZhiweiUpdate"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getInfo", returnType: CAPPluginReturnPromise)
    ]

    @objc func getInfo(_ call: CAPPluginCall) {
        call.resolve([
            "versionCode": Int(Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "0") ?? 0,
            "versionName": Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
        ])
    }
}
