import SwiftUI

struct ContentView: View {
    @StateObject private var model = GameModel()
    @Environment(\.scenePhase) private var scenePhase
    @State private var confirmingStartAgain = false

    var body: some View {
        ZStack {
            GameView(scene: model.scene).ignoresSafeArea()
            VStack(spacing: 0) {
                topBar
                Spacer()
                if model.mode == .build { BuildBar(model: model) }
            }
            .padding(.horizontal, 14)
            .padding(.top, 12)
            .padding(.bottom, 16)
            .ignoresSafeArea()
            if model.choosingTrack { TrackPicker(model: model) }
            if model.inGarage { GarageView(model: model) }
            if model.inStudio { StudioView(model: model, voice: model.voice) }
            if let result = model.result { ResultPanel(model: model, result: result) }
        }
        .animation(.easeOut(duration: 0.2), value: model.mode)
        .animation(.spring(response: 0.35, dampingFraction: 0.7), value: model.result)
        .animation(.easeOut(duration: 0.15), value: model.choosingTrack)
        .animation(.easeOut(duration: 0.15), value: model.inGarage)
        .animation(.easeOut(duration: 0.15), value: model.inStudio)
        .statusBarHidden()
        .guardsScreenEdges()
        .onChange(of: scenePhase) { phase in
            guard phase != .active else { return model.playMusic() }
            model.scene.endStroke()
            model.save()
            model.sound.stopRepeating()
            model.sound.music(nil)
            if model.voice.state == .recording { model.voice.cancel() }
        }
        .alert(model.slot.isStarter ? "Put \(model.slot.name) back how it was?" : "Clear \(model.slot.name)?",
               isPresented: $confirmingStartAgain) {
            Button(model.slot.isStarter ? "Put it back" : "Clear it", role: .destructive) { model.startAgain() }
            Button("Keep my track", role: .cancel) {}
        } message: {
            Text("Everything you built on this track will go.")
        }
    }

    private var topBar: some View {
        HStack(spacing: 10) {
            if model.mode == .build {
                Button { model.choosingTrack = true } label: {
                    Label(model.slot.name, systemImage: "map.fill").font(.chunky(20)).lineLimit(1)
                        .padding(.horizontal, 16).frame(height: 56)
                }
                Button { model.nextTheme() } label: {
                    Label(model.theme.name, systemImage: "paintpalette.fill").font(.chunky(20)).lineLimit(1)
                        .padding(.horizontal, 16).frame(height: 56)
                }
                .accessibilityLabel("Change look. Now \(model.theme.name)")
                square(model.slot.isStarter ? "arrow.counterclockwise" : "trash.fill", "Start again") { confirmingStartAgain = true }
                Button { model.openGarage() } label: {
                    HStack(spacing: 8) {
                        Image(systemName: "car.fill")
                        Image(systemName: "star.fill").foregroundStyle(Color.starGold)
                        Text("\(model.garage.stars)").monospacedDigit()
                    }
                    .font(.chunky(20)).padding(.horizontal, 16).frame(height: 56)
                }
                .accessibilityLabel("Garage. \(model.garage.stars) stars to spend")
            } else {
                Label("\(model.starsCollected) / \(model.starTotal)", systemImage: "star.fill")
                    .font(.chunky(24)).monospacedDigit()
                    .foregroundStyle(.yellow)
                    .padding(.horizontal, 18).frame(height: 56)
                    .background(Capsule().fill(Color.ink.opacity(0.8)))
                    .accessibilityLabel("\(model.starsCollected) of \(model.starTotal) stars")
            }
            Spacer(minLength: 0)
            if model.saveFailed {
                Text("Not saved: is the iPad full?").font(.chunky(16)).foregroundStyle(.white)
                    .padding(10).background(Capsule().fill(.red))
            }
            if model.mode == .ride, model.ghost != nil {
                square(model.racing ? "flag.2.crossed.fill" : "flag.2.crossed", model.racing ? "Hide your best ride" : "Race your best ride") { model.toggleGhost() }
            }
            if model.mode == .build { square("mic.fill", "Sound studio") { model.openStudio() } }
            if model.sound.hasMusic {
                Button { model.musicOff.toggle() } label: {
                    Image(systemName: "music.note").font(.system(size: 24, weight: .bold)).frame(width: 60, height: 56).opacity(model.musicOff ? 0.35 : 1)
                }
                .accessibilityLabel(model.musicOff ? "Turn music on" : "Turn music off")
            }
            square(model.muted ? "speaker.slash.fill" : "speaker.wave.2.fill", model.muted ? "Turn sound on" : "Turn sound off") { model.muted.toggle() }
            Button { model.mode == .build ? model.play() : model.edit() } label: {
                Label(model.mode == .build ? "PLAY" : "EDIT", systemImage: model.mode == .build ? "play.fill" : "hammer.fill")
                    .font(.chunky(26)).frame(width: 156, height: 56)
            }
            .buttonStyle(ChunkyStyle(color: model.mode == .build ? .go : .build, text: .white))
        }
        .buttonStyle(ChunkyStyle())
    }

    private func square(_ symbol: String, _ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 24, weight: .bold)).frame(width: 60, height: 56)
        }
        .accessibilityLabel(label)
    }
}

/// Shown after the finish flag.
struct ResultPanel: View {
    @ObservedObject var model: GameModel
    let result: GameModel.Result

