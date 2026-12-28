import SwiftUI

extension GameModel {
    func isLocked(_ tile: Tile) -> Bool { false }
    func isLocked(material: Int) -> Bool { false }
    func isLocked(decoration: Int) -> Bool { false }
    func isLocked(_ look: ThemeID) -> Bool { false }
    func isLocked(track: Slot) -> Bool { false }
}

/// Nothing to unlock, so there is never anything to show.
struct DeskView: View {
    @ObservedObject var model: GameModel
    let desk: GameModel.Desk
    var body: some View { EmptyView() }
}
