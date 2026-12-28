import SwiftUI

/// Everything along the bottom while he builds: which box of pieces, rubbing out and moving around, then the pieces.
struct BuildBar: View {
    @ObservedObject var model: GameModel

    /// The scene keeps this much of the screen clear for it.
    static let height: CGFloat = 188

    var body: some View {
        VStack(spacing: 13) {
            HStack(spacing: 8) {
                ForEach(GameModel.Palette.allCases, id: \.self) { tab($0) }
                Spacer(minLength: 0)
                small("eraser.fill".symbol(or: "delete.left.fill"), "Eraser", chosen: model.tool == .tile(.air)) { model.pick(.air) }
                small("arrow.uturn.backward", "Undo") { model.undo() }.disabled(model.past.isEmpty)
                small("arrow.uturn.forward", "Redo") { model.redo() }.disabled(model.future.isEmpty)
                small(model.zoomedOut ? "plus.magnifyingglass" : "minus.magnifyingglass", model.zoomedOut ? "Closer" : "See more") { model.toggleZoom() }
                ScrollArrow(symbol: "chevron.down", label: "Scroll down", size: CGSize(width: 48, height: 48)) { model.scene.scroll(up: $0 ? -1 : 0) }
                ScrollArrow(symbol: "chevron.up", label: "Scroll up", size: CGSize(width: 48, height: 48)) { model.scene.scroll(up: $0 ? 1 : 0) }
            }
            HStack(spacing: 8) {
                ScrollArrow(symbol: "chevron.left", label: "Scroll left") { model.scene.scroll(across: $0 ? -1 : 0) }
                pieces.frame(maxWidth: .infinity)
                ScrollArrow(symbol: "chevron.right", label: "Scroll right") { model.scene.scroll(across: $0 ? 1 : 0) }
            }
        }
        .padding(.horizontal, 14).padding(.top, 13)
        .frame(height: Self.height, alignment: .top)
        .background(Color.tray)
        .overlay(alignment: .top) { Rectangle().fill(Color.ink).frame(height: 5) }
    }

    private func tab(_ palette: GameModel.Palette) -> some View {
        let chosen = model.palette == palette
        return Button {
            model.palette = palette
            model.sound.play(.tap)
        } label: {
            HStack(spacing: 5) {
                Image(decorative: tabPicture(palette), scale: 3).resizable().scaledToFit().frame(width: 30, height: 30)
                    .clipShape(RoundedRectangle(cornerRadius: 5))
                Text(palette.rawValue).font(.chunky(17)).lineLimit(1).minimumScaleFactor(0.6)
            }
            .padding(.horizontal, 5).frame(maxWidth: 124).frame(height: 48)
        }
        .buttonStyle(ChunkyStyle(color: chosen ? .sun : .white))
        .accessibilityAddTraits(chosen ? .isSelected : [])
    }

    private func tabPicture(_ palette: GameModel.Palette) -> CGImage {
        Pictures.keep("tab \(palette)") {
            switch palette {
            case .track: return TileArt.icon(.rampUp, Theme.of(.park).look)
            case .stunts: return TileArt.icon(.loop, Theme.of(.park).look)
            case .blocks: return TileArt.icon(.block, Material.look(Material.all[0].id, .of(.park)))
            case .decorations: return Decoration.all[0].picture(pixelsPerSquare: 96)
            case .surprises: return TileArt.icon(.present, Theme.of(.park).look)
            }
        }
    }

    private func small(_ symbol: String, _ label: String, chosen: Bool = false, action: @escaping () -> Void) -> some View {
        IconButton(symbol: symbol, label: label, color: chosen ? .sun : .white, size: CGSize(width: 52, height: 48), action: action)
            .accessibilityAddTraits(chosen ? .isSelected : [])
    }

    @ViewBuilder private var pieces: some View {
        switch model.palette {
        case .track:
            HStack(spacing: 8) {
                ForEach(Tile.toolbar.filter { $0 != .air }, id: \.self) { tile in
                    ToolButton(name: tile.name, chosen: model.tool == .tile(tile), locked: model.isLocked(tile), corner: tile == .block ? 8 : 0,
                               picture: Pictures.keep("tool \(tile) \(tile == .block || tile.isRamp ? model.material : 0) \(model.themeID)") {
                                   TileArt.icon(tile, Material.look(model.material, model.theme))
                               }) { model.pick(tile) }
                }
            }
        case .stunts, .surprises:
            HStack(spacing: 8) {
                ForEach(model.palette == .stunts ? Tile.stunts : Tile.surprises, id: \.self) { tile in
                    // The portal button shows the colour that comes next.
                    let next = tile.isWarp ? model.level.nextWarp : tile, shown = next ?? tile
                    ToolButton(name: tile.name, chosen: model.tool == .tile(tile), locked: model.isLocked(tile), corner: 0,
                               picture: Pictures.keep("tool \(shown) 0 \(model.themeID)") { TileArt.icon(shown, model.theme.look) }) { model.pick(tile) }
                        .opacity(next == nil ? 0.4 : 1)
                }
                Spacer(minLength: 0)
            }
        case .blocks:
            swiping {
                ForEach([0] + Material.all.map(\.id), id: \.self) { id in
                    let name = Material.all.first { $0.id == id }?.name ?? model.theme.name
                    ToolButton(name: name, chosen: model.material == id && model.paintsBlocks, locked: model.isLocked(material: id), corner: 8,
                               picture: Pictures.keep("tool block \(id) \(model.themeID)") { TileArt.icon(.block, Material.look(id, model.theme)) }) { model.pick(material: id) }
                        .frame(width: 86)
                }
            }
        case .decorations:
            swiping {
                ForEach(Decoration.all, id: \.id) { one in
                    ToolButton(name: one.name, chosen: model.tool == .decoration(one.id), locked: model.isLocked(decoration: one.id), corner: 0,
                               picture: Pictures.keep("decoration \(one.id)") { one.picture(pixelsPerSquare: 192 / max(one.width, one.height)) }) { model.pick(decoration: one.id) }
                        .frame(width: 88)
                }
            }
        }
    }

    /// More things than fit: swipe along for the rest.
    private func swiping<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            LazyHStack(spacing: 8, content: content).padding(.horizontal, 3)
        }
        .frame(height: 104)
        .padding(.vertical, -6)
    }
}

/// Pictures for buttons, drawn once each.
@MainActor
enum Pictures {
    private static var known: [String: CGImage] = [:]

    static func keep(_ name: String, _ draw: () -> CGImage) -> CGImage {
        if let image = known[name] { return image }
        let image = draw()
        known[name] = image
        return image
    }
}

private struct ToolButton: View {
    let name: String
    let chosen: Bool
    let locked: Bool
    let corner: CGFloat
    let picture: CGImage
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 2) {
                Image(decorative: picture, scale: 3)
                    .resizable().scaledToFit().frame(maxWidth: 54, maxHeight: 54)
                    .clipShape(RoundedRectangle(cornerRadius: corner)).opacity(locked ? 0.45 : 1)
                Text(name).font(.chunky(15)).lineLimit(1).minimumScaleFactor(0.7)
            }
            .padding(.horizontal, 3)
            .frame(maxWidth: 96).frame(height: 90)
            .overlay(alignment: .topTrailing) { if locked { Padlock(size: 13).padding(5) } }
        }
        .buttonStyle(ChunkyStyle(color: chosen ? .sun : .white))
        .accessibilityLabel(locked ? "\(name), locked" : name)
        .accessibilityAddTraits(chosen ? .isSelected : [])
    }
}
