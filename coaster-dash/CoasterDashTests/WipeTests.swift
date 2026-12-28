import Combine
import SwiftUI
import XCTest
@testable import CoasterDash

/// The spikes that sweep between screens once got stuck part of the way across on a real iPad.
@MainActor
final class WipeTests: XCTestCase {
    private final class Box { @Published var covering = false }

    private var window: UIWindow!

    override func tearDown() async throws { window?.isHidden = true }

    private func wait(_ seconds: Double) async throws { try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000)) }

    /// How much of the screen isn't blue, in a hundred places along it.
    private func covered() throws -> Int {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.preferredRange = .standard
        let picture = try XCTUnwrap(UIGraphicsImageRenderer(size: window.bounds.size, format: format).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
        }.cgImage)
        let data = try XCTUnwrap(picture.dataProvider?.data) as Data
        return (0..<100).filter { place in
            let start = (picture.height / 2 + 30) * picture.bytesPerRow + place * picture.width / 100 * 4
            let ends = [Int(data[start]), Int(data[start + 2])]
            return !(ends.max()! > 200 && ends.min()! < 30)
        }.count
    }

    func testTheSpikesNeverStay() async throws {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        let box = Box(), wipe = SpikeWipeView(box.$covering)
        window = UIWindow(windowScene: scene)
        window.frame = CGRect(x: 0, y: 0, width: 1180, height: 820)
        let page = UIViewController()
        page.view.backgroundColor = UIColor(red: 0, green: 0, blue: 1, alpha: 1)
        window.rootViewController = page
        window.makeKeyAndVisible()
        wipe.frame = page.view.bounds
        wipe.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        page.view.addSubview(wipe)
        try await wait(0.5)
        XCTAssertEqual(try covered(), 0)

        // Normally, cut short, and with hardly any time in between.
        for (cover, gap) in [(0.42, 1.0), (0.42, 0.05), (0.42, 0.2), (0.1, 0.0), (0.02, 0.1), (0.42, 1.0)] {
            box.covering = true
            XCTAssertFalse(wipe.isClear)
            try await wait(cover)
            if cover > 0.4 { XCTAssertEqual(try covered(), 100) }
            box.covering = false
            XCTAssertTrue(wipe.isClear, "Taps get through at once")
            try await wait(gap)
        }
        XCTAssertEqual(try covered(), 0)

        // Even if the movement is lost altogether, and the screen changes size, nothing is left in the way.
        box.covering = true
        wipe.layer.sublayers?.forEach { $0.removeAllAnimations() }
        try await wait(0.1)
        XCTAssertEqual(try covered(), 100)
        window.frame.size = CGSize(width: 820, height: 1180)
        try await wait(0.1)
        XCTAssertEqual(try covered(), 100)
        box.covering = false
        wipe.layer.sublayers?.forEach { $0.removeAllAnimations() }
        // The next picture of the screen can be a little late on a busy Mac.
        for _ in 0..<10 where try covered() > 0 { try await wait(0.1) }
        XCTAssertEqual(try covered(), 0)
    }
}