    private var race: String {
        let time = String(format: "%.1f", result.seconds)
        guard let best = result.best else { return "\(time) seconds. Replay to race yourself!" }
        if result.seconds < best { return "New best: \(time) seconds!" }
        if result.seconds == best { return "\(time) seconds, as fast as your best!" }
        return "\(time) seconds. Your best is \(String(format: "%.1f", best))"
    }

    var body: some View {
        VStack(spacing: 18) {
            Text("You did it!").font(.chunky(52)).foregroundStyle(Color.ink)
            if result.total > 0 {
                Label("\(result.stars) of \(result.total) stars", systemImage: "star.fill")
                    .font(.chunky(30)).foregroundStyle(Color.starGold)
            }
            if result.earned > 0 {
                Text("+\(result.earned) for your garage!").font(.chunky(24)).foregroundStyle(Color.ink)
            }
            Label(race, systemImage: "stopwatch.fill").font(.chunky(24)).foregroundStyle(Color.ink)
            HStack(spacing: 18) {
                Button { model.replay() } label: {
                    Label("Replay", systemImage: "arrow.clockwise").font(.chunky(28)).frame(width: 190, height: 76)
                }
                .buttonStyle(ChunkyStyle(color: .go, text: .white))
                Button { model.edit() } label: {
                    Label("Edit", systemImage: "hammer.fill").font(.chunky(28)).frame(width: 190, height: 76)
                }
                .buttonStyle(ChunkyStyle(color: .build, text: .white))
                Button { model.openGarage() } label: {
                    Label("Garage", systemImage: "car.fill").font(.chunky(28)).frame(width: 190, height: 76)
                }
                .buttonStyle(ChunkyStyle(color: .yellow))
            }
        }
        .padding(34)
        .background(RoundedRectangle(cornerRadius: 34, style: .continuous).fill(Color.panel))
        .overlay(RoundedRectangle(cornerRadius: 34, style: .continuous).stroke(Color.ink, lineWidth: 5))
        .transition(.scale(scale: 0.7).combined(with: .opacity))
    }
}

/// Every track with a little picture of it.
struct TrackPicker: View {
    @ObservedObject var model: GameModel

    var body: some View {
        ZStack {
            Color.black.opacity(0.45).ignoresSafeArea().onTapGesture { model.choosingTrack = false }
            HStack(alignment: .top, spacing: 24) {
                column("Pick a track", Slot.builtIn)
                column("My tracks", Slot.mine)
            }
            .frame(maxHeight: 620)
            .padding(28)
            .background(RoundedRectangle(cornerRadius: 34, style: .continuous).fill(Color.panel))
            .overlay(RoundedRectangle(cornerRadius: 34, style: .continuous).stroke(Color.ink, lineWidth: 5))
        }
    }

    private func column(_ title: String, _ slots: [Slot]) -> some View {
        VStack(spacing: 14) {
            Text(title).font(.chunky(30)).foregroundStyle(Color.ink)
            ScrollView {
                LazyVStack(spacing: 14) { ForEach(slots) { button($0) } }.padding(4).padding(.bottom, 6)
            }
            .frame(width: 466)
        }
    }

    private func button(_ slot: Slot) -> some View {
        Button { model.choose(slot) } label: {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(slot.name).font(.chunky(20)).lineLimit(1)
                    if slot.isStarter {
                        Label("\(model.garage.foundCount(on: slot)) of \(slot.original.starCount)", systemImage: "star.fill")
                            .font(.chunky(15)).foregroundStyle(Color.starGold)
                    }
                }
                .frame(width: 172, alignment: .leading)
                TrackPreview(level: model.preview(slot))
            }
            .padding(10)
        }
        .buttonStyle(ChunkyStyle(color: slot == model.slot ? .yellow : .white))
    }
}

private struct TrackPreview: View {
    let level: Level

    var body: some View {
        let theme = Theme.of(level.theme), used = level.used
        Canvas { context, size in
            let w = size.width / CGFloat(used.columns), h = size.height / CGFloat(used.rows)
            for (index, tile) in level.tiles.enumerated() where tile != .air {
                let row = CGFloat(used.rows - 1 - index / Level.columns)
                let square = CGRect(x: CGFloat(index % Level.columns) * w, y: row * h, width: w + 0.3, height: h + 0.3)
                context.fill(Path(square), with: .color(tile == .block || tile.isRamp ? Color(cgColor: Material.color(level.materials[index], theme)) : color(tile, theme)))
            }
        }
        .frame(width: 250, height: 48)
        .background(Color(cgColor: theme.skyTop))
        .clipShape(RoundedRectangle(cornerRadius: 10))
    }

    private func color(_ tile: Tile, _ theme: Theme) -> Color {
        switch tile {
        case .air, .block, .rampUp, .rampDown: return .clear
        case .spikes: return .red
        case .jumpPad: return .orange
        case .boost: return .blue
        case .slime: return .green
        case .portal: return .purple
        case .star: return .yellow
        case .finish: return .white
        case .checkpoint: return .mint
        case .loop: return .red
        case .tunnel, .cannon: return .gray
        case .lift: return .teal
        case .warpOrange, .warpBlue, .warpGreen, .warpPink, .warpYellow, .warpRed: return Color(cgColor: .hex(TileArt.warpColor(tile)))
        default: return .pink
        }
    }
}
