import SwiftUI

/// Where he spends his stars. Tapping something tries it on; a second, bigger button buys it.
struct GarageView: View {
    @ObservedObject var model: GameModel
    @State private var kind = GarageKind.cart

    var body: some View {
        ZStack {
            Page(title: "Garage", back: model.closeGarage) {
                StarChip(text: "\(model.garage.stars)").accessibilityLabel("\(model.garage.stars) stars to spend")
            } content: {
                HStack(alignment: .top, spacing: 22) {
                    mirror
                    VStack(spacing: 16) {
                        tabs
                        shelf
                    }
                    .padding(18)
                    .board(padding: 0)
                }
                .padding(.bottom, 9)
            }
            if let cart = model.paintingCart { PaintView(model: model, painting: model.garage.painting(cart)).transition(.scale(scale: 0.9).combined(with: .opacity)) }
        }
        .animation(.spring(response: 0.3, dampingFraction: 0.8), value: model.paintingCart)
    }

    /// The cart as it would look, and the button that goes with it.
    private var mirror: some View {
        VStack(spacing: 18) {
            ZStack(alignment: .bottom) {
                LinearGradient(colors: [Color(cgColor: Theme.of(.park).skyTop), Color(cgColor: Theme.of(.park).skyBottom)], startPoint: .top, endPoint: .bottom)
                HStack(spacing: 0) {
                    ForEach(0..<4, id: \.self) { _ in
                        Image(decorative: Pictures.keep("guide ground") { TileArt.block(Theme.of(.park).look, top: true, bottom: false) }, scale: 2).resizable().frame(width: 74.5, height: 74)
                    }
                }
                TrailRow(trail: model.outfit.trail, side: 34).offset(x: -98, y: -124)
                // The picture has a little room under the wheels.
                Picture(outfit: model.outfit, pixels: 560).frame(height: 290).offset(x: 14, y: -72 + 290 * -CartArt.frame.minY / CartArt.frame.height)
            }
            .frame(width: 290, height: 370)
            .clipShape(RoundedRectangle(cornerRadius: 34, style: .continuous))
            .board(padding: 0)
            if let item = model.tryingOn {
                let short = item.price - model.garage.stars
                Button { model.buy() } label: {
                    Label(short > 0 ? "\(short) more to go" : "Buy for \(item.price)", systemImage: "star.fill")
                        .font(.chunky(26)).frame(width: 290, height: 76)
                }
                .buttonStyle(ChunkyStyle(color: short > 0 ? Color(white: 0.85) : .go, text: short > 0 ? .ink : .white))
                .allowsHitTesting(short <= 0)
            } else {
                HStack(spacing: 14) {
                    WordButton(word: "Paint", symbol: "paintbrush.fill", color: .sun, size: 24, width: 138, height: 76) { model.startPainting() }
                    WordButton(word: "Name", symbol: "pencil", size: 24, width: 138, height: 76) { model.renameCart() }
                }
                .opacity(model.outfit.cart.isPainted ? 1 : 0).disabled(!model.outfit.cart.isPainted)
            }
        }
    }

    private var tabs: some View {
        HStack(spacing: 10) {
            ForEach(GarageKind.allCases, id: \.self) { one in
                Button {
                    kind = one
                    model.sound.play(.tap)
                } label: {
                    Text(one.name).font(.chunky(23)).frame(maxWidth: .infinity).frame(height: 56)
                }
                .buttonStyle(ChunkyStyle(color: kind == one ? .sun : .white))
                .accessibilityAddTraits(kind == one ? .isSelected : [])
            }
        }
    }

    private var shelf: some View {
        ScrollView {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 128), spacing: 14)], spacing: 18) {
                ForEach(kind.shelf(model.garage), id: \.key) { card($0) }
            }
            .padding(4)
            .padding(.bottom, 6)
        }
        .frame(maxHeight: .infinity)
    }

    private func card(_ item: any GarageItem) -> some View {
        let has = model.garage.has(item), on = model.outfit.item(kind).id == item.id
        return Button { model.pick(item) } label: {
            VStack(spacing: 4) {
                Group {
                    if let trail = item as? Trail, !trail.pictures.isEmpty {
                        TrailRow(trail: trail, side: 32)
                    } else {
                        Picture(outfit: wearing(item), pixels: 260, frame: kind == .hat ? CartArt.frame : Self.noHat)
                    }
                }
                .frame(height: 104)
                Text(item.name).font(.chunky(18)).lineLimit(1).minimumScaleFactor(0.7)
                if has {
                    Image(systemName: "checkmark.circle.fill").font(.chunky(18)).foregroundStyle(Color.go)
                } else {
                    Label("\(item.price)", systemImage: "star.fill").font(.chunky(18)).foregroundStyle(on ? Color.ink : Color.starGold)
                }
            }
            .frame(maxWidth: .infinity).frame(height: 172)
        }
        .buttonStyle(ChunkyStyle(color: on ? .sun : .white))
        .accessibilityLabel(has ? "\(item.name), yours" : "\(item.name), \(item.price) stars")
        .accessibilityAddTraits(on ? .isSelected : [])
    }

    /// A closer look, for the shelves where the hat is left off.
    private static let noHat = CGRect(x: -0.3, y: -0.06, width: 1.6, height: 1.28)

    private func wearing(_ item: any GarageItem) -> Outfit {
        var outfit = model.outfit
        outfit.hat = Hat.all[0]
        outfit.put(on: item)
        return outfit
    }
}

/// The dressed-up cart as a still picture.
private struct Picture: View {
    let outfit: Outfit
    let pixels: Int
    var frame = CartArt.frame

    var body: some View {
        Image(decorative: CartArt.layer(pixels: pixels, frame: frame) { CartArt.draw(outfit, $0) }, scale: 2).resizable().scaledToFit()
    }
}

/// A few pieces of a trail side by side.
private struct TrailRow: View {
    let trail: Trail
    let side: CGFloat

    var body: some View {
        HStack(spacing: 0) {
            ForEach(0..<(trail.pictures.isEmpty ? 0 : 3), id: \.self) { i in
                Image(decorative: Drawing.square(96, trail.pictures[i % trail.pictures.count]), scale: 2)
                    .resizable().frame(width: side, height: side)
            }
        }
    }
}
