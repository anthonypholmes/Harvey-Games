import AVFoundation

/// Every sound is worked out from maths when the app opens. There are no audio files.
@MainActor
final class SoundEngine {
    enum Sound: CaseIterable {
        case jump, land, pad, slime, boost, star, loop, load, fire, parp, quack, grow, shrink, disco, bubbles, splat, roar, stomp, flipUp, flipDown, checkpoint, crash, fanfare, firework, place, erase, tap
    }

    var muted = false

    private let engine = AVAudioEngine()
    private let format = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 1)!
    private var voices: [AVAudioPlayerNode] = []
    private var nextVoice = 0
    private var buffers: [Sound: AVAudioPCMBuffer] = [:]

    init() {
        for _ in 0..<10 {
            let voice = AVAudioPlayerNode()
            engine.attach(voice)
            engine.connect(voice, to: engine.mainMixerNode, format: format)
            voices.append(voice)
        }
        engine.mainMixerNode.outputVolume = 0.8
        for sound in Sound.allCases { buffers[sound] = render(sound) }
        // Ambient: obeys the iPad's silent setting and doesn't stop other music.
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
    }

    /// His own recording, played when he crashes in place of the usual pop.
    var crashVoice: AVAudioPCMBuffer?

    func play(_ sound: Sound) {
        guard !muted, let buffer = sound == .crash ? crashVoice ?? buffers[.crash] : buffers[sound] else { return }
        play(buffer)
    }

    /// For hearing his recording back, even if the game's sound is off.
    func playVoice() { crashVoice.map(play) }

    /// Makes way for the microphone. The rest of the time the app can't use it.
    func listen() throws {
        engine.stop()
        try AVAudioSession.sharedInstance().setCategory(.record)
        try AVAudioSession.sharedInstance().setActive(true)
    }

    func stopListening() { try? AVAudioSession.sharedInstance().setCategory(.ambient) }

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
        try? AVAudioSession.sharedInstance().setActive(true)
        try? engine.start()
        return engine.isRunning
    }

    // MARK: Making the sounds

    private func render(_ sound: Sound) -> AVAudioPCMBuffer {
        switch sound {
        case .jump: return sweep(0.18, from: 280, to: 620, volume: 0.35)
        case .land: return sweep(0.08, from: 170, to: 80, volume: 0.3)
        case .pad: return sweep(0.42, from: 200, to: 980, volume: 0.45, wobble: 22)
        case .slime: return sweep(0.36, from: 150, to: 520, volume: 0.5, wobble: 13)
        case .boost: return whoosh()
        case .star: return notes([(1318.5, 0), (1975.5, 0.07)], length: 0.35, volume: 0.28)
        case .loop: return sweep(1.2, from: 220, to: 900, volume: 0.28, wobble: 3)
        case .load: return sweep(0.6, from: 120, to: 260, volume: 0.4, wobble: 26)
        case .fire: return pop(0.7, volume: 0.9, sparkle: false)
        case .parp: return sweep(0.75, from: 150, to: 62, volume: 0.6, wobble: 31)
        case .quack: return sweep(0.2, from: 620, to: 330, volume: 0.4, wobble: 48)
        case .grow: return sweep(0.7, from: 420, to: 90, volume: 0.45, wobble: 9)
        case .shrink: return sweep(0.5, from: 420, to: 1700, volume: 0.28, wobble: 16)
        case .disco:
            let tune = [392.0, 392, 523.3, 392, 587.3, 523.3, 392, 466.2, 392, 392, 523.3, 587.3, 698.5, 587.3, 523.3, 784]
            return notes(tune.enumerated().map { ($1, Double($0) * 0.22) } + (0..<8).map { (98, Double($0) * 0.44) }, length: 0.4, volume: 0.2)
        case .bubbles: return notes((0..<9).map { (500 * pow(1.12, Double($0 * 5 % 9)), Double($0) * 0.11) }, length: 0.2, volume: 0.2)
        case .splat: return pop(0.5, volume: 1, sparkle: false)
        case .roar: return growl(1.1)
        case .stomp: return sweep(0.16, from: 95, to: 38, volume: 0.6)
        case .flipUp: return sweep(0.4, from: 260, to: 1100, volume: 0.32, wobble: 34)
        case .flipDown: return sweep(0.4, from: 1100, to: 260, volume: 0.32, wobble: 34)
        case .checkpoint: return notes([(659.3, 0), (880, 0.09), (1108.7, 0.18)], length: 0.3, volume: 0.26)
        case .crash: return pop(0.32, volume: 0.5, sparkle: true)
        case .firework: return pop(0.6, volume: 0.3, sparkle: false)
        case .fanfare:
            return notes([(523.3, 0), (659.3, 0.13), (784, 0.26), (1046.5, 0.39), (784, 0.56), (1046.5, 0.69),
                          (1318.5, 0.69), (1568, 0.69)], length: 0.8, volume: 0.22)
        case .place: return sweep(0.06, from: 520, to: 700, volume: 0.22)
        case .erase: return sweep(0.08, from: 420, to: 220, volume: 0.22)
        case .tap: return sweep(0.07, from: 700, to: 900, volume: 0.22)
        }
    }

    private func buffer(_ seconds: Double, _ sample: (Double) -> Double) -> AVAudioPCMBuffer {
        let count = Int(seconds * format.sampleRate)
        let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(count))!
        buffer.frameLength = AVAudioFrameCount(count)
        let out = buffer.floatChannelData![0]
        for i in 0..<count {
            let time = Double(i) / format.sampleRate
            // Short fades at both ends stop clicks.
            let fade = min(1, time / 0.004, (seconds - time) / 0.012)
            out[i] = Float(max(-1, min(1, sample(time) * fade)))
        }
        return buffer
    }

    /// A gliding note, with an optional springy wobble.
    private func sweep(_ seconds: Double, from: Double, to: Double, volume: Double, wobble: Double = 0) -> AVAudioPCMBuffer {
        var phase = 0.0
        return buffer(seconds) { [rate = format.sampleRate] time in
            let along = time / seconds
            var pitch = from * pow(to / from, along)
            if wobble > 0 { pitch *= 1 + 0.18 * (1 - along) * sin(2 * .pi * wobble * time) }
            phase += 2 * .pi * pitch / rate
            return volume * pow(1 - along, 1.2) * (sin(phase) + 0.25 * sin(phase * 2) + 0.1 * sin(phase * 3))
        }
    }

    private func notes(_ notes: [(pitch: Double, start: Double)], length: Double, volume: Double) -> AVAudioPCMBuffer {
        buffer((notes.map(\.start).max() ?? 0) + length) { time in
            notes.reduce(0) { sum, note in
                let t = time - note.start
                guard t >= 0 else { return sum }
                let angle = 2 * .pi * note.pitch * t
                return sum + volume * min(1, t / 0.005) * exp(-t * 5 / length) * (sin(angle) + 0.3 * sin(angle * 2))
            }
        }
    }

    private func whoosh() -> AVAudioPCMBuffer {
        var smooth = 0.0, phase = 0.0
        return buffer(0.55) { [rate = format.sampleRate] time in
            let along = time / 0.55
            smooth += (Double.random(in: -1...1) - smooth) * (0.04 + 0.3 * along)
            phase += 2 * .pi * (120 + 380 * along) / rate
            return sin(.pi * along) * (0.7 * smooth + 0.14 * sin(phase))
        }
    }

    private func growl(_ seconds: Double) -> AVAudioPCMBuffer {
        var smooth = 0.0, phase = 0.0
        return buffer(seconds) { [rate = format.sampleRate] time in
            let along = time / seconds
            smooth += (Double.random(in: -1...1) - smooth) * 0.12
            phase += 2 * .pi * (85 + 75 * sin(.pi * along)) / rate
            // A buzzy note, fluttering like a very big throat.
            let buzz = sin(phase) + 0.6 * sin(phase * 2) + 0.4 * sin(phase * 3) + 0.3 * sin(phase * 5)
            return 0.42 * sin(.pi * pow(along, 0.6)) * (buzz + 1.6 * smooth) * (0.7 + 0.3 * sin(2 * .pi * 27 * time))
        }
    }

    private func pop(_ seconds: Double, volume: Double, sparkle: Bool) -> AVAudioPCMBuffer {
        var smooth = 0.0, phase = 0.0
        return buffer(seconds) { [rate = format.sampleRate] time in
            let along = time / seconds
            smooth += (Double.random(in: -1...1) - smooth) * (sparkle ? 0.5 : 0.18)
            var out = smooth * exp(-along * 9)
            if sparkle {
                // A cheerful little blip on top, so a crash sounds like a party popper.
                phase += 2 * .pi * (700 + 900 * along) / rate
                out += 0.3 * sin(phase) * (1 - along)
            }
            return volume * out
        }
    }
}
