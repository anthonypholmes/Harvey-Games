import SwiftUI

/// Where he spends his stars. Tapping something tries it on; a second, bigger button buys it.
struct GarageView: View {
    @ObservedObject var model: GameModel
    @State private var kind = GarageKind.cart

    var body: some View {
        ZStack {
            Color.black.opacity(0.45).ignoresSafeArea().onTapGesture { model.closeGarage() }
            HStack(alignment: .top, spacing: 26) {
                mirror
                VStack(spacing: 18) {
                    tabs
                    shelf
                }
                .frame(width: 566)
            }
            .padding(26)
            .background(RoundedRectangle(cornerRadius: 34, style: .continuous).fill(Color.panel))
            .overlay(RoundedRectangle(cornerRadius: 34, style: .continuous).stroke(Color.ink, lineWidth: 5))
            if let cart = model.paintingCart { PaintView(model: model, painting: model.garage.painting(cart)) }
        }
    }

    /// The cart as it would look, and the button that goes with it.
    private var mirror: some View {
        VStack(spacing: 18) {
            Label("\(model.garage.stars)", systemImage: "star.fill")
                .font(.chunky(34)).monospacedDigit().foregroundStyle(Color.starGold)
                .accessibilityLabel("\(model.garage.stars) stars to spend")
            ZStack {
                RoundedRectangle(cornerRadius: 24, style: .continuous).fill(Color(cgColor: Theme.of(.park).skyTop))
                TrailRow(trail: model.outfit.trail, side: 34).offset(x: -98, y: 48)
                Picture(outfit: model.outfit, pixels: 512).frame(height: 262).offset(x: 18)
            }
            .frame(width: 280, height: 290)
            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).stroke(Color.ink, lineWidth: 3))
            if let item = model.tryingOn {
                let short = item.price - model.garage.stars
                Button { model.buy() } label: {
                    Label(short > 0 ? "\(short) more to go" : "Buy for \(item.price)", systemImage: "star.fill")
                        .font(.chunky(26)).frame(width: 280, height: 76)
                }
                .buttonStyle(ChunkyStyle(color: short > 0 ? Color(white: 0.85) : .go, text: short > 0 ? .ink : .white))
                .disabled(short > 0)
            } else {
                HStack(spacing: 12) {
                    let painted = model.outfit.cart.isPainted
                    if painted {
                        Button { model.startPainting() } label: {
                            Label("Paint", systemImage: "paintbrush.fill").font(.chunky(24)).frame(width: 134, height: 76)
                        }
                        .buttonStyle(ChunkyStyle(color: .yellow))
                    }
                    Button { model.closeGarage() } label: {
                        Label("Done", systemImage: "checkmark").font(.chunky(painted ? 24 : 28)).frame(width: painted ? 134 : 280, height: 76)
                    }
                    .buttonStyle(ChunkyStyle(color: .build, text: .white))
                }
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
                    Text(one.name).font(.chunky(22)).frame(width: 106, height: 54)
                }
                .buttonStyle(ChunkyStyle(color: kind == one ? .yellow : .white))
                .accessibilityAddTraits(kind == one ? .isSelected : [])
            }
            Button { model.closeGarage() } label: {
                Image(systemName: "xmark").font(.system(size: 22, weight: .black)).frame(width: 56, height: 54)
            }
            .buttonStyle(ChunkyStyle(color: .white))
            .accessibilityLabel("Close the garage")
        }
    }

    private var shelf: some View {
        ScrollView {
            LazyVGrid(columns: Array(repeating: GridItem(.fixed(130), spacing: 14), count: 4), spacing: 16) {
                ForEach(kind.shelf(model.garage), id: \.key) { card($0) }
            }
            .padding(4)
            .padding(.bottom, 6)
        }
        .frame(height: 400)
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
            .frame(width: 130, height: 172)
        }
        .buttonStyle(ChunkyStyle(color: on ? .yellow : .white))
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
