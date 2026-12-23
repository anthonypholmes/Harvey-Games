import AVFoundation

/// Records his own version of any sound. Each is one file on this iPad: it is never sent anywhere, and it is left
/// out of iCloud backups.
@MainActor
final class VoiceRecorder: ObservableObject {
    enum State { case ready, asking, recording, refused, tooQuiet, failed }

    static let longest = 3.0
    static let format = SoundEngine.format

    @Published private(set) var state = State.ready
    /// The sounds he has recorded.
    @Published private(set) var recorded: Set<Sound> = []

    private let folder: URL
    private let sound: SoundEngine
    private var recorder: AVAudioRecorder?
    private var recording = Sound.crash
    private let scratch = FileManager.default.temporaryDirectory.appendingPathComponent("new-voice.caf")

    private func file(_ sound: Sound) -> URL { folder.appendingPathComponent("\(sound.rawValue)-voice.caf") }

    init(folder: URL, sound: SoundEngine) {
        self.folder = folder
        self.sound = sound
        for one in Sound.allCases {
            if let voice = try? SoundEngine.read(file(one)) { use(voice, for: one) }
        }
    }

    func record(_ sound: Sound) {
        guard state != .asking, state != .recording else { return }
        recording = sound
        state = .asking
        Task {
            let allowed = await Self.askToListen()
            // He may have closed the panel while the question was up.
            guard state == .asking else { return }
            if allowed { start() } else { state = .refused }
        }
    }

    private static func askToListen() async -> Bool {
        if #available(iOS 17, *) { return await AVAudioApplication.requestRecordPermission() }
        return await withCheckedContinuation { answer in
            AVAudioSession.sharedInstance().requestRecordPermission { answer.resume(returning: $0) }
        }
    }

    private func start() {
        do {
            try sound.listen()
            let recorder = try AVAudioRecorder(url: scratch, settings: Self.settings)
            guard recorder.record() else { throw CocoaError(.fileWriteUnknown) }
            self.recorder = recorder
            state = .recording
            Task {
                try? await Task.sleep(nanoseconds: UInt64(Self.longest * 1_000_000_000))
                if self.recorder === recorder { finish() }
            }
        } catch {
            stop()
            state = .failed
        }
    }

    /// Keeps what he has said. His old recording stays until there is a good new one.
    func finish() {
        guard state == .recording else { return }
        recorder?.stop()
        defer { stop() }
        do {
            guard let voice = Self.tidy(try SoundEngine.read(scratch)) else { state = .tooQuiet; return }
            try keep(voice, for: recording)
            state = .ready
        } catch {
            state = .failed
        }
    }

    /// Forgets a recording that was under way, or a message that was showing.
    func cancel() {
        if state == .recording { stop() }
        state = .ready
    }

    func removeAll() { recorded.forEach(remove) }

    func remove(_ sound: Sound) {
        do {
            try FileManager.default.removeItem(at: file(sound))
            use(nil, for: sound)
            state = .ready
        } catch {
            state = .failed
        }
    }

    func keep(_ voice: AVAudioPCMBuffer, for sound: Sound) throws {
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var place = file(sound), values = URLResourceValues()
        try Self.write(voice, to: place)
        values.isExcludedFromBackup = true
        try place.setResourceValues(values)
        use(voice, for: sound)
    }

    private func stop() {
        recorder?.stop()
        recorder = nil
        try? FileManager.default.removeItem(at: scratch)
        sound.stopListening()
    }

    private func use(_ voice: AVAudioPCMBuffer?, for one: Sound) {
        sound.his[one] = voice
        if voice == nil { recorded.remove(one) } else { recorded.insert(one) }
    }

    // MARK: Sound files

    private static let settings: [String: Any] = [
        AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: format.sampleRate, AVNumberOfChannelsKey: 1,
        AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false,
    ]

    private static func write(_ buffer: AVAudioPCMBuffer, to url: URL) throws {
        let file = try AVAudioFile(forWriting: url, settings: settings, commonFormat: .pcmFormatFloat32, interleaved: false)
        try file.write(from: buffer)
    }

    /// Cuts the quiet off both ends, so it starts the moment it should, and makes a small voice loud.
    /// Nothing if there was nothing to hear.
    static func tidy(_ buffer: AVAudioPCMBuffer) -> AVAudioPCMBuffer? {
        let samples = UnsafeBufferPointer(start: buffer.floatChannelData![0], count: Int(buffer.frameLength))
        let peak = samples.reduce(0) { max($0, abs($1)) }
        guard peak > 0.02, let first = samples.firstIndex(where: { abs($0) > peak * 0.12 }),
              let last = samples.lastIndex(where: { abs($0) > peak * 0.12 }) else { return nil }
        let from = max(0, first - 441), count = min(samples.count, last + 4_400) - from
        let tidied = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count))!
        tidied.frameLength = AVAudioFrameCount(count)
        let out = tidied.floatChannelData![0]
        for i in 0..<count {
            // Short fades at both ends stop clicks.
            let fade = min(1, Float(i) / 200, Float(count - 1 - i) / 800)
            out[i] = samples[from + i] * 0.9 / peak * fade
        }
        return tidied
    }
}
