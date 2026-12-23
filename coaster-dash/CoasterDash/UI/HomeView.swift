import SwiftUI

/// The first thing he sees: the name, and his own cart riding along underneath. TitleScene draws the ride.
struct HomeView: View {
    @ObservedObject var model: GameModel
    /// The logo starts where the launch screen left it, then everything else comes in around it.
    @State private var landed: Bool
    @Environment(\.accessibilityReduceMotion) private var still
    @Environment(\.enlarged) private var enlarged

    private static let logo = LogoArt.image(pixels: 1400)

    init(model: GameModel) {
        self.model = model
        _landed = State(initialValue: model.opened)
    }

    var body: some View {
        GeometryReader { room in
            let width = min(room.size.width * 0.54, room.size.height * 0.68), tall = width * LogoArt.size.height / LogoArt.size.width
            ZStack {
                Color("LaunchSky").opacity(landed ? 0 : 1).allowsHitTesting(false)
                Image(decorative: Self.logo, scale: 2).resizable()
                    .frame(width: landed ? width : 520 / enlarged, height: landed ? tall : 520 / enlarged * LogoArt.size.height / LogoArt.size.width)
                    .position(x: room.size.width / 2, y: landed ? 20 + tall / 2 : room.size.height / 2)
                    .allowsHitTesting(false)
                    .accessibilityElement().accessibilityLabel("Spike Dash").accessibilityAddTraits(.isHeader)
                VStack {
                    HStack(spacing: 12) {
                        StarChip(text: "\(model.garage.stars)").accessibilityLabel("\(model.garage.stars) stars to spend")
                        Spacer()
                        IconButton(symbol: "mic.fill", label: "Sound studio") { model.openStudio() }
                        IconButton(symbol: "gearshape.fill", label: "Settings") { model.openSettings() }
                    }
                    Spacer()
                    HStack(alignment: .bottom, spacing: 26) {
                        big("Build", "hammer.fill", .build, .white) { model.openTracks(.build) }
                        big("Play", "play.fill", .go, .white, larger: true) { model.openTracks(.ride) }
                        big("Garage", "car.fill", .sun, .ink) { model.openGarage() }
                    }
                }
                .padding(.horizontal, 20).padding(.top, 18).padding(.bottom, 30)
                .offset(y: landed ? 0 : 40)
                .opacity(landed ? 1 : 0)
            }
        }
        .ignoresSafeArea()
        .onAppear {
            guard !landed else { return }
            model.opened = true
            withAnimation(still ? .easeOut(duration: 0.3) : .spring(response: 0.6, dampingFraction: 0.72).delay(0.35)) { landed = true }
        }
    }

    private func big(_ word: String, _ symbol: String, _ color: Color, _ text: Color, larger: Bool = false, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 14) {
                Image(systemName: symbol)
                Text(word)
            }
            .font(.chunky(larger ? 48 : 34)).frame(width: larger ? 280 : 224, height: larger ? 112 : 88)
        }
        .buttonStyle(ChunkyStyle(color: color, text: text, corner: 26))
    }
}
