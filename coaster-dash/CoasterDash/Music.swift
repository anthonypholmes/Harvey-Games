import AVFoundation

/// The tune for each look, round and round behind the effects.
///
/// Each file has half a second of extra music at both ends, because compressed files can't be joined end to end
/// without a gap. Only the piece in between is played.
@MainActor
final class Music {
    struct Loop {
        let file: String, frames: AVAudioFrameCount
        static let start: AVAudioFramePosition = 24_000

        static func of(_ theme: ThemeID) -> Loop {
            switch theme {
            case .park: return Loop(file: "music_day_park", frames: 2_688_000)
            case .space: return Loop(file: "music_space", frames: 2_513_455)
            case .neon: return Loop(file: "music_neon", frames: 2_880_000)
            case .jungle: return Loop(file: "music_jungle", frames: 3_177_931)
            }
        }

        func read() throws -> AVAudioPCMBuffer {
            guard let url = Bundle.main.url(forResource: file, withExtension: "m4a") else { throw CocoaError(.fileNoSuchFile) }
            let file = try AVAudioFile(forReading: url)
            file.framePosition = Self.start
            guard let buffer = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: frames) else { throw CocoaError(.fileReadCorruptFile) }
            try file.read(into: buffer, frameCount: frames)
            guard buffer.frameLength == frames else { throw CocoaError(.fileReadCorruptFile) }
            return buffer
        }
    }

    private let player = AVAudioPlayerNode()
    private let engine: AVAudioEngine
    private let ready: @MainActor () -> Bool
    private var wanted: ThemeID?
    /// Just the one that is playing: each is over 20 MB once it is unpacked.
    private var loaded: (theme: ThemeID, buffer: AVAudioPCMBuffer)?
    private var change: Task<Void, Never>?
    /// 0 to 1, as he set it.
    var volume = 1.0 { didSet { if change == nil { player.volume = loudness } } }
    private var loudness: Float { Float(volume * volume) }

    init(_ engine: AVAudioEngine, ready: @escaping @MainActor () -> Bool) {
        self.engine = engine
        self.ready = ready
        engine.attach(player)
        // The tunes are in stereo, and at a different rate from the effects.
        engine.connect(player, to: engine.mainMixerNode, format: AVAudioFormat(standardFormatWithSampleRate: 48_000, channels: 2))
    }

    /// Fades to a theme's tune, or to nothing. The one that is already playing just carries on.
    func play(_ theme: ThemeID?) {
        if theme == wanted, theme == nil || change != nil || (engine.isRunning && player.isPlaying) { return }
        wanted = theme
        change?.cancel()
        change = Task {
            if engine.isRunning, player.isPlaying { await fadeOut() }
            guard !Task.isCancelled else { return }
            player.stop()
            if let theme { await start(theme) }
            if !Task.isCancelled { change = nil }
        }
    }

    var isWanted: Bool { wanted != nil }

    /// The engine stopped by itself and is going again, so start the tune again too.
    func comeBack() {
        guard change == nil, let loaded, loaded.theme == wanted else { return }
        goRound(loaded.buffer)
    }

    /// Silence straight away, for the microphone or when he leaves the app.
    func stop() {
        change?.cancel()
        change = nil
        wanted = nil
        player.stop()
    }

    private func start(_ theme: ThemeID) async {
        if loaded?.theme != theme {
            loaded = nil
            let loop = Loop.of(theme)
            // Unpacking takes a while, so not on the main thread.
            let buffer = await Task.detached(priority: .utility) { try? loop.read() }.value
            guard !Task.isCancelled, let buffer else { return }
            loaded = (theme, buffer)
        }
        guard let loaded, ready() else { return }
        goRound(loaded.buffer)
    }

    /// Not async, because there the same call would wait for the tune to end, and it never does.
    private func goRound(_ tune: AVAudioPCMBuffer) {
        player.stop()
        player.volume = loudness
        player.scheduleBuffer(tune, at: nil, options: [.interrupts, .loops])
        player.play()
    }

    private func fadeOut() async {
        for step in (0..<16).reversed() {
            player.volume = min(player.volume, loudness * Float(step) / 16)
            try? await Task.sleep(nanoseconds: 30_000_000)
            if Task.isCancelled { return }
        }
    }
}
