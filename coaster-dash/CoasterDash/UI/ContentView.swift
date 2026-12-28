import SwiftUI

struct ContentView: View {
    @StateObject private var model = GameModel()
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        RootView(model: model)
            .statusBarHidden()
            .guardsScreenEdges()
            .onAppear { model.playMusic() }
            .task { await Task.detached(priority: .utility) { _ = ParkHills.picture }.value }
            .onChange(of: scenePhase) { phase in
                if phase == .active { model.playMusic() } else { model.leaveApp() }
            }
    }
}

/// Every screen, with whatever is open on top of it.
struct RootView: View {
    @ObservedObject var model: GameModel

    var body: some View {
        ZStack {
            GameView(scene: model.scene, title: model.titleScene, place: model.place, typing: model.naming != nil).ignoresSafeArea()
            if model.place == .game { track } else { page.modifier(FillsBigScreens()) }
            Group {
                if model.paused, !model.inSettings { PauseView(model: model).overDimmed(model.resume).transition(pop) }
                if let count = model.countdown { CountdownView(count: count) }
                if let result = model.result { FinishView(model: model, result: result).transition(pop) }
                if model.inSettings { SettingsView(model: model, voice: model.voice).overDimmed(model.closeSettings).transition(pop) }
                if let desk = model.desk { DeskView(model: model, desk: desk).overDimmed(model.closeDesk).transition(pop) }
                if let naming = model.naming { NameView(model: model, naming: naming).transition(pop) }
                if model.inGuide { GuideView(model: model).overDimmed().transition(pop) }
            }
            .ignoresSafeArea()
            .modifier(FillsBigScreens())
            SpikeWipe(covering: model.$wiping).ignoresSafeArea().allowsHitTesting(model.wiping).accessibilityHidden(true)
        }
        .animation(.spring(response: 0.32, dampingFraction: 0.75), value: model.result)
        .animation(.spring(response: 0.3, dampingFraction: 0.8), value: model.paused)
        .animation(.spring(response: 0.3, dampingFraction: 0.8), value: model.inSettings)
        .animation(.spring(response: 0.3, dampingFraction: 0.8), value: model.desk)
        .animation(.spring(response: 0.3, dampingFraction: 0.8), value: model.inGuide)
        .animation(.spring(response: 0.3, dampingFraction: 0.8), value: model.naming)
        .animation(.easeOut(duration: 0.2), value: model.mode)
        .animation(.easeOut(duration: 0.15), value: model.flying)
        .animation(.easeOut(duration: 0.15), value: model.countdown)
    }

    private var pop: AnyTransition { .scale(scale: 0.85).combined(with: .opacity) }

    @ViewBuilder private var page: some View {
        switch model.place {
        case .home: HomeView(model: model)
        case .tracks: TracksView(model: model)
        case .garage: GarageView(model: model)
        case .studio: StudioView(model: model, voice: model.voice)
        case .game: EmptyView()
        }
    }

    private var track: some View {
        VStack(spacing: 0) {
            Group { if model.mode == .build { buildTop } else { rideTop } }
                .padding(.horizontal, 20).padding(.top, 16)
            Spacer()
            if model.mode == .build { BuildBar(model: model).transition(.move(edge: .bottom)) }
            // In the middle, away from both thumbs, so he doesn't hop off by mistake.
            if model.mode == .ride, model.flying, model.result == nil {
                VStack(spacing: 14) {
                    if !model.canFly {
                        Text("Hold to fly up!").font(.chunky(30)).foregroundStyle(.white)
                            .padding(.horizontal, 26).frame(height: 58).background(Capsule().fill(Color.ink.opacity(0.88)))
                            .allowsHitTesting(false)
                    }
                    WordButton(word: "Hop off", symbol: "arrow.down.circle.fill", color: .sun, width: 210, height: 72, action: model.hopOff)
                }
                .padding(.bottom, 26)
                .transition(.scale(scale: 0.6).combined(with: .opacity))
            }
        }
        .ignoresSafeArea()
    }

    private var buildTop: some View {
        HStack(spacing: 12) {
            IconButton(symbol: "house.fill", label: "Home", action: model.goHome)
            WordButton(word: model.trackName, symbol: "map.fill", size: 20, height: 56) { model.openTracks(.build) }
                .accessibilityHint("Pick another track")
            if !model.slot.isStarter { IconButton(symbol: "pencil", label: "Name this track") { model.rename(model.slot) } }
            WordButton(word: model.theme.name, symbol: "paintpalette.fill", size: 20, height: 56) { model.nextTheme() }
                .accessibilityLabel("Change look. Now \(model.theme.name)")
            Spacer(minLength: 0)
            notSaved
            IconButton(symbol: "gearshape.fill", label: "Settings") { model.openSettings() }
            WordButton(word: "Play", symbol: "play.fill", color: .go, text: .white, width: 150, height: 56) { model.play() }
        }
    }

    private var rideTop: some View {
        HStack(spacing: 12) {
            if model.starTotal > 0 {
                StarChip(text: "\(model.starsCollected)/\(model.starTotal)").accessibilityLabel("\(model.starsCollected) of \(model.starTotal) stars")
            }
            Spacer(minLength: 0)
            notSaved
            if model.result == nil {
                if !model.rodeFromTracks { WordButton(word: "Build", symbol: "hammer.fill", color: .build, text: .white, width: 150, height: 56) { model.edit() } }
                IconButton(symbol: "pause.fill", label: "Pause", action: model.pause)
            }
        }
    }

    @ViewBuilder private var notSaved: some View {
        if model.saveFailed {
            Text("Not saved. Is the iPad full?").font(.chunky(16)).foregroundStyle(.white).padding(12).background(Capsule().fill(Color.spike))
        }
    }
}
