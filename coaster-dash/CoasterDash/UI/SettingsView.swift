import SwiftUI

struct SettingsView: View {
    @ObservedObject var model: GameModel
    @ObservedObject var voice: VoiceRecorder
    @State private var asking: Job?

    /// Things that can't be brought back, so a grown-up has to agree.
    private enum Job { case track, recordings }

    var body: some View {
        if let asking {
            GrownUpCheck(what: question(asking), no: { self.asking = nil }, yes: {
                self.asking = nil
                switch asking {
                case .track: model.startAgain()
                case .recordings: voice.removeAll()
                }
                model.closeSettings()
            })
        } else {
            VStack(spacing: 18) {
                volume("Music", "music.note", $model.musicVolume) {}
                volume("Sounds", "speaker.wave.2.fill", $model.effectsVolume) { model.sound.play(.star) }
                WordButton(word: "How to Play", symbol: "questionmark.circle.fill", size: 23, width: 470, height: 62) { model.openGuide() }
                if Edition.isStore {
                    WordButton(word: "Grown-Ups", symbol: "lock.fill", size: 23, width: 470, height: 62) { model.openDesk(.menu) }
                } else if model.canStartAgain || !voice.recorded.isEmpty {
                    Label("Grown-Ups", systemImage: "lock.fill").font(.chunky(19)).foregroundStyle(Color.ink).padding(.top, 4)
                    if model.canStartAgain {
                        WordButton(word: model.slot.isStarter ? "Put \(model.trackName) back" : "Clear \(model.trackName)", symbol: model.slot.isStarter ? "arrow.counterclockwise" : "trash.fill",
                                   size: 21, width: 470, height: 56) { asking = .track }
                    }
                    if !voice.recorded.isEmpty {
                        WordButton(word: "Remove all recordings", symbol: "mic.slash.fill", size: 21, width: 470, height: 56) { asking = .recordings }
                    }
                }
                WordButton(word: "Done", symbol: "checkmark", color: .build, text: .white, width: 470) { model.closeSettings() }.padding(.top, 4)
            }
            .board("Settings")
        }
    }

    private func question(_ job: Job) -> String {
        switch job {
        case .track: return model.slot.isStarter ? "\(model.trackName) will go back to how it came. Changes made to it will be lost." : "Everything built on \(model.trackName) will be lost."
        case .recordings: return "Every sound recorded on this iPad will be lost (\(voice.recorded.count) so far)."
        }
    }

    private func volume(_ name: String, _ symbol: String, _ value: Binding<Double>, done: @escaping () -> Void) -> some View {
        HStack(spacing: 16) {
            Image(systemName: symbol).font(.system(size: 28, weight: .heavy)).foregroundStyle(Color.ink).frame(width: 44)
            Text(name).font(.chunky(24)).foregroundStyle(Color.ink).frame(width: 96, alignment: .leading)
            VolumeBar(value: value, done: done)
        }
        .frame(width: 470)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(name) volume").accessibilityValue("\(Int((value.wrappedValue * 100).rounded())) percent")
        .accessibilityAdjustableAction { way in
            value.wrappedValue = min(1, max(0, value.wrappedValue + (way == .increment ? 0.1 : -0.1)))
            done()
        }
    }
}

/// A thick slider with a cart wheel for a handle.
private struct VolumeBar: View {
    @Binding var value: Double
    let done: () -> Void
    private let width: CGFloat = 298, knob: CGFloat = 54

    var body: some View {
        let x = CGFloat(value) * (width - knob)
        ZStack(alignment: .leading) {
            Capsule().fill(Color.white).frame(height: 24)
            Capsule().fill(Color.go).frame(width: x + knob / 2, height: 24)
            Capsule().stroke(Color.ink, lineWidth: 3).frame(height: 24)
            Circle().fill(Color.ink).overlay(Circle().fill(Color(cgColor: .hex(0xDDE3F0))).padding(10)).overlay(Circle().fill(Color.ink).padding(21))
                .frame(width: knob, height: knob).offset(x: x)
        }
        .frame(width: width, height: 60)
        .contentShape(Rectangle())
        .gesture(DragGesture(minimumDistance: 0).onChanged { drag in
            let new = Double(min(1, max(0, (drag.location.x - knob / 2) / (width - knob))))
            // The last little bit counts as off, or as full.
            value = new < 0.04 ? 0 : new > 0.96 ? 1 : new
        }.onEnded { _ in done() })
    }
}

/// A sum a 6-year-old won't know yet.
struct GrownUpCheck: View {
    let what: String
    var back = "Keep everything"
    let no: () -> Void
    let yes: () -> Void
    @State private var sum = Self.newSum()
    @State private var typed = ""
    @State private var wrong = false

    private static func newSum() -> (Int, Int) { (.random(in: 6...9), .random(in: 4...9)) }

    var body: some View {
        VStack(spacing: 14) {
            Text(what).font(.chunky(20)).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true).frame(width: 440)
            HStack(spacing: 14) {
                Text("\(sum.0) × \(sum.1) =").font(.chunky(34))
                Text(typed.isEmpty ? " " : typed).font(.chunky(34)).monospacedDigit().frame(width: 96, height: 58)
                    .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(.white))
                    .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(wrong ? Color.spike : .ink, lineWidth: 3))
            }
            Text(wrong ? "Not quite. Here's another one." : "Type the answer to carry on.").font(.chunky(17))
            LazyVGrid(columns: Array(repeating: GridItem(.fixed(80), spacing: 12), count: 5), spacing: 14) {
                ForEach([1, 2, 3, 4, 5, 6, 7, 8, 9, 0], id: \.self) { digit in
                    Button { type(digit) } label: { Text("\(digit)").font(.chunky(28)).frame(width: 80, height: 60) }.buttonStyle(ChunkyStyle())
                }
            }
            WordButton(word: back, symbol: "arrow.left", color: .build, text: .white, width: 448, action: no).padding(.top, 4)
        }
        .foregroundStyle(Color.ink)
        .board("Grown-Ups Only")
    }

    private func type(_ digit: Int) {
        let answer = "\(sum.0 * sum.1)"
        typed += "\(digit)"
        guard typed.count >= answer.count else { return }
        if typed == answer { return yes() }
        wrong = true
        typed = ""
        sum = Self.newSum()
    }
}
