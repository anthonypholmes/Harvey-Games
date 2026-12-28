#if STORE
import SwiftUI
import XCTest
@testable import CoasterDash

/// Takes the App Store screenshots, 2752 by 2064. Skipped unless TEST_RUNNER_STORE_PICTURES is a folder. Any iPad
/// simulator will do. The rides are filmed as they go, so each has a few to choose from.
@MainActor
final class StorePictures: XCTestCase {
    private var folder: URL!, window: UIWindow!, out: URL!, model: GameModel!

    override func setUp() async throws {
        guard let path = ProcessInfo.processInfo.environment["STORE_PICTURES"] else { throw XCTSkip("Only when asked") }
        out = URL(fileURLWithPath: path)
        folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    }

    override func tearDown() async throws {
        window?.isHidden = true
        if let folder { try? FileManager.default.removeItem(at: folder) }
    }

    private func wait(_ seconds: Double) async throws { try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000)) }

    private func arrive() async throws {
        for _ in 0..<100 where model.wiping { try await wait(0.1) }
        try await wait(0.8)
    }

    /// The game with this on, on this track.
    private func open(_ level: Level?, _ errand: GameModel.Mode = .build, wearing: String = #""cart":"classic""#) async throws {
        window?.isHidden = true
        try? FileManager.default.removeItem(at: folder)
        let store = LevelStore(folder: folder), settings = UserDefaults(suiteName: UUID().uuidString)!
        settings.set(true, forKey: "muted")
        settings.set(true, forKey: "seenGuide")
        if let level { try store.save(level, to: .track1) }
        else { try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true) }
        try #"{"stars":64,"owned":["cart/racer","cart/dino","cart/rocket","cart/melon","hat/wizard","hat/party","hat/pirate","face/shades","face/silly","trail/rainbow","trail/stars"],"wearing":{\#(wearing)},"found":{},"names":{"track1":"Zoom Mountain"}}"#
            .write(to: folder.appendingPathComponent("garage.json"), atomically: true, encoding: .utf8)
        model = GameModel(store: store, settings: settings, everything: true)
        window = UIWindow(windowScene: try XCTUnwrap(UIApplication.shared.connectedScenes.first as? UIWindowScene))
        window.frame = CGRect(x: 0, y: 0, width: 1376, height: 1032)
        window.rootViewController = UIHostingController(rootView: RootView(model: model))
        window.makeKeyAndVisible()
        try await wait(1.5)
        guard level != nil else { return }
        model.openTracks(errand)
        try await arrive()
        model.start(.track1)
        for _ in 0..<100 where model.wiping || model.place != .game { try await wait(0.02) }
    }

    private func grab() -> UIImage { UIGraphicsImageRenderer(bounds: window.bounds).image { _ in window.drawHierarchy(in: window.bounds, afterScreenUpdates: true) } }

    private func save(_ name: String, _ words: String, full: Bool = false, _ picture: UIImage) throws {
        let page = Framed(words: words, full: full, picture: picture).frame(width: 1376, height: 1032)
        let host = UIHostingController(rootView: page), frame = UIWindow(windowScene: window.windowScene!)
        frame.frame = window.frame
        frame.rootViewController = host
        frame.isHidden = false
        frame.layoutIfNeeded()
        let format = UIGraphicsImageRendererFormat()
        format.scale = 2
        format.opaque = true
        format.preferredRange = .standard
        let image = UIGraphicsImageRenderer(bounds: frame.bounds, format: format).image { _ in frame.drawHierarchy(in: frame.bounds, afterScreenUpdates: true) }
        frame.isHidden = true
        XCTAssertEqual(image.size.width * image.scale, 2752)
        XCTAssertEqual(image.size.height * image.scale, 2064)
        try XCTUnwrap(image.jpegData(compressionQuality: 0.92)).write(to: out.appendingPathComponent(name + ".jpg"))
    }

    /// Several moments of a ride, taken first and framed afterwards so that framing doesn't hold it up.
    private func film(_ name: String, _ words: String, full: Bool = false, from: Double, every: Double, count: Int, during: (Int) -> Void = { _ in }) async throws {
        try await wait(from)
        var pictures: [UIImage] = []
        for i in 0..<count {
            during(i)
            pictures.append(grab())
            try await wait(every)
        }
        for (i, picture) in pictures.enumerated() { try save("\(name)-\(i)", words, full: full, picture) }
    }

    private var hills: Level {
        var track = Level(theme: .park)
        track.paint(.loop, 9, 2)
        for x in 14...20 { track.paint(.block, x, 2) }
        for x in 15...19 { track.paint(.block, x, 3) }
        for (x, y) in [(13, 2), (14, 3), (15, 4)] { track.paint(.rampUp, x, y) }
        for (x, y) in [(19, 4), (20, 3), (21, 2)] { track.paint(.rampDown, x, y) }
        for x in 16...18 { track.paint(.block, x, 4) }
        for (x, y) in [(9, 5), (16, 6), (17, 6), (18, 6)] { track.paint(.star, x, y) }
        track.decorate(4, 6, 2)
        track.decorate(6, 11, 2)
        return track
    }

    func test1Build() async throws {
        try await open(hills)
        try await wait(1)
        try save("1-build", "Build Your Own Roller Coaster", grab())
    }

    func test2Ride() async throws {
        var track = Level(theme: .park)
        track.paint(.loop, 14, 2)
        track.paint(.loop, 20, 2)
        for (x, y) in [(10, 2), (11, 2), (12, 4), (14, 5), (16, 4), (20, 5), (24, 2), (25, 2), (26, 2)] { track.paint(.star, x, y) }
        try await open(track, .ride)
        try await film("2-ride", "Then Ride It!", from: 2.7, every: 0.03, count: 12)
    }

    func test3Bird() async throws {
        var track = Level(theme: .jungle)
        track.paint(.bird, 9, 2)
        for (x, y) in [(14, 6), (15, 7), (16, 7), (17, 6), (22, 5), (23, 6), (24, 6), (28, 7), (29, 7)] { track.paint(.star, x, y) }
        for x in [20, 21, 26, 27] { track.paint(.spikes, x, 2) }
        try await open(track, .ride, wearing: #""hat":"wizard""#)
        for _ in 0..<200 where !model.flying { try await wait(0.03) }
        try await film("3-bird", "Turn Into a Bird and Fly", full: true, from: 0.2, every: 0.15, count: 8) { [self] i in
            if i % 4 == 0 { model.scene.tapToJump() } else if i % 4 == 2 { model.scene.letGo() }
        }
    }

    func test4Stunts() async throws {
        var track = Level(theme: .neon)
        track.paint(.warpOrange, 6, 2)
        track.paint(.warpOrange, 10, 6)
        track.paint(.bird, 14, 2)
        for x in 18...22 { track.paint(.air, x, 0); track.paint(.lift, x, 1) }
        track.paint(.cannon, 25, 2)
        for (x, y) in [(8, 4), (12, 6), (15, 5), (16, 5), (20, 4), (26, 5)] { track.paint(.star, x, y) }
        try await open(track, wearing: #""cart":"racer""#)
        model.palette = .stunts
        try await wait(1)
        try save("4-stunts", "Portals, Birds, Lifts and Cannons", full: true, grab())
    }

    func test5Surprises() async throws {
        var track = Level(theme: .jungle)
        track.paint(.dino, 7, 2)
        track.paint(.ducks, 16, 2)
        for x in 10...13 { track.paint(.star, x, 2) }
        for (x, id) in [(9, 1), (14, 7), (20, 1), (24, 7)] { track.decorate(id, x, 2) }
        try await open(track, .ride, wearing: #""hat":"party","face":"silly""#)
        try await film("5-surprises", "Hide Silly Surprises", full: true, from: 0.6, every: 0.25, count: 8)
    }

    func test6Space() async throws {
        try await open(StarterLevels.gravityTrick, .ride, wearing: #""cart":"rocket""#)
        try await film("6-space", "Go Upside Down in Space", full: false, from: 0.6, every: 0.25, count: 9)
    }

    func test7Garage() async throws {
        try await open(nil, wearing: #""cart":"dino","hat":"wizard","face":"shades","trail":"rainbow""#)
        model.openGarage()
        try await arrive()
        try save("7-garage", "Dress Up Your Cart", grab())
    }

    func test8Studio() async throws {
        try await open(nil)
        model.openStudio()
        try await arrive()
        try save("8-studio", "Record Your Own Sound Effects", grab())
    }
}

/// A picture of the game, with a few words over it.
private struct Framed: View {
    let words: String, full: Bool, picture: UIImage

    var body: some View {
        ZStack {
            Backdrop()
            VStack(spacing: 22) {
                VStack(spacing: 6) {
                    Text(words).font(.system(size: 62, weight: .black, design: .rounded)).foregroundStyle(Color.ink)
                    if full { Text("In the Full Game").font(.chunky(24)).foregroundStyle(Color.ink).padding(.horizontal, 18).padding(.vertical, 5).background(Capsule().fill(Color.sun)) }
                }
                .frame(height: 122)
                Image(uiImage: picture).resizable().aspectRatio(contentMode: .fit).frame(height: 820)
                    .clipShape(RoundedRectangle(cornerRadius: 34))
                    .overlay(RoundedRectangle(cornerRadius: 34).stroke(Color.ink, lineWidth: 12))
            }
            .padding(.top, 14)
        }
    }
}
#endif
