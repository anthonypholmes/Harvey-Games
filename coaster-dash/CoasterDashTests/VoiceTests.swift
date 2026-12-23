import AVFoundation
import XCTest
@testable import CoasterDash

/// Uses made-up sound, never the microphone.
@MainActor
final class VoiceTests: XCTestCase {
    private var folder: URL!

    override func setUp() async throws { folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDown() async throws { try? FileManager.default.removeItem(at: folder) }

    /// Quiet, then a tone, then quiet.
    private func shout(_ loudness: Float) -> AVAudioPCMBuffer {
        let buffer = AVAudioPCMBuffer(pcmFormat: VoiceRecorder.format, frameCapacity: 132_300)!
        buffer.frameLength = 132_300
        for i in 0..<132_300 { buffer.floatChannelData![0][i] = (44_100..<66_150).contains(i) ? loudness * sin(Float(i) * 0.06) : 0.0005 }
        return buffer
    }

    func testTidyingCutsTheQuietAndMakesItLoud() throws {
        let voice = try XCTUnwrap(VoiceRecorder.tidy(shout(0.1)))
        XCTAssertEqual(Double(voice.frameLength), 22_050 + 900 + 4_400, accuracy: 200)
        let peak = (0..<Int(voice.frameLength)).map { abs(voice.floatChannelData![0][$0]) }.max()!
        XCTAssertEqual(peak, 0.9, accuracy: 0.02)
        XCTAssertNil(VoiceRecorder.tidy(shout(0.005)), "Nothing to hear")
    }

    func testKeepingReplacingAndRemoving() throws {
        let sound = SoundEngine(), file = folder.appendingPathComponent("crash-voice.caf")
        let recorder = VoiceRecorder(folder: folder, sound: sound)
        XCTAssertFalse(recorder.hasVoice)
        XCTAssertNil(sound.crashVoice)

        try recorder.keep(XCTUnwrap(VoiceRecorder.tidy(shout(0.1))))
        XCTAssertTrue(recorder.hasVoice)
        XCTAssertEqual(try file.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
        try recorder.keep(shout(0.5))
        XCTAssertEqual(try file.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true, "Still, after recording over it")

        // It is there next time, and the newer one won.
        let later = SoundEngine(), again = VoiceRecorder(folder: folder, sound: later)
        XCTAssertTrue(again.hasVoice)
        XCTAssertEqual(later.crashVoice?.frameLength, 132_300)

        again.remove()
        XCTAssertNil(later.crashVoice)
        XCTAssertFalse(FileManager.default.fileExists(atPath: file.path))
        XCTAssertFalse(VoiceRecorder(folder: folder, sound: sound).hasVoice)
        XCTAssertNil(sound.crashVoice)
    }
}
