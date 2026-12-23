import SpriteKit
import SwiftUI

/// The SpriteKit view, set up for several fingers and for a keyboard if one is attached.
struct GameView: UIViewRepresentable {
    let scene: GameScene

    func makeUIView(context: Context) -> SKView {
        let view = KeyView()
        view.isMultipleTouchEnabled = true
        view.ignoresSiblingOrder = true
        view.preferredFramesPerSecond = 120
        view.presentScene(scene)
        return view
    }

    func updateUIView(_ view: SKView, context: Context) {}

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
    }
}
