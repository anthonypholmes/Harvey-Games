import SpriteKit
import SwiftUI

/// The SpriteKit view, set up for several fingers and for a keyboard if one is attached.
/// It shows the ride behind the start screen or the track, and rests behind the other pages.
struct GameView: UIViewRepresentable {
    let scene: GameScene
    let title: TitleScene
    let place: GameModel.Place
    /// The on-screen keyboard is up.
    let typing: Bool

    func makeUIView(context: Context) -> SKView {
        let view = KeyView()
        view.isMultipleTouchEnabled = true
        view.ignoresSiblingOrder = true
        view.preferredFramesPerSecond = 120
        view.presentScene(place == .game ? scene : title)
        return view
    }

    func updateUIView(_ view: SKView, context: Context) {
        let wanted: SKScene? = place == .game ? scene : place == .home ? title : nil
        if let wanted, view.scene !== wanted { view.presentScene(wanted) }
        // Takes a real keyboard back after he has typed a name.
        if !typing, view.window != nil, !view.isFirstResponder { view.becomeFirstResponder() }
        if view.isPaused != (wanted == nil) { view.isPaused = wanted == nil }
    }

    private final class KeyView: SKView {
        override var canBecomeFirstResponder: Bool { true }

        override func didMoveToWindow() {
            super.didMoveToWindow()
            becomeFirstResponder()
        }

        override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
            let jumps = presses.contains { [.keyboardSpacebar, .keyboardUpArrow].contains($0.key?.keyCode) }
            if jumps { (scene as? GameScene)?.tapToJump() } else { super.pressesBegan(presses, with: event) }
        }

        override func pressesEnded(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
            (scene as? GameScene)?.letGo()
            super.pressesEnded(presses, with: event)
        }

        override func pressesCancelled(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
            (scene as? GameScene)?.letGo()
            super.pressesCancelled(presses, with: event)
        }
    }
}
