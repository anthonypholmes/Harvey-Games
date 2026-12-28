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
        XCTAssertEqual(Double(voice.frameLength), 22_050 + 441 + 4_400, accuracy: 200)
        let peak = (0..<Int(voice.frameLength)).map { abs(voice.floatChannelData![0][$0]) }.max()!
        XCTAssertEqual(peak, 0.9, accuracy: 0.02)
        XCTAssertNil(VoiceRecorder.tidy(shout(0.005)), "Nothing to hear")
    }

    func testKeepingReplacingAndRemoving() throws {
        // The crash recording keeps the name it had before there was a studio, so one he already made carries over.
        for (one, name) in [(Sound.crash, "crash-voice.caf"), (.warpIn, "warpIn-voice.caf")] {
            let sound = SoundEngine(), file = folder.appendingPathComponent(name)
            let recorder = VoiceRecorder(folder: folder, sound: sound)
            XCTAssertEqual(recorder.recorded, [])

            try recorder.keep(XCTUnwrap(VoiceRecorder.tidy(shout(0.1))), for: one)
            XCTAssertEqual(recorder.recorded, [one])
            XCTAssertEqual(try file.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
            try recorder.keep(shout(0.5), for: one)
            XCTAssertEqual(try file.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true, "Still, after recording over it")

            // It is there next time, the newer one won, and it is what plays.
            let later = SoundEngine(), again = VoiceRecorder(folder: folder, sound: later)
            XCTAssertEqual(again.recorded, [one])
            XCTAssertEqual(later.pick(one)?.frameLength, 132_300)
            XCTAssertNotEqual(later.pick(.jump)?.frameLength, 132_300)

            again.remove(one)
            XCTAssertNotNil(later.pick(one), "Back to the game's own")
            XCTAssertNotEqual(later.pick(one)?.frameLength, 132_300)
            XCTAssertFalse(FileManager.default.fileExists(atPath: file.path))
            XCTAssertEqual(VoiceRecorder(folder: folder, sound: sound).recorded, [])
        }
    }

    func testEverySoundHasItsFiles() {
        var used: [String] = []
        for sound in Sound.allCases {
            XCTAssertFalse(sound.files.isEmpty)
            for file in sound.files {
                let url = Bundle.main.url(forResource: file, withExtension: "wav")
                XCTAssertNotNil(url.flatMap { try? SoundEngine.read($0) }, file)
            }
            used += sound.files
        }
        let all = Bundle.main.urls(forResourcesWithExtension: "wav", subdirectory: nil) ?? []
        // Both are in both builds, so that `Edition.parps` is all there is to change.
        used += ["mystery_whoopee", "mystery_horn"]
        XCTAssertEqual(Set(used), Set(all.map { $0.deletingPathExtension().lastPathComponent }), "Every file is used")
    }

    func testEveryTuneJoinsUp() throws {
        for theme in ThemeID.allCases {
            let loop = try Music.Loop.of(theme).read(), samples = loop.floatChannelData![0], last = Int(loop.frameLength) - 1
            XCTAssertEqual(loop.format.sampleRate, 48_000)
            XCTAssertEqual(loop.format.channelCount, 2)
            XCTAssertLessThan(abs(samples[0] - samples[last]), 0.02, "\(theme) would click where it goes round")
        }
    }

    func testNeverTheSameCrashTwiceInARow() {
        let sound = SoundEngine()
        var last: AVAudioPCMBuffer?, heard = Set<AVAudioFrameCount>()
        for _ in 0..<200 {
            let next = sound.pick(.crash)
            XCTAssertFalse(next === last)
            last = next
            heard.insert(next!.frameLength)
        }
        XCTAssertEqual(heard.count, 6)
    }
}
