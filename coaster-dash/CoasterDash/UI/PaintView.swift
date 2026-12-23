import SwiftUI

/// Finger painting on a cart. He can go over the edges, to give it wings or horns.
struct PaintView: View {
    @ObservedObject var model: GameModel
    @State var painting: Painting
    @State private var color: UInt32 = 0xFF4D4D
    @State private var tool = Tool.brush(0.08)
    @State private var past: [Painting] = []
    @State private var stroke: Painting.Stroke?
    /// The finished strokes, so a new one only has to be drawn on top.
    @State private var finished: CGImage?
    @State private var showing: CGImage?

    private enum Tool: Hashable { case brush(Double), eraser, bucket }

    private static let colors: [UInt32] = [0xFF4D4D, 0xFF9A1F, 0xFFD93B, 0x3DC45A, 0x2F8CFF, 0x9A55F0,
                                           0xFF7AB8, 0x5FE0FF, 0x7A4B2E, 0xF1F3FA, 0x9AA3B5, 0x2A2140]
    private static let height: CGFloat = 560
    private static let scale = height / CartArt.frame.height
    private static let pixels = 760

    var body: some View {
        ZStack {
            Color.black.opacity(0.5).ignoresSafeArea()
            HStack(spacing: 26) {
                paper
                VStack(spacing: 20) {
                    LazyVGrid(columns: Array(repeating: GridItem(.fixed(68), spacing: 12), count: 4), spacing: 14) {
                        ForEach(Self.colors, id: \.self) { swatch($0) }
                    }
                    HStack(spacing: 12) {
                        ForEach([0.04, 0.08, 0.17], id: \.self) { size in
                            button(.brush(size), "Brush") { Circle().fill(Color.ink).frame(width: size * 190 + 4, height: size * 190 + 4) }
                        }
                    }
                    HStack(spacing: 12) {
                        button(.bucket, "Colour the whole cart") { Image(systemName: "drop.fill").font(.system(size: 30, weight: .bold)).foregroundStyle(Color(cgColor: .hex(color))) }
                        button(.eraser, "Rubber") { Image(systemName: "eraser.fill").font(.system(size: 28, weight: .bold)) }
                        Button(action: undo) { Image(systemName: "arrow.uturn.backward").font(.system(size: 26, weight: .bold)).frame(width: 95, height: 68) }
                            .buttonStyle(ChunkyStyle(color: .white))
                            .disabled(past.isEmpty).opacity(past.isEmpty ? 0.45 : 1)
                            .accessibilityLabel("Undo")
                    }
                    Spacer(minLength: 0)
                    Button { model.stopPainting() } label: {
                        Label("Done", systemImage: "checkmark").font(.chunky(28)).frame(width: 309, height: 76)
                    }
                    .buttonStyle(ChunkyStyle(color: .build, text: .white))
                }
                .frame(width: 312, height: Self.height)
            }
            .padding(26)
            .background(RoundedRectangle(cornerRadius: 34, style: .continuous).fill(.white))
            .overlay(RoundedRectangle(cornerRadius: 34, style: .continuous).stroke(Color.ink, lineWidth: 5))
        }
        .onAppear(perform: redraw)
    }

    private var paper: some View {
        ZStack {
            Color(cgColor: Theme.of(.park).skyTop)
            picture(CartArt.layer(pixels: Self.pixels) { CartArt.blank($0, painting.box) })
            if let showing { picture(showing) }
            // His face goes on top, so he can see what it will cover.
            picture(CartArt.layer(pixels: Self.pixels) { c in
                var faceOnly = model.outfit
                faceOnly.cart = Cart(id: "", name: "", price: 0) { _ in }
                faceOnly.hat = Hat.all[0]
                CartArt.draw(faceOnly, c)
            })
            .allowsHitTesting(false)
        }
        .frame(width: Self.height * CartArt.frame.width / CartArt.frame.height, height: Self.height)
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).stroke(Color.ink, lineWidth: 3))
        .contentShape(Rectangle())
        .gesture(DragGesture(minimumDistance: 0).onChanged { draw(at: $0.location) }.onEnded { _ in finish() })
        .accessibilityLabel("Your cart to paint")
    }

    private func picture(_ image: CGImage) -> some View { Image(decorative: image, scale: 2).resizable() }

    private func swatch(_ one: UInt32) -> some View {
        Button {
            color = one
            if tool == .eraser { tool = .brush(0.08) }
            model.sound.play(.tap)
        } label: {
            RoundedRectangle(cornerRadius: 18, style: .continuous).fill(Color(cgColor: .hex(one))).frame(width: 68, height: 60)
                .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color.ink, lineWidth: color == one ? 6 : 2))
                .scaleEffect(color == one ? 1.08 : 1)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Colour \(Self.colors.firstIndex(of: one)! + 1)")
        .accessibilityAddTraits(color == one ? .isSelected : [])
    }

    private func button<Picture: View>(_ one: Tool, _ label: String, @ViewBuilder _ picture: () -> Picture) -> some View {
        Button {
            tool = one
            model.sound.play(.tap)
        } label: { picture().frame(width: 95, height: 68) }
            .buttonStyle(ChunkyStyle(color: tool == one ? .yellow : .white))
            .accessibilityLabel(label)
            .accessibilityAddTraits(tool == one ? .isSelected : [])
    }

    // MARK: Painting

    private func draw(at point: CGPoint) {
        guard tool != .bucket else { return }
        let x = point.x / Self.scale + CartArt.frame.minX, y = (Self.height - point.y) / Self.scale + CartArt.frame.minY
        if stroke == nil {
            switch tool {
            case .brush(let size): stroke = Painting.Stroke(color: color, width: size)
            default: stroke = Painting.Stroke(color: nil, width: 0.14)
            }
        }
        stroke?.add(x, y)
        guard let stroke else { return }
        showing = CartArt.layer(pixels: Self.pixels) { c in
            if let finished { c.draw(finished, in: CartArt.frame) }
            CartArt.draw(stroke, c)
        }
    }

    private func finish() {
        var next = painting
        if tool == .bucket { next.box = color }
        if let stroke { next.strokes.append(stroke) }
        stroke = nil
        finished = showing
        guard next != painting else { return }
        past.append(painting)
        painting = next
        model.sound.play(.place)
        model.paint(next)
    }

    private func undo() {
        guard let last = past.popLast() else { return }
        painting = last
        redraw()
        model.sound.play(.erase)
        model.paint(last)
    }

    private func redraw() {
        finished = CartArt.layer(pixels: Self.pixels) { c in for stroke in painting.strokes { CartArt.draw(stroke, c) } }
        showing = finished
    }
}
