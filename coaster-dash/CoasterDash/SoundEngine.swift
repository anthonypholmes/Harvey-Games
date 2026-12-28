import AVFoundation

/// Everything he can hear. The raw values are in the file names of his recordings, so never rename one that is in use.
/// Add a case here and it shows up in the sound studio by itself.
enum Sound: String, CaseIterable, Identifiable {
    case crash, jump, land, star, pad, slime, boost, flip, warpIn, warpOut, loop, lift, load, fire
    case checkpoint, fanfare, firework, splat, roar, stomp, present, grow, shrink, parp, disco, quack, bubbles
    case bird, flap
    case place, erase, undo, buy, tap

    var id: String { rawValue }

    /// What it is called in the sound studio.
    var name: String {
        switch self {
        case .crash: return "Crash"
        case .jump: return "Jump"
        case .land: return "Land"
        case .star: return "Star"
        case .pad: return "Jump pad"
        case .slime: return "Slime"
        case .boost: return "Boost"
        case .flip: return "Flip"
        case .warpIn: return "Portal in"
        case .warpOut: return "Portal out"
        case .loop: return "Loop"
        case .lift: return "Lift"
        case .load: return "Cannon"
        case .fire: return "Cannon bang"
        case .checkpoint: return "Save flag"
        case .fanfare: return "Finish"
        case .firework: return "Firework"
        case .splat: return "Melon"
        case .roar: return "Dino roar"
        case .stomp: return "Dino feet"
        case .present: return "Present"
        case .grow: return "Giant"
        case .shrink: return "Tiny"
        case .parp: return Edition.parps ? "Parp" : "Honk"
        case .disco: return "Disco"
        case .quack: return "Ducks"
        case .bubbles: return "Bubbles"
        case .bird: return "Bird"
        case .flap: return "Flap"
        case .place: return "Build"
        case .erase: return "Rub out"
        case .undo: return "Undo"
        case .buy: return "Buy"
        case .tap: return "Button"
        }
    }

    /// The files in the Sounds folder, without `.wav`. Where there are several, a different one plays each time.
    var files: [String] {
        switch self {
        case .crash: return ["crash_1_boing", "crash_2_splat", "crash_3_honk", "crash_4_squeak", "crash_5_clatter", "crash_6_whistle"]
        case .jump: return ["jump"]
        case .land: return ["land"]
        case .star: return ["star"]
        case .pad: return ["jump_pad"]
        case .slime: return ["slime_bounce"]
        case .boost: return ["speed_boost"]
        case .flip: return ["gravity_flip"]
        case .warpIn: return ["portal_enter"]
        case .warpOut: return ["portal_exit"]
        case .loop: return ["loop_ride"]
        case .lift: return ["lift_loop"]
        case .load: return ["cannon_load"]
        case .fire: return ["cannon_fire"]
        case .checkpoint: return ["checkpoint"]
        case .fanfare: return ["finish_fanfare"]
        case .firework: return ["firework_1", "firework_2"]
        case .splat: return ["watermelon"]
        case .roar: return ["dino_roar"]
        case .stomp: return ["dino_steps_loop"]
        case .present: return ["mystery_present"]
        case .grow: return ["mystery_grow"]
        case .shrink: return ["mystery_shrink"]
        case .parp: return [Edition.parps ? "mystery_whoopee" : "mystery_horn"]
        case .disco: return ["mystery_disco"]
        case .quack: return ["mystery_ducks"]
        case .bubbles: return ["mystery_bubbles"]
        case .bird: return ["bird"]
        case .flap: return ["bird_flap"]
        case .place: return ["block_place"]
        case .erase: return ["block_erase"]
        case .undo: return ["undo"]
        case .buy: return ["garage_buy"]
        case .tap: return ["button_tap"]
        }
    }
}

