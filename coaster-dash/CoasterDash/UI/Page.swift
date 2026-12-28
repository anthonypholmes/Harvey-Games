import Combine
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
///
/// Not a SwiftUI animation: on his iPad that was sometimes left stuck part of the way across. Here the spikes are really
/// off the screen from the moment they start to leave, and only the picture of them is still moving, so there is
/// nowhere for them to get stuck.
struct SpikeWipe: UIViewRepresentable {
    /// Heard directly, so it doesn't wait for SwiftUI to draw either.
    let covering: Published<Bool>.Publisher

    static let time = 0.3

    func makeUIView(context: Context) -> SpikeWipeView { SpikeWipeView(covering) }
    func updateUIView(_ view: SpikeWipeView, context: Context) {}
}

final class SpikeWipeView: UIView {
    private enum Place { case before, over, after }

    private static let point: CGFloat = 90
    private let spikes = CAShapeLayer()
    private var place = Place.before
    private var listening: AnyCancellable?

    init(_ covering: Published<Bool>.Publisher) {
        super.init(frame: .zero)
        clipsToBounds = true
        isUserInteractionEnabled = false
        isAccessibilityElement = false
        spikes.fillColor = UIColor(Color.spike).cgColor
        spikes.strokeColor = CartArt.ink
        spikes.lineWidth = 10
        spikes.lineJoin = .round
        spikes.isHidden = true
        layer.addSublayer(spikes)
        listening = covering.removeDuplicates().dropFirst().sink { [weak self] in self?.sweep($0) }
    }

    required init?(coder: NSCoder) { fatalError("Not used") }

    /// Nothing is in the way unless the screen is meant to be covered.
    var isClear: Bool { place != .over && !isUserInteractionEnabled }

    private func x(_ place: Place) -> CGFloat {
        let whole = bounds.width + Self.point * 2 + 10
        switch place {
        case .before: return -whole - Self.point
        case .over: return -Self.point
        case .after: return whole - Self.point
        }
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        spikes.path = Self.path(width: bounds.width + Self.point * 2, height: bounds.height)
        spikes.position.x = x(place)
        CATransaction.commit()
    }

    private func sweep(_ covering: Bool) {
        layoutIfNeeded()
        isUserInteractionEnabled = covering
        let from: Place = covering ? .before : .over
        place = covering ? .over : .after
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        CATransaction.setCompletionBlock { [weak self] in
            if let self, self.place != .over { self.spikes.isHidden = true }
        }
        spikes.isHidden = false
        spikes.position.x = x(place)
        let still = UIAccessibility.isReduceMotionEnabled
        let move = CABasicAnimation(keyPath: still ? "opacity" : "position.x")
        if still {
            // Fades instead of sweeping, so it has to stay put while it does.
            (move.fromValue, move.toValue) = covering ? (0, 1) : (1, 0)
            let stay = CABasicAnimation(keyPath: "position.x")
            (stay.fromValue, stay.toValue) = (x(.over), x(.over))
            stay.duration = SpikeWipe.time
            spikes.add(stay, forKey: "stay")
        } else {
            (move.fromValue, move.toValue) = (x(from), x(place))
        }
        move.duration = SpikeWipe.time
        move.timingFunction = CAMediaTimingFunction(name: covering ? .easeIn : .easeOut)
        spikes.add(move, forKey: "sweep")
        CATransaction.commit()
    }

    private static func path(width: CGFloat, height: CGFloat) -> CGPath {
        let count = 7, tall = height / CGFloat(count)
        let path = CGMutablePath()
        path.move(to: .zero)
        for i in 0..<count {
            path.addLine(to: CGPoint(x: width - point, y: CGFloat(i) * tall))
            path.addLine(to: CGPoint(x: width, y: (CGFloat(i) + 0.5) * tall))
        }
        path.addLine(to: CGPoint(x: width - point, y: height))
        for i in (0..<count).reversed() {
            path.addLine(to: CGPoint(x: 0, y: CGFloat(i + 1) * tall))
            path.addLine(to: CGPoint(x: point, y: (CGFloat(i) + 0.5) * tall))
        }
        path.closeSubpath()
        return path
    }
}
