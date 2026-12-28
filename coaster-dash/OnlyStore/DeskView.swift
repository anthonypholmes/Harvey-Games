import SwiftUI

/// Everything meant for grown-ups. All of it, apart from the first board about something locked, is behind the sum.
struct DeskView: View {
    @ObservedObject var model: GameModel
    let desk: GameModel.Desk
    @State private var step: Step

    private enum Step: Equatable { case locked, check(Step2), menu, shop, clearTrack, removeRecordings }
    /// Where the sum leads.
    private enum Step2 { case menu, shop, microphone }

    /// `passed` is for tests, which can't do sums.
    init(model: GameModel, desk: GameModel.Desk, passed: Bool = false) {
        self.model = model
        self.desk = desk
        switch desk {
        case .locked: _step = State(initialValue: passed ? .shop : .locked)
        case .menu: _step = State(initialValue: passed ? .menu : .check(.menu))
        case .microphone: _step = State(initialValue: .check(.microphone))
        }
    }

    var body: some View {
        switch step {
        case .locked: locked
        case .check(let next):
            GrownUpCheck(what: next == .microphone ? "The microphone is switched on in the iPad's Settings app." : "This part is for grown-ups.", back: "Go back", no: model.closeDesk) {
                switch next {
                case .menu: step = .menu
                case .shop: step = .shop
                case .microphone:
                    model.closeDesk()
                    UIApplication.shared.open(URL(string: UIApplication.openSettingsURLString)!)
                }
            }
        case .menu: menu
        case .shop: ShopView(shop: model.shop) { desk == .menu ? step = .menu : model.closeDesk() }
        case .clearTrack:
            sure(model.slot.isStarter ? "\(model.trackName) will go back to how it came. Changes made to it will be lost." : "Everything built on \(model.trackName) will be lost.",
                 model.slot.isStarter ? "Put it back" : "Clear it", model.startAgain)
        case .removeRecordings:
            sure("Every sound recorded on this iPad will be lost (\(model.voice.recorded.count) so far).", "Remove them", model.voice.removeAll)
        }
    }

    // MARK: For the player

    private var locked: some View {
        VStack(spacing: 20) {
            Image(systemName: "lock.fill").font(.system(size: 60, weight: .heavy)).foregroundStyle(Color.starGold).padding(.top, 6)
            Text("This is in the full game.").font(.chunky(30))
            Text("Ask a grown-up to have a look with you.").font(.chunky(22))
            HStack(spacing: 16) {
                WordButton(word: "Keep playing", symbol: "arrow.left", color: .go, text: .white, size: 24, width: 230, action: model.closeDesk)
                WordButton(word: "I'm a grown-up", symbol: "person.fill", size: 24, width: 230) {
                    model.sound.play(.tap)
                    step = .check(.shop)
                }
            }
        }
        .foregroundStyle(Color.ink)
        .board("Locked")
    }

    // MARK: For grown-ups

    private var menu: some View {
        VStack(spacing: 16) {
            row(model.everything ? "The full game (unlocked)" : "Unlock the full game", model.everything ? "checkmark.seal.fill" : "lock.open.fill", color: model.everything ? .white : .sun) { step = .shop }
            row("Privacy policy", "hand.raised.fill") { UIApplication.shared.open(Edition.privacyPolicy) }
            if model.canStartAgain {
                row(model.slot.isStarter ? "Put \(model.trackName) back" : "Clear \(model.trackName)", model.slot.isStarter ? "arrow.counterclockwise" : "trash.fill") { step = .clearTrack }
            }
            if !model.voice.recorded.isEmpty { row("Remove all recordings", "mic.slash.fill") { step = .removeRecordings } }
            WordButton(word: "Done", symbol: "checkmark", color: .build, text: .white, width: 470, action: model.closeDesk).padding(.top, 6)
        }
        .board("Grown-ups")
    }

    private func row(_ word: String, _ symbol: String, color: Color = .white, action: @escaping () -> Void) -> some View {
        WordButton(word: word, symbol: symbol, color: color, size: 22, width: 470, height: 62) {
            model.sound.play(.tap)
            action()
        }
    }

    private func sure(_ what: String, _ yes: String, _ action: @escaping () -> Void) -> some View {
        VStack(spacing: 20) {
            Text(what).font(.chunky(22)).foregroundStyle(Color.ink).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true).frame(width: 440)
            HStack(spacing: 16) {
                WordButton(word: "Keep it", symbol: "arrow.left", color: .build, text: .white, size: 23, width: 212) { step = .menu }
                WordButton(word: yes, symbol: "trash.fill", color: .spike, text: .white, size: 23, width: 212) {
                    action()
                    model.closeDesk()
                }
            }
        }
        .board("Are you sure?")
    }
}

/// What the full game has in it, and the one button that buys it.
private struct ShopView: View {
    @ObservedObject var shop: Shop
    let done: () -> Void

    private static let inside: [(String, String)] = [
        ("bird.fill", "Every piece: birds, portals, cannons, lifts and more"),
        ("map.fill", "All \(Slot.builtIn.count) tracks to ride, and room for \(Slot.mine.count) of your own"),
        ("paintpalette.fill", "Every look, block and decoration"),
        ("gift.fill", "Every silly surprise"),
    ]

    var body: some View {
        VStack(spacing: 18) {
            VStack(alignment: .leading, spacing: 14) {
                ForEach(Self.inside, id: \.1) { symbol, text in
                    HStack(spacing: 14) {
                        Image(systemName: symbol.symbol(or: "star.fill")).font(.system(size: 24, weight: .bold)).foregroundStyle(Color.build).frame(width: 40)
                        Text(text).font(.chunky(20)).fixedSize(horizontal: false, vertical: true)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .frame(width: 500, alignment: .leading)
            Text(message).font(.chunky(18)).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true).frame(width: 500).frame(minHeight: 48)
            if !shop.everything {
                if shop.state == .noStore {
                    WordButton(word: "Try again", symbol: "arrow.clockwise", color: .sun, width: 500) { Task { await shop.open() } }
                } else {
                    WordButton(word: shop.price.map { "Unlock everything for \($0)" } ?? "Asking the App Store…", symbol: "lock.open.fill", color: .go, text: .white, width: 500) { Task { await shop.buy() } }
                        .disabled(shop.price == nil || shop.state == .busy || shop.state == .waiting)
                }
            }
            HStack(spacing: 16) {
                if !shop.everything {
                    WordButton(word: "Restore a purchase", symbol: "arrow.uturn.backward", size: 20, width: 300, height: 60) { Task { await shop.restore() } }.disabled(shop.state == .busy)
                }
                WordButton(word: shop.everything ? "Done" : "Not now", symbol: shop.everything ? "checkmark" : "xmark", color: shop.everything ? .build : .white, text: shop.everything ? .white : .ink,
                           size: 20, width: shop.everything ? 500 : 184, height: 60, action: done)
            }
        }
        .foregroundStyle(Color.ink)
        .board("The full game")
        .task { if !shop.everything { await shop.open() } }
    }

    private var message: String {
        if shop.everything { return "It's all unlocked. Have fun!" }
        switch shop.state {
        case .ready, .busy: return "Pay once and it's yours. No subscription, no ads, and stars are never for sale."
        case .waiting: return "Waiting for approval. It unlocks by itself once a parent says yes."
        case .nothingToRestore: return "This Apple Account hasn't bought the full game yet."
        case .noStore: return "The App Store can't be reached. Check the internet connection."
        case .failed: return "That didn't work, and nothing was unlocked. Please try again."
        }
    }
}
