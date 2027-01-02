import UIKit
import AVFoundation
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Bonnie's voice: tell iOS this app plays sound, so the web view's audio is heard
        // and the iPad's silent switch or Control Centre mute doesn't silence her.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)
        try? AVAudioSession.sharedInstance().setActive(true)
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration",
                                          sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }
}

// MARK: - The silent switch and the background music
//
// iOS gives an app one sound setting at a time. The app starts on .playback (above), which ignores the silent switch, so
// Bonnie is always heard where she's needed. The music screens (the Clubhouse and the maps) ask for .ambient instead: it
// follows the silent switch and lets a parent's own music or podcast carry on. Every other screen asks for .playback again.
// The game side is js/meadow-music.js (setMode).

@objc(MeadowAudioPlugin)
public class MeadowAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MeadowAudioPlugin"
    public let jsName = "MeadowAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setMode", returnType: CAPPluginReturnPromise)
    ]

    @objc func setMode(_ call: CAPPluginCall) {
        let ambient = call.getString("mode") == "ambient"
        let session = AVAudioSession.sharedInstance()
        let category: AVAudioSession.Category = ambient ? .ambient : .playback
        if session.category == category { call.resolve(["mode": ambient ? "ambient" : "playback"]); return }
        do {
            try session.setCategory(category, mode: .default)
            try session.setActive(true)
            call.resolve(["mode": ambient ? "ambient" : "playback"])
        } catch {
            call.reject(error.localizedDescription)
        }
    }
}

// MARK: - The full game (in-app purchase)
//
// The free app has a taster. One purchase (below) opens every world. This is the App Store side;
// the game side is "THE FULL GAME" in js/meadow-core.js. It uses Apple's StoreKit directly, so
// nothing about the family is sent to anyone but Apple.

import StoreKit

/// The app's screen: the usual Capacitor web view, plus the MeadowStore and MeadowAudio plugins.
class MeadowViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MeadowStorePlugin())
        bridge?.registerPluginInstance(MeadowAudioPlugin())
        // Feel like an app, not a web page: no rubber-band bounce at the top and bottom, and no pinch zoom.
        webView?.scrollView.bounces = false
        webView?.scrollView.alwaysBounceVertical = false
        webView?.scrollView.pinchGestureRecognizer?.isEnabled = false
        // Locked, cover shut or app put away: stop Bonnie talking at once (the web page does this too; this is the belt to its braces).
        for name in [UIApplication.willResignActiveNotification, UIApplication.didEnterBackgroundNotification] {
            NotificationCenter.default.addObserver(self, selector: #selector(hushBonnie), name: name, object: nil)
        }
    }

    @objc private func hushBonnie() {
        webView?.evaluateJavaScript("window.BonnieVoice && BonnieVoice.sleep && BonnieVoice.sleep(); window.MeadowMusic && MeadowMusic.sleep(); if (window.speechSynthesis) speechSynthesis.cancel();", completionHandler: nil)
    }
}

@objc(MeadowStorePlugin)
public class MeadowStorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MeadowStorePlugin"
    public let jsName = "MeadowStore"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "buy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise)
    ]

    /// The product's ID. It must match the one made in App Store Connect (and in Meadow.storekit).
    static let productId = "uk.co.holmeshouse.meadow.fullgame"

    private var updates: Task<Void, Never>?

    /// Purchases that finish later (Ask to Buy approved, a refund, another device) arrive here.
    override public func load() {
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let transaction) = result { await transaction.finish() }
                guard let self = self else { return }
                self.notifyListeners("changed", data: ["owned": await self.owned()])
            }
        }
    }

    deinit { updates?.cancel() }

    /// Testing only: a build run from Xcode opens the full game without a purchase. "#if DEBUG" leaves this out of every
    /// Release build, and TestFlight and App Store builds are always Release. To test the pay gate itself, tick
    /// "-MeadowPayGate YES" in Xcode: Product > Scheme > Edit Scheme > Run > Arguments.
    private func owned() async -> Bool {
        #if DEBUG
        if !UserDefaults.standard.bool(forKey: "MeadowPayGate") { return true }
        #endif
        for await result in Transaction.currentEntitlements {
            if case .verified(let transaction) = result,
               transaction.productID == Self.productId,
               transaction.revocationDate == nil {
                return true
            }
        }
        return false
    }

    private func product() async -> Product? {
        return try? await Product.products(for: [Self.productId]).first
    }

    @objc func status(_ call: CAPPluginCall) {
        Task {
            let item = await product()
            call.resolve(["owned": await owned(), "available": item != nil, "price": item?.displayPrice ?? ""])
        }
    }

    @objc func buy(_ call: CAPPluginCall) {
        Task {
            guard let item = await product() else { call.reject("The App Store can't be reached"); return }
            do {
                switch try await item.purchase() {
                case .success(let result):
                    if case .verified(let transaction) = result { await transaction.finish() }
                    call.resolve(["owned": await owned()])
                case .pending:
                    call.resolve(["owned": false, "pending": true])
                case .userCancelled:
                    call.resolve(["owned": await owned(), "cancelled": true])
                @unknown default:
                    call.resolve(["owned": await owned()])
                }
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func restore(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                call.resolve(["owned": await owned()])
            } catch StoreKitError.userCancelled {
                call.resolve(["owned": await owned(), "cancelled": true])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }
}
