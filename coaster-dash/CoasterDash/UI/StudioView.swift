import SwiftUI

/// Every sound in the game as a picture. Tapping one plays it, and then he can record his own.
struct StudioView: View {
    @ObservedObject var model: GameModel
    @ObservedObject var voice: VoiceRecorder
    @State private var barFull = true
    @State private var confirmingRemove = false

    private var chosen: Sound { model.studioSound }
    private var hasHis: Bool { voice.recorded.contains(chosen) }
    private var busy: Bool { voice.state == .recording || voice.state == .asking }

    var body: some View {
        Page(title: "Sound Studio", back: model.closeStudio) {
            Label("Stays on this iPad", systemImage: "lock.fill").font(.chunky(17)).foregroundStyle(Color.ink)
        } content: {
            HStack(alignment: .top, spacing: 22) {
                shelf.frame(maxWidth: .infinity).board(padding: 12)
                desk.frame(maxHeight: .infinity).board(padding: 20)
            }
            .padding(.bottom, 9)
        }
        .onChange(of: voice.state) { state in
            guard state == .recording else { barFull = true; return }
            withAnimation(.linear(duration: VoiceRecorder.longest)) { barFull = false }
        }
        .alert("Go back to the game's sound?", isPresented: $confirmingRemove) {
            Button("Remove my recording", role: .destructive) {
                voice.remove(chosen)
                model.sound.hear(chosen)
            }
            Button("Keep mine", role: .cancel) {}
        }
    }

    private var shelf: some View {
        ScrollView {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 112), spacing: 12)], spacing: 16) {
                ForEach(Sound.allCases) { sound in
                    Button { model.pick(sound) } label: {
                        VStack(spacing: 4) {
                            SoundPicture(sound: sound, side: 60)
                            Text(sound.name).font(.chunky(16)).lineLimit(1).minimumScaleFactor(0.6)
                        }
                        .padding(.horizontal, 4).frame(maxWidth: .infinity).frame(height: 106)
                        .overlay(alignment: .topTrailing) {
                            if voice.recorded.contains(sound) {
                                Image(systemName: "mic.fill").font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                                    .padding(6).background(Circle().fill(Color.spike)).padding(5)
                            }
                        }
                    }
                    .buttonStyle(ChunkyStyle(color: sound == chosen ? .sun : .white))
                    .accessibilityLabel(voice.recorded.contains(sound) ? "\(sound.name), your recording" : sound.name)
                    .accessibilityAddTraits(sound == chosen ? .isSelected : [])
                }
            }
            .padding(4).padding(.bottom, 8)
        }
        .disabled(busy)
    }

    private var desk: some View {
        VStack(spacing: 16) {
            Spacer(minLength: 0)
            SoundPicture(sound: chosen, side: 96)
            Text(chosen.name).font(.chunky(34)).foregroundStyle(Color.ink)
            Text(message).font(.chunky(19)).foregroundStyle(Color.ink).multilineTextAlignment(.center)
                .lineLimit(3).minimumScaleFactor(0.8).frame(width: 330, height: 72)
            Button { voice.state == .recording ? voice.finish() : voice.record(chosen) } label: {
                Image(systemName: voice.state == .recording ? "stop.fill" : "mic.fill")
                    .font(.system(size: 60, weight: .bold)).frame(width: 180, height: 124)
            }
            .buttonStyle(ChunkyStyle(color: .spike, text: .white))
            .disabled(voice.state == .asking)
            .accessibilityLabel(voice.state == .recording ? "Stop" : "Record your own")
            timeLeft
            HStack(spacing: 14) {
                small("play.fill", "Listen", .sun) { model.sound.hear(chosen) }
                if voice.state == .refused {
                    small("gearshape.fill", "Settings", .white) {
                        if Edition.isStore { model.openDesk(.microphone) } else { UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!) }
                    }
                } else if hasHis {
                    small("arrow.uturn.backward", "Back to the game's sound", .white) { confirmingRemove = true }
                }
            }
            .disabled(busy)
            Spacer(minLength: 0)
        }
        .frame(width: 340)
    }

    private func small(_ symbol: String, _ label: String, _ color: Color, text: Color = .ink, action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: symbol).font(.system(size: 30, weight: .bold)).frame(width: 96, height: 72) }
            .buttonStyle(ChunkyStyle(color: color, text: text))
            .accessibilityLabel(label)
    }

    private var message: String {
        switch voice.state {
        case .recording: return "Make your noise!"
        case .refused: return "The microphone is switched off. A grown-up can turn it on in Settings."
        case .tooQuiet: return "I couldn't hear you. Try again, a bit louder!"
        case .failed: return "That didn't work. Try again!"
        case .ready, .asking: return hasHis ? "This one is yours!" : "Tap the microphone to make your own."
        }
    }

    private var timeLeft: some View {
        Capsule().fill(Color.ink.opacity(0.15)).frame(width: 300, height: 14)
            .overlay(alignment: .leading) { Capsule().fill(Color.spike).frame(width: barFull ? 300 : 0, height: 14) }
            .opacity(voice.state == .recording ? 1 : 0)
            .accessibilityHidden(true)
    }
}

/// What makes the sound, as a picture.
private struct SoundPicture: View {
    let sound: Sound
    let side: CGFloat

    var body: some View {
        Group {
            if let tile {
                Image(decorative: Pictures.keep("sound \(sound)") { TileArt.icon(tile, Theme.of(.park).look) }, scale: 3).resizable().scaledToFit()
            } else {
                Image(systemName: symbol).resizable().scaledToFit().padding(side * 0.12).foregroundStyle(Color(cgColor: .hex(0xFF7A1A)))
            }
        }
        .frame(width: side, height: side)
    }

    /// The piece that makes it, if it is one.
    private var tile: Tile? {
        switch sound {
        case .star: return .star
        case .pad: return .jumpPad
        case .slime: return .slime
        case .boost: return .boost
        case .flip: return .portal
        case .warpIn: return .warpOrange
        case .warpOut: return .warpBlue
        case .loop: return .loop
        case .lift: return .lift
        case .load: return .cannon
        case .checkpoint: return .checkpoint
        case .fanfare: return .finish
        case .firework: return .rocketShow
        case .splat: return .melon
        case .roar: return .dino
        case .present: return .present
        case .grow: return .giant
        case .shrink: return .tiny
        case .parp: return .whoopee
        case .disco: return .disco
        case .quack: return .ducks
        case .bubbles: return .bubbles
        case .bird: return .bird
        case .place: return .block
        case .erase: return .air
        case .crash, .jump, .land, .fire, .stomp, .flap, .undo, .buy, .tap: return nil
        }
    }

    private var symbol: String {
        switch sound {
        case .crash: return "burst.fill"
        case .jump: return "arrow.up.circle.fill"
        case .land: return "arrow.down.to.line"
        case .fire: return "flame.fill"
        case .stomp: return "pawprint.fill"
        case .flap: return "wind"
        case .undo: return "arrow.uturn.backward"
        case .buy: return "car.fill"
        case .tap: return "hand.tap.fill"
        default: return "speaker.wave.2.fill"
        }
    }
}
