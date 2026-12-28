import SpriteKit
import XCTest
@testable import CoasterDash

/// Everything has to glide evenly from frame to frame. Uneven steps look like a low frame rate, even without one.
@MainActor
final class SmoothTests: XCTestCase {
    private var folder: URL!

    override func setUp() async throws { folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDown() async throws { try? FileManager.default.removeItem(at: folder) }

    /// Rides a track as the screen would show it, and notes where things are in each frame, in points.
    /// `wobble` is how far out the system's clock is, in seconds.
    private func film(_ level: Level, wobble: Double, seconds: Double) throws -> (track: [CGFloat], cart: [CGFloat], slowest: Double) {
        let store = LevelStore(folder: folder)
        try store.save(level, to: .track1)
        let settings = UserDefaults(suiteName: "smooth-\(UUID())")!
        settings.set(Slot.track1.rawValue, forKey: "slot")
        settings.set(true, forKey: "muted")
        let model = GameModel(store: store, settings: settings, everything: true), scene = model.scene
        scene.size = CGSize(width: 1180, height: 820)
        let world = try XCTUnwrap(scene.children.first { $0.children.contains { $0 is CartNode } })
        let cart = try XCTUnwrap(world.children.compactMap { $0 as? CartNode }.max { $0.zPosition < $1.zPosition })
        model.play()
        var track: [CGFloat] = [], height: [CGFloat] = [], costs: [Double] = []
        for frame in 0..<Int(seconds * 60) {
            let late = wobble * [0, 1, -0.6, 0.3, -1, 0.8, -0.2][frame % 7], start = CACurrentMediaTime()
            scene.update(5000 + Double(frame) / 60 + late)
            costs.append(CACurrentMediaTime() - start)
            track.append(world.position.x)
            height.append(scene.convert(cart.position, from: world).y)
        }
        return (track, height, costs.sorted()[costs.count * 95 / 100])
    }

    /// How many frames moved by a different amount from the frames either side.
    private func bumps(_ places: [CGFloat], over limit: CGFloat) -> Int {
        let steps: [CGFloat] = zip(places, places.dropFirst()).map { $1 - $0 }
        var count = 0
        for i in 1..<steps.count - 1 {
            let around: CGFloat = (steps[i - 1] + steps[i + 1]) / 2
            if abs(steps[i] - around) > limit { count += 1 }
        }
        return count
    }

    func testTheRideMovesEvenly() throws {
        var level = Level()
        // Long flights, one after another, then a stretch of flat.
        for column in stride(from: 12, to: 60, by: 8) { level.paint(.jumpPad, column, 2) }
        for wobble in [0, 0.0015] {
            let film = try film(level, wobble: wobble, seconds: 14)
            print("SMOOTH wobble \(wobble): track \(bumps(film.track, over: 0.12)) cart \(bumps(film.cart, over: 1)) of \(film.track.count), slowest \(film.slowest * 1000) ms")
            XCTAssertLessThan(bumps(film.track, over: 0.12), 10, "The track judders")
            // Taking off and landing are real bumps: two or three frames for each.
            XCTAssertLessThan(bumps(film.cart, over: 1), 45, "The cart judders")
        }
    }

    func testFrameClockEvensOutSmallWobbles() {
        var clock = FrameClock()
        _ = clock.step(to: 10)
        XCTAssertEqual(clock.step(to: 10 + 0.0182), 1.0 / 60)
        XCTAssertEqual(clock.step(to: 10 + 0.0332), 1.0 / 60, "Late, then early")
        XCTAssertEqual(clock.step(to: 10 + 0.0667), 2.0 / 60, "A missed frame")
        XCTAssertEqual(clock.step(to: 10 + 0.0667 + 0.0085), 0.0085, accuracy: 0.0001, "A faster screen")
        XCTAssertEqual(clock.step(to: 20), 0.05, "Back from another app")
    }
}
