import Foundation

/// Tracks that already have locked pieces in them still load, ride and save. Only putting down new ones is locked.
extension GameModel {
    func isLocked(_ tile: Tile) -> Bool { !everything && !Edition.freePieces.contains(tile) }
    func isLocked(material: Int) -> Bool { !everything && !Edition.freeMaterials.contains(material) }
    func isLocked(decoration: Int) -> Bool { !everything && !Edition.freeDecorations.contains(decoration) }
    /// A track that came with a look keeps it.
    func isLocked(_ look: ThemeID) -> Bool { !everything && !Edition.freeLooks.contains(look) && look != slot.original.theme }

    /// Anything already built on stays open, whatever happens to the purchase.
    func isLocked(track: Slot) -> Bool {
        guard !everything, track != slot, !cards.contains(where: { $0.slot == track && $0.used }) else { return false }
        if track.isStarter { return !Edition.freeTracks.contains(track) }
        return cards.filter { !$0.slot.isStarter && ($0.used || $0.slot == slot) }.count >= Edition.freeOwnTracks
    }
}
