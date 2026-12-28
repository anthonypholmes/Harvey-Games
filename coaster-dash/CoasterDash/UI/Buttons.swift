import SwiftUI

extension Color {
    static let ink = Color(cgColor: CartArt.ink)
    static let go = Color(cgColor: .hex(0x21B455))
    static let build = Color(cgColor: .hex(0x1277E8))
    static let sun = Color(cgColor: .hex(0xFFD21F))
    static let spike = Color(cgColor: .hex(0xF23B4A))
    static let starGold = Color(cgColor: .hex(0xC27C00))
    static let paper = Color(cgColor: .hex(0xF7F8FF))
    /// Behind the tools while he builds.
    static let tray = Color(cgColor: .hex(0x43376E))
}

extension Font {
    static func chunky(_ size: CGFloat) -> Font { .system(size: size, weight: .heavy, design: .rounded) }
}

extension String {
    /// This symbol, or another where the iPad is too old to have it.
    func symbol(or older: String) -> String { UIImage(systemName: self) == nil ? older : self }
}

extension View {
    /// Keeps the system's edge swipes out of the way of a busy thumb, where iPadOS can (16 and newer).
    @ViewBuilder func guardsScreenEdges() -> some View {
        if #available(iOS 16, *) { persistentSystemOverlays(.hidden).defersSystemGestures(on: .all) } else { self }
    }

    /// The white board everything opens on: a thick line round it and a solid edge underneath, like the buttons.
    func board(_ title: String? = nil, padding: CGFloat = 28) -> some View {
        let shape = RoundedRectangle(cornerRadius: 34, style: .continuous)
        return self.padding(padding).padding(.top, title == nil ? 0 : 16)
            .background(shape.fill(Color.paper))
            .background(shape.edge(line: 5, depth: 9))
            .overlay(shape.stroke(Color.ink, lineWidth: 5))
            .overlay(alignment: .top) { if let title { Sign(title).offset(y: -32) } }
    }

    /// Dims what is behind a board. Tapping it closes the board.
    func overDimmed(_ close: @escaping () -> Void = {}) -> some View {
        ZStack {
            // Wider than the screen, so its edges stay out of sight while the board pops up.
            Color.ink.opacity(0.55).padding(-400).onTapGesture(perform: close).accessibilityHidden(true)
            self
        }
    }
}

private extension Shape {
    /// The solid edge underneath, as wide as the shape with its line.
    func edge(line: CGFloat, depth: CGFloat) -> some View {
        stroke(Color.ink, lineWidth: line).background(fill(Color.ink)).offset(y: depth)
    }
}

private struct EnlargedKey: EnvironmentKey { static let defaultValue: CGFloat = 1 }

extension EnvironmentValues {
    /// How many times bigger than usual everything is being shown.
    var enlarged: CGFloat {
        get { self[EnlargedKey.self] }
        set { self[EnlargedKey.self] = newValue }
    }
}

/// On the biggest iPads, shows everything bigger rather than leaving big gaps.
struct FillsBigScreens: ViewModifier {
    func body(content: Content) -> some View {
        GeometryReader { room in
            let by = max(1, min(room.size.width / 1194, room.size.height / 834))
            content
                .environment(\.enlarged, by)
                .frame(width: room.size.width / by, height: room.size.height / by)
                .scaleEffect(by, anchor: .topLeading)
        }
        .ignoresSafeArea()
    }
}

/// A red sign like the one on the station roof.
struct Sign: View {
    private let text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16, style: .continuous)
        Text(text).font(.chunky(30)).foregroundStyle(.white).lineLimit(1).fixedSize()
            .padding(.horizontal, 26).frame(height: 60)
            .background(shape.fill(Color.spike))
            .background(shape.edge(line: 4, depth: 5))
            .overlay(shape.stroke(Color.ink, lineWidth: 4))
            .accessibilityAddTraits(.isHeader)
    }
}

/// On anything that is in the full game only.
struct Padlock: View {
    let size: CGFloat
    var body: some View {
        Image(systemName: "lock.fill").font(.system(size: size, weight: .heavy)).foregroundStyle(Color.ink)
            .padding(size * 0.45).background(Circle().fill(Color.sun)).overlay(Circle().stroke(Color.ink, lineWidth: 2))
            .accessibilityHidden(true)
    }
}

/// How many stars he has to spend.
struct StarChip: View {
    let text: String
    var body: some View {
        Label { Text(text).foregroundStyle(.white) } icon: { Image(systemName: "star.fill").foregroundStyle(Color.sun) }
            .font(.chunky(24)).monospacedDigit().lineLimit(1).fixedSize()
            .padding(.horizontal, 18).frame(height: 56)
            .background(Capsule().fill(Color.ink.opacity(0.88)))
    }
}

/// A big button with a solid edge underneath that squashes flat when pressed.
struct ChunkyStyle: ButtonStyle {
    var color = Color.white
    var text = Color.ink
    var corner: CGFloat = 18
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        let shape = RoundedRectangle(cornerRadius: corner, style: .continuous), down = configuration.isPressed
        configuration.label
            .foregroundStyle(text)
            .opacity(enabled ? 1 : 0.35)
            .background(shape.fill(color))
            .overlay(shape.fill(Color.black.opacity(down ? 0.1 : 0)))
            .overlay(shape.stroke(Color.ink, lineWidth: 3))
            .offset(y: down ? 5 : 0)
            .background(shape.edge(line: 3, depth: 5))
            .contentShape(shape)
            .animation(.easeOut(duration: down ? 0.04 : 0.14), value: down)
    }
}

/// A square button with just a picture on it.
struct IconButton: View {
    let symbol: String
    let label: String
    var color = Color.white
    var text = Color.ink
    var size = CGSize(width: 60, height: 56)
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: size.height * 0.43, weight: .heavy)).frame(width: size.width, height: size.height)
        }
        .buttonStyle(ChunkyStyle(color: color, text: text))
        .accessibilityLabel(label)
    }
}

/// A button with a picture and a word.
struct WordButton: View {
    let word: String
    let symbol: String
    var color = Color.white
    var text = Color.ink
    var size: CGFloat = 26
    var width: CGFloat?
    var height: CGFloat = 72
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Label(word, systemImage: symbol).font(.chunky(size)).lineLimit(1).minimumScaleFactor(0.7)
                .padding(.horizontal, width == nil ? 22 : 8).frame(width: width, height: height)
        }
        .buttonStyle(ChunkyStyle(color: color, text: text))
    }
}

/// Scrolls along the track for as long as it is held.
struct ScrollArrow: View {
    let symbol: String
    let label: String
    var size = CGSize(width: 54, height: 92)
    let onHold: (Bool) -> Void
    @State private var held = false

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 18, style: .continuous)
        Image(systemName: symbol)
            .font(.system(size: size.height / 3 + 2, weight: .black))
            .foregroundStyle(.white)
            .frame(width: size.width, height: size.height)
            .background(shape.fill(Color.build))
            .overlay(shape.fill(Color.black.opacity(held ? 0.2 : 0)))
            .overlay(shape.stroke(Color.ink, lineWidth: 3))
            .offset(y: held ? 5 : 0)
            .background(shape.edge(line: 3, depth: 5))
            .gesture(DragGesture(minimumDistance: 0)
                .onChanged { _ in if !held { held = true; onHold(true) } }
                .onEnded { _ in release() })
            .onDisappear(perform: release)
            .accessibilityLabel(label)
            .accessibilityAddTraits(.isButton)
    }

    private func release() {
        held = false
        onHold(false)
    }
}
