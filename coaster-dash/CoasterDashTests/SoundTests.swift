import AVFoundation
import XCTest
@testable import CoasterDash

/// Listens to what really comes out of the engine.
@MainActor
final class SoundTests: XCTestCase {
    private final class Ear: @unchecked Sendable {
        private let lock = NSLock()
        private var loudest: Float = 0
        func hear(_ buffer: AVAudioPCMBuffer) {
            let samples = UnsafeBufferPointer(start: buffer.floatChannelData![0], count: Int(buffer.frameLength))
            let peak = samples.reduce(0) { max($0, abs($1)) }
            lock.lock(); loudest = max(loudest, peak); lock.unlock()
        }
        func take() -> Float { lock.lock(); defer { loudest = 0; lock.unlock() }; return loudest }
    }

    private var ear = Ear()

    private func listen(to sound: SoundEngine) {
        let ear = Ear()
        self.ear = ear
        sound.engine.mainMixerNode.removeTap(onBus: 0)
        sound.engine.mainMixerNode.installTap(onBus: 0, bufferSize: 1024, format: nil) { buffer, _ in ear.hear(buffer) }
    }

    /// The loudest thing heard in the moment after doing something.
    private func after(_ seconds: Double = 0.9, _ act: () -> Void) async throws -> Float {
        try await Task.sleep(nanoseconds: 300_000_000)
        _ = ear.take()
        act()
        try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
        return ear.take()
    }

    /// Every one of the twelve players has a turn, and the sound studio's, and the ones that go round.
    private func check(_ sound: SoundEngine, _ when: String) async throws {
        listen(to: sound)
        for go in 1...3 {
            let loudest = try await after { sound.hear(.jump) }
            XCTAssertGreaterThan(loudest, 0.05, "Studio, go \(go), \(when)")
        }
        for go in 1...13 {
            let loudest = try await after(0.4) { sound.play(.jump) }
            XCTAssertGreaterThan(loudest, 0.05, "Effect \(go), \(when)")
        }
        let loudest = try await after { sound.repeat(.stomp, true) }
        XCTAssertGreaterThan(loudest, 0.02, "Going round, \(when)")
        sound.repeat(.stomp, false)
    }

    func testSoundsStillPlayAfterRecording() async throws {
        let sound = SoundEngine()
        try await check(sound, "at first")
        for time in 1...2 {
            try sound.listen()
            // Nothing may start the engine while the microphone is in use.
            sound.play(.tap)
            XCTAssertFalse(sound.engine.isRunning)
            try await Task.sleep(nanoseconds: 500_000_000)
            sound.stopListening()
            try await check(sound, "after recording \(time)")
        }
    }

    func testSoundsAndMusicComeBackAfterAnInterruption() async throws {
        let sound = SoundEngine()
        listen(to: sound)
        sound.music.play(.park)
        for _ in 0..<150 where ear.take() < 0.02 { try await Task.sleep(nanoseconds: 100_000_000) }
        let before = try await after {}
        XCTAssertGreaterThan(before, 0.02, "Music")
        // What a call or an alarm does.
        sound.engine.stop()
        let silent = try await after {}
        XCTAssertLessThan(silent, 0.001)
        sound.play(.tap)
        let back = try await after(1.5) {}
        XCTAssertGreaterThan(back, 0.02, "Music again")
        sound.music.stop()
        try await check(sound, "after an interruption")
    }
}
