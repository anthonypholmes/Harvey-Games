import SwiftUI

/// Four pictures that show how it all works, with hardly any words. He can skip it.
struct GuideView: View {
    @ObservedObject var model: GameModel
    @State private var page = 0

    private static let words = ["Tap to jump!", "Grab stars. Reach the flag!", "Pick a piece. Draw with your finger!", "Spend stars in your garage!"]

    var body: some View {
        VStack(spacing: 20) {
            GuidePicture(page: page, outfit: model.outfit)
                .frame(width: 560, height: 308)
                .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).stroke(Color.ink, lineWidth: 3))
                .id(page).transition(.opacity)
            Text(Self.words[page]).font(.chunky(30)).foregroundStyle(Color.ink).frame(height: 38)
            HStack {
                WordButton(word: "Skip", symbol: "xmark", size: 22, width: 140, height: 64) { model.closeGuide() }.opacity(page < 3 ? 1 : 0).disabled(page == 3)
                Spacer()
                HStack(spacing: 10) {
                    ForEach(0..<4, id: \.self) { Circle().fill($0 == page ? Color.spike : Color.ink.opacity(0.25)).frame(width: 14, height: 14) }
                }
                .accessibilityHidden(true)
                Spacer()
                WordButton(word: page < 3 ? "Next" : "Play!", symbol: "play.fill", color: .go, text: .white, size: 24, width: 140, height: 64) {
                    model.sound.play(.tap)
                    if page < 3 { withAnimation(.easeOut(duration: 0.2)) { page += 1 } } else { model.closeGuide() }
                }
            }
            .frame(width: 560)
        }
        .board("How to play")
    }
}

private struct GuidePicture: View {
    let page: Int
    @State private var moved = false
    /// Drawn once: a new picture halfway through a movement would fade in instead of moving.
    @State private var cart: CGImage
    @Environment(\.accessibilityReduceMotion) private var still

    private static let look = Theme.of(.park).look
    private static let side: CGFloat = 56

    init(page: Int, outfit: Outfit) {
        self.page = page
        _cart = State(initialValue: CartArt.layer { CartArt.draw(outfit, $0, mouth: page == 0 ? .wow : .smile) })
    }

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            Backdrop()
            HStack(spacing: 0) {
                ForEach(0..<10, id: \.self) { _ in Image(decorative: Pictures.keep("guide ground") { TileArt.block(Self.look, top: true, bottom: false) }, scale: 2).resizable().frame(width: Self.side + 0.5, height: Self.side) }
            }
            scene
        }
        .onAppear {
            guard !still else { return }
            withAnimation(.easeInOut(duration: 0.7).repeatForever(autoreverses: true)) { moved = true }
        }
        .accessibilityHidden(true)
    }

    @ViewBuilder private var scene: some View {
        switch page {
        case 0:
            tile(.spikes, 5, 1, 1.2)
            rider(x: 3.9, y: moved || still ? 3 : 1.4, size: 2)
            hand(7.6, moved ? 1.7 : 2.1)
        case 1:
            ForEach(0..<3, id: \.self) { i in tile(.star, 3.9 + CGFloat(i) * 1.1, 1.3 + (moved ? 0.12 : 0), 1) }
            tile(.finish, 7.6, 1, 2)
            rider(x: 1.2, y: 1, size: 2)
        case 2:
            ForEach(0..<4, id: \.self) { i in tile(.block, 2.6 + CGFloat(i), 2.2, 1) }
            tile(.star, 5.1, 3.3, 1)
            hand(moved ? 6.2 : 3, 1.3)
        default:
            rider(x: 1.4, y: 1, size: 3)
            ForEach(0..<3, id: \.self) { i in
                Image(decorative: Pictures.keep("guide hat \(i)") {
                    CartArt.layer(pixels: 200, frame: CGRect(x: 0, y: 0.75, width: 1, height: 1.05)) { Hat.all[[1, 3, 5][i]].draw($0) }
                }, scale: 2).resizable()
                    .frame(width: 1.4 * Self.side, height: 1.47 * Self.side).offset(x: (4.7 + CGFloat(i) * 1.7) * Self.side, y: -(1.5 + (moved == (i == 1) ? 0.25 : 0)) * Self.side)
            }
        }
    }

    private func tile(_ tile: Tile, _ x: CGFloat, _ y: CGFloat, _ size: CGFloat) -> some View {
        Image(decorative: Pictures.keep("guide \(tile)") { TileArt.icon(tile, Self.look) }, scale: 2).resizable().frame(width: size * Self.side, height: size * Self.side).offset(x: x * Self.side, y: -y * Self.side)
    }

    private func rider(x: CGFloat, y: CGFloat, size: CGFloat) -> some View {
        let frame = CartArt.frame, side = size * Self.side
        return Image(decorative: cart, scale: 2).resizable()
            .frame(width: frame.width * side, height: frame.height * side)
            .offset(x: x * Self.side + frame.minX * side, y: -y * Self.side - frame.minY * side)
    }

    private func hand(_ x: CGFloat, _ y: CGFloat) -> some View {
        Image(systemName: "hand.point.up.left.fill").font(.system(size: 76, weight: .bold)).foregroundStyle(.white)
            .shadow(color: .ink, radius: 0, x: 3, y: 3).shadow(color: .ink, radius: 0, x: -2, y: -2)
            .offset(x: x * Self.side, y: -y * Self.side)
    }
}
