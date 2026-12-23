import SwiftUI

/// A whole screen that isn't the track: a way back, a sign saying where he is, and room for what's on it.
struct Page<Extra: View, Content: View>: View {
    let title: String
    let back: () -> Void
    @ViewBuilder let extra: () -> Extra
    @ViewBuilder let content: () -> Content

    var body: some View {
        ZStack {
            Backdrop()
            VStack(spacing: 16) {
                ZStack {
                    Sign(title)
                    HStack {
                        IconButton(symbol: "arrow.left", label: "Back", color: .build, text: .white, size: CGSize(width: 76, height: 60), action: back)
                        Spacer()
                        extra()
                    }
                }
                content().frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            .padding(.horizontal, 20).padding(.top, 18).padding(.bottom, 20)
        }
        .ignoresSafeArea()
    }
}

/// Takes a moment to draw, so the app asks for it early, away from the main thread.
enum ParkHills {
    static let picture = SceneryArt.far(Theme.of(.park))
}

/// The park, quiet and still, behind every page.
struct Backdrop: View {
    private static let theme = Theme.of(.park)

    var body: some View {
        GeometryReader { room in
            LinearGradient(colors: [Color(cgColor: Self.theme.skyTop), Color(cgColor: Self.theme.skyBottom)], startPoint: .top, endPoint: .bottom)
            let width = max(room.size.width, room.size.height * 1.7)
            Image(decorative: ParkHills.picture, scale: 1).resizable()
                .frame(width: width, height: width / 2)
                .frame(width: room.size.width, height: room.size.height, alignment: .bottomLeading)
                .clipped()
        }
        .ignoresSafeArea()
    }
}

/// Spikes that sweep across between screens. The next screen gets ready while everything is covered.
struct SpikeWipe: View {
    let covering: Bool
    /// -1 is off to the left, 0 covers the screen, 1 is off to the right.
    @State private var place: CGFloat = -1
    @Environment(\.accessibilityReduceMotion) private var still

    static let time = 0.3

    var body: some View {
        GeometryReader { room in
            let point: CGFloat = 90
            let whole: CGFloat = room.size.width + point * 2
            let x: CGFloat = (still ? 0 : place * (whole + 10)) - point
            Spikes(point: point).fill(Color.spike)
                .overlay(Spikes(point: point).stroke(Color.ink, style: StrokeStyle(lineWidth: 10, lineJoin: .round)))
                .frame(width: whole)
                .offset(x: x)
                .opacity(still ? Double(1 - abs(place)) : 1)
        }
        .ignoresSafeArea()
        .allowsHitTesting(covering)
        .accessibilityHidden(true)
        .onChange(of: covering) { covering in
            if covering { place = -1 }
            withAnimation(covering ? .easeIn(duration: Self.time) : .easeOut(duration: Self.time)) { place = covering ? 0 : 1 }
        }
    }

    private struct Spikes: Shape {
        let point: CGFloat

        func path(in rect: CGRect) -> Path {
            let count = 7, tall = rect.height / CGFloat(count)
            var path = Path()
            path.move(to: CGPoint(x: 0, y: 0))
            for i in 0..<count {
                path.addLine(to: CGPoint(x: rect.maxX - point, y: CGFloat(i) * tall))
                path.addLine(to: CGPoint(x: rect.maxX, y: (CGFloat(i) + 0.5) * tall))
            }
            path.addLine(to: CGPoint(x: rect.maxX - point, y: rect.maxY))
            for i in (0..<count).reversed() {
                path.addLine(to: CGPoint(x: 0, y: CGFloat(i + 1) * tall))
                path.addLine(to: CGPoint(x: point, y: (CGFloat(i) + 0.5) * tall))
            }
            path.closeSubpath()
            return path
        }
    }
}