/// Plays the sounds. They are all read into memory when the app opens, so nothing waits for a file during a ride.
@MainActor
final class SoundEngine {
    static let format = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 1)!

    /// 0 to 1. Squared, because that sounds more even than it looks.
    var volume = 1.0 {
        didSet {
            effects.outputVolume = Float(volume * volume)
            if muted { stopRepeating() }
        }
    }
    private var muted: Bool { volume == 0 }
    /// His own recordings, played in place of the usual sounds.
    var his: [Sound: AVAudioPCMBuffer] = [:]

    let engine = AVAudioEngine()
    private let effects = AVAudioMixerNode()
    private var voices: [AVAudioPlayerNode] = []
    /// For the sound studio, so he can hear his sounds even with the game's turned down.
    private let studioVoice = AVAudioPlayerNode()
    private var nextVoice = 0
    private var buffers: [Sound: [AVAudioPCMBuffer]] = [:]
    private var lastPick: [Sound: Int] = [:]
    private var lastTime: [Sound: TimeInterval] = [:]
    /// Players for the sounds that go on until they are told to stop.
    private var repeaters: [Sound: AVAudioPlayerNode] = [:]
    private var repeating: Set<Sound> = []
    /// The microphone is in use.
    private var listening = false
    private(set) lazy var music = Music(engine) { [weak self] in self?.start() ?? false }

    init() {
        engine.attach(effects)
        engine.connect(effects, to: engine.mainMixerNode, format: Self.format)
        engine.attach(studioVoice)
        engine.connect(studioVoice, to: engine.mainMixerNode, format: Self.format)
        for _ in 0..<12 { voices.append(addVoice()) }
        for sound in [Sound.lift, .stomp] { repeaters[sound] = addVoice() }
        for sound in Sound.allCases {
            buffers[sound] = sound.files.compactMap { name in
                Bundle.main.url(forResource: name, withExtension: "wav").flatMap { try? Self.read($0) }
            }
        }
        // Headphones going in or out stops the engine. Effects start it again by themselves, but the music has to be told.
        NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) { [weak self] _ in
            Task { @MainActor in if let self, self.music.isWanted { _ = self.ready() } }
        }
        // Ambient: obeys the iPad's silent setting and doesn't stop other music.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
    }

    private func addVoice() -> AVAudioPlayerNode {
        let voice = AVAudioPlayerNode()
        engine.attach(voice)
        engine.connect(voice, to: effects, format: Self.format)
        return voice
    }

    static func read(_ url: URL) throws -> AVAudioPCMBuffer {
        let file = try AVAudioFile(forReading: url)
        guard file.processingFormat == format, file.length > 0,
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(file.length)) else { throw CocoaError(.fileReadCorruptFile) }
        try file.read(into: buffer)
        return buffer
    }

    /// Starting up takes a moment, so this is done before a ride rather than at its first sound.
    func getReady() { if !muted { _ = ready() } }

    func play(_ sound: Sound) {
        guard !muted else { return }
        if sound == .place || sound == .erase {
            // Painting a row of blocks quickly would be one long buzz.
            let now = CACurrentMediaTime()
            guard now - lastTime[sound, default: 0] >= 0.06 else { return }
            lastTime[sound] = now
        }
        if let buffer = pick(sound) { play(buffer) }
    }

    /// For the sound studio: plays even if the game's sound is off.
    func hear(_ sound: Sound) {
        guard let buffer = pick(sound), ready() else { return }
        studioVoice.scheduleBuffer(buffer, at: nil, options: .interrupts)
        studioVoice.play()
    }

    /// His own if there is one. Otherwise one of the game's, but not the one that played last time.
    func pick(_ sound: Sound) -> AVAudioPCMBuffer? {
        if let his = his[sound] { return his }
        guard let all = buffers[sound], !all.isEmpty else { return nil }
        let choice = all.indices.filter { all.count == 1 || $0 != lastPick[sound] }.randomElement()!
        lastPick[sound] = choice
        return all[choice]
    }

    /// Starts or stops a sound that goes round and round. Fine to call in every frame.
    func `repeat`(_ sound: Sound, _ on: Bool) {
        guard on != repeating.contains(sound), let voice = repeaters[sound] else { return }
        guard on else {
            repeating.remove(sound)
            voice.stop()
            return
        }
        guard !muted, let buffer = pick(sound), ready() else { return }
        repeating.insert(sound)
        voice.scheduleBuffer(buffer, at: nil, options: [.interrupts, .loops])
        voice.play()
    }

    func stopRepeating() { repeating.forEach { `repeat`($0, false) } }

    /// Makes way for the microphone. The rest of the time the app can't use it.
    func listen() throws {
        stopRepeating()
        music.stop()
        engine.stop()
        listening = true
        try AVAudioSession.sharedInstance().setCategory(.record)
        try AVAudioSession.sharedInstance().setActive(true)
    }

    func stopListening() {
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
        listening = false
    }

    private func play(_ buffer: AVAudioPCMBuffer) {
        guard ready() else { return }
        let voice = voices[nextVoice]
        nextVoice = (nextVoice + 1) % voices.count
        voice.scheduleBuffer(buffer, at: nil, options: .interrupts)
        voice.play()
    }

    /// The system stops the engine after calls, alarms and headphone changes, so check every time.
    private func ready() -> Bool {
        if engine.isRunning { return true }
        guard start() else { return false }
        music.comeBack()
        return true
    }

    private func start() -> Bool {
        if engine.isRunning { return true }
        guard !listening else { return false }
        repeating = []
        // A player that was going when the engine stopped still says it is playing, and then ignores being told to play.
        for player in voices + Array(repeaters.values) + [studioVoice] { player.stop() }
        try? AVAudioSession.sharedInstance().setActive(true)
        try? engine.start()
        return engine.isRunning
    }
}
