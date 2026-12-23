import SwiftUI

/// Shown after the finish flag. Each thing he won pops in, one after another.
struct FinishView: View {
    @ObservedObject var model: GameModel
    let result: GameModel.Result
    @State private var shown = 0
    @Environment(\.accessibilityReduceMotion) private var still

    private var isBest: Bool { result.best.map { result.seconds < $0 } ?? true }

    private struct Prize { let symbol: String, big: String, small: String, color: Color }

    private var prizes: [Prize] {
        var all: [Prize] = []
        if result.total > 0 { all.append(Prize(symbol: "star.fill", big: "\(result.stars)/\(result.total)", small: result.stars == result.total ? "Every star!" : "Stars", color: .sun)) }
        all.append(Prize(symbol: "stopwatch.fill", big: String(format: "%.1f s", result.seconds),
                         small: isBest ? "Your best yet!" : String(format: "Your best is %.1f", result.best ?? result.seconds), color: isBest ? .go : .white))
        if result.earned > 0 { all.append(Prize(symbol: "car.fill", big: "+\(result.earned)", small: "For your garage", color: .sun)) }
        return all
    }

    var body: some View {
        VStack(spacing: 26) {
            HStack(spacing: 18) {
                ForEach(Array(prizes.enumerated()), id: \.offset) { index, prize in
                    let out = index < shown
                    VStack(spacing: 6) {
                        Image(systemName: prize.symbol).font(.system(size: 44, weight: .heavy))
                        Text(prize.big).font(.chunky(42)).monospacedDigit()
                        Text(prize.small).font(.chunky(18))
                    }
                    .lineLimit(1).minimumScaleFactor(0.7)
                    .foregroundStyle(prize.color == .go ? Color.white : .ink)
                    .padding(.horizontal, 8).frame(width: 196, height: 164)
                    .background(RoundedRectangle(cornerRadius: 24, style: .continuous).fill(prize.color))
                    .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).stroke(Color.ink, lineWidth: 3))
                    .scaleEffect(out || still ? 1 : 0.3).opacity(out ? 1 : 0)
                    .accessibilityElement(children: .combine)
                }
            }
            HStack(spacing: 16) {
                WordButton(word: "Home", symbol: "house.fill", width: 170, action: model.goHome)
                WordButton(word: "Again", symbol: "arrow.clockwise", color: model.rodeFromTracks && model.next != nil ? .white : .go,
                           text: model.rodeFromTracks && model.next != nil ? .ink : .white, width: 190, action: model.replay)
                if !model.rodeFromTracks {
                    WordButton(word: "Build", symbol: "hammer.fill", color: .build, text: .white, width: 190, action: model.edit)
                } else if model.next != nil {
                    WordButton(word: "Next", symbol: "forward.fill", color: .go, text: .white, width: 190, action: model.rideNext)
                }
            }
        }
        .board("You did it!", padding: 30)
        .task {
            for count in 1...prizes.count {
                try? await Task.sleep(nanoseconds: 280_000_000)
                guard !Task.isCancelled else { return }
                withAnimation(.spring(response: 0.35, dampingFraction: 0.55)) { shown = count }
                model.sound.play(.star)
            }
        }
    }
}

/// The ride waits while this is up.
struct PauseView: View {
    @ObservedObject var model: GameModel

    var body: some View {
        VStack(spacing: 18) {
            Button { model.resume() } label: {
                Label("Keep riding", systemImage: "play.fill").font(.chunky(36)).frame(width: 396, height: 100)
            }
            .buttonStyle(ChunkyStyle(color: .go, text: .white, corner: 26))
            HStack(spacing: 16) {
                WordButton(word: "Start again", symbol: "arrow.clockwise", size: 23, width: 190, action: model.replay)
                WordButton(word: "Build", symbol: "hammer.fill", color: .build, text: .white, size: 23, width: 190, action: model.edit)
            }
            HStack(spacing: 16) {
                WordButton(word: "Home", symbol: "house.fill", size: 23, width: 190, action: model.goHome)
                WordButton(word: "Settings", symbol: "gearshape.fill", size: 23, width: 190) { model.openSettings() }
            }
            if model.ghost != nil {
                Button { model.toggleGhost() } label: {
                    HStack {
                        Label("Race my best ride", systemImage: "flag.2.crossed.fill")
                        Spacer()
                        Image(systemName: model.racing ? "checkmark.square.fill" : "square").foregroundStyle(model.racing ? Color.go : .ink)
                    }
                    .font(.chunky(22)).padding(.horizontal, 18).frame(width: 396, height: 62)
                }
                .buttonStyle(ChunkyStyle())
                .accessibilityValue(model.racing ? "On" : "Off")
            }
        }
        .board("Paused")
    }
}

/// 3, 2, 1 before the ride carries on, so he isn't caught out.
struct CountdownView: View {
    let count: Int

    var body: some View {
        Text("\(count)").font(.chunky(150)).foregroundStyle(.white)
            .frame(width: 230, height: 230)
            .background(Circle().fill(Color.spike)).overlay(Circle().stroke(Color.ink, lineWidth: 8))
            .id(count).transition(.asymmetric(insertion: .scale(scale: 1.4).combined(with: .opacity), removal: .opacity))
            .allowsHitTesting(false)
    }
}
