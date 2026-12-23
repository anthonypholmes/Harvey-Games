import SwiftUI

/// Where he records what he shouts when he crashes.
struct VoiceView: View {
    @ObservedObject var model: GameModel
    @ObservedObject var voice: VoiceRecorder
    @State private var barFull = true
    @State private var confirmingRemove = false

    var body: some View {
        ZStack {
            Color.black.opacity(0.45).ignoresSafeArea().onTapGesture { model.closeVoice() }
            VStack(spacing: 22) {
                Text("My crash sound").font(.chunky(40)).foregroundStyle(Color.ink)
                Text(message).font(.chunky(22)).foregroundStyle(Color.ink).multilineTextAlignment(.center)
                    .frame(width: 560, height: 62)
                Button { voice.state == .recording ? voice.finish() : voice.record() } label: {
                    Image(systemName: voice.state == .recording ? "stop.fill" : "mic.fill")
                        .font(.system(size: 70, weight: .bold)).frame(width: 190, height: 150)
                }
                .buttonStyle(ChunkyStyle(color: Color(cgColor: .hex(0xF23B3B)), text: .white))
                .disabled(voice.state == .asking)
                .accessibilityLabel(voice.state == .recording ? "Stop" : "Record")
                timeLeft
                HStack(spacing: 16) {
                    if voice.state == .refused {
                        Button { UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!) } label: {
                            Label("Settings", systemImage: "gearshape.fill").font(.chunky(24)).frame(width: 180, height: 72)
                        }
                        .buttonStyle(ChunkyStyle(color: .white))
                    }
                    if voice.hasVoice {
                        Button { model.sound.playVoice() } label: {
                            Label("Listen", systemImage: "play.fill").font(.chunky(24)).frame(width: 170, height: 72)
                        }
                        .buttonStyle(ChunkyStyle(color: .yellow))
                        Button { confirmingRemove = true } label: {
                            Label("Remove", systemImage: "trash.fill").font(.chunky(24)).frame(width: 170, height: 72)
                        }
                        .buttonStyle(ChunkyStyle(color: .white))
                    }
                    Button { model.closeVoice() } label: {
                        Label("Done", systemImage: "checkmark").font(.chunky(24)).frame(width: 170, height: 72)
                    }
                    .buttonStyle(ChunkyStyle(color: .build, text: .white))
                }
                .disabled(voice.state == .recording || voice.state == .asking)
                Label("Stays on this iPad", systemImage: "lock.fill").font(.chunky(16)).foregroundStyle(Color.ink.opacity(0.7))
            }
            .padding(34)
            .background(RoundedRectangle(cornerRadius: 34, style: .continuous).fill(Color.panel))
            .overlay(RoundedRectangle(cornerRadius: 34, style: .continuous).stroke(Color.ink, lineWidth: 5))
        }
        .onChange(of: voice.state) { state in
            guard state == .recording else { barFull = true; return }
            withAnimation(.linear(duration: VoiceRecorder.longest)) { barFull = false }
        }
        .alert("Remove your crash sound?", isPresented: $confirmingRemove) {
            Button("Remove it", role: .destructive) { voice.remove() }
            Button("Keep it", role: .cancel) {}
        } message: {
            Text("Crashes will pop like before.")
        }
    }

    private var message: String {
        switch voice.state {
        case .recording: return "Shout something silly!"
        case .refused: return "The microphone is switched off. A grown-up can turn it on in Settings."
        case .tooQuiet: return "I couldn't hear you. Try again, a bit louder!"
        case .failed: return "That didn't work. Try again!"
        case .ready, .asking: return voice.hasVoice ? "You'll hear this every time you crash. Tap to make a new one." : "Tap the microphone and shout something silly."
        }
    }

    private var timeLeft: some View {
        Capsule().fill(Color.ink.opacity(0.15)).frame(width: 300, height: 14)
            .overlay(alignment: .leading) {
                Capsule().fill(Color(cgColor: .hex(0xF23B3B))).frame(width: barFull ? 300 : 0, height: 14)
            }
            .opacity(voice.state == .recording ? 1 : 0)
            .accessibilityHidden(true)
    }
}
