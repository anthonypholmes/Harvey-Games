import SwiftUI

/// Everything along the bottom while he builds: which palette, undo and moving around, then what to paint with.
struct BuildBar: View {
    @ObservedObject var model: GameModel

    var body: some View {
        VStack(spacing: 10) {
            HStack(spacing: 10) {
                ForEach(GameModel.Palette.allCases, id: \.self) { palette in
                    let chosen = model.palette == palette
                    Button {
                        model.palette = palette
                        model.sound.play(.tap)
                    } label: {
                        Text(palette.rawValue).font(.chunky(19)).lineLimit(1).minimumScaleFactor(0.8).frame(width: 104, height: 44)
                    }
                    .buttonStyle(ChunkyStyle(color: chosen ? .yellow : .panel))
                    .accessibilityAddTraits(chosen ? .isSelected : [])
                }
                Spacer(minLength: 0)
                small("arrow.uturn.backward", "Undo") { model.undo() }.disabled(model.past.isEmpty).opacity(model.past.isEmpty ? 0.45 : 1)
                small("arrow.uturn.forward", "Redo") { model.redo() }.disabled(model.future.isEmpty).opacity(model.future.isEmpty ? 0.45 : 1)
                small(model.zoomedOut ? "plus.magnifyingglass" : "minus.magnifyingglass", model.zoomedOut ? "Closer" : "See more") { model.toggleZoom() }
                ScrollArrow(symbol: "chevron.down", label: "Scroll down", size: CGSize(width: 58, height: 46)) { model.scene.scroll(up: $0 ? -1 : 0) }
                ScrollArrow(symbol: "chevron.up", label: "Scroll up", size: CGSize(width: 58, height: 46)) { model.scene.scroll(up: $0 ? 1 : 0) }
            }
            HStack(spacing: 7) {
                ScrollArrow(symbol: "chevron.left", label: "Scroll left") { model.scene.scroll(across: $0 ? -1 : 0) }
                tools
                ScrollArrow(symbol: "chevron.right", label: "Scroll right") { model.scene.scroll(across: $0 ? 1 : 0) }
            }
        }
        .animation(.easeOut(duration: 0.1), value: model.tool)
        .animation(.easeOut(duration: 0.1), value: model.material)
    }

    private func small(_ symbol: String, _ label: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 22, weight: .bold)).frame(width: 58, height: 44)
        }
        .buttonStyle(ChunkyStyle())
        .accessibilityLabel(label)
    }

    @ViewBuilder private var tools: some View {
        switch model.palette {
        case .track:
            HStack(spacing: 7) {
                ForEach(Tile.toolbar, id: \.self) { tile in
                    ToolButton(name: tile.name, chosen: model.tool == .tile(tile), corner: tile == .block ? 8 : 0) {
                        TileArt.icon(tile, Material.look(model.material, model.theme))
                    } action: { model.pick(tile) }
                }
            }
        case .stunts, .surprises:
            HStack(spacing: 7) {
                ForEach([.air] + (model.palette == .stunts ? Tile.stunts : Tile.surprises), id: \.self) { tile in
                    // The portal button shows the colour that comes next.
                    let shown = tile.isWarp ? model.level.nextWarp : tile
                    ToolButton(name: tile.name, chosen: model.tool == .tile(tile), corner: 0) {
                        TileArt.icon(shown ?? tile, model.theme.look)
                    } action: { model.pick(tile) }
                    .opacity(shown == nil ? 0.4 : 1)
                }
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity)
        case .blocks:
            swiping {
                eraser
                ForEach([0] + Material.all.map(\.id), id: \.self) { id in
                    let name = Material.all.first { $0.id == id }?.name ?? model.theme.name
                    ToolButton(name: name, chosen: model.material == id && model.paintsBlocks, corner: 8) {
                        TileArt.icon(.block, Material.look(id, model.theme))
                    } action: { model.pick(material: id) }
                    .frame(width: 82)
                }
            }
        case .decorations:
            swiping {
                eraser
                ForEach(Decoration.all, id: \.id) { one in
                    ToolButton(name: one.name, chosen: model.tool == .decoration(one.id), corner: 0) {
                        one.picture(pixelsPerSquare: 192 / max(one.width, one.height))
                    } action: { model.pick(decoration: one.id) }
                    .frame(width: 88)
                }
            }
        }
    }

    private var eraser: some View {
        ToolButton(name: Tile.air.name, chosen: model.tool == .tile(.air), corner: 0) {
            TileArt.icon(.air, model.theme.look)
        } action: { model.pick(.air) }
        .frame(width: 82)
    }

    /// More things than fit: swipe along for the rest.
    private func swiping<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            LazyHStack(spacing: 8, content: content).padding(.horizontal, 6)
        }
        .frame(height: 102)
        .padding(.vertical, -5)
    }
}

private struct ToolButton: View {
    let name: String
    let chosen: Bool
    let corner: CGFloat
    let picture: () -> CGImage
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 2) {
                Image(decorative: picture(), scale: 3)
                    .resizable().scaledToFit().frame(maxWidth: 54, maxHeight: 54)
                    .clipShape(RoundedRectangle(cornerRadius: corner))
                Text(name).font(.chunky(15)).foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.7)
            }
            .padding(.horizontal, 3)
            .frame(maxWidth: 96).frame(height: 92)
            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(chosen ? Color.yellow : Color.panel))
            .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color.ink, lineWidth: chosen ? 5 : 3))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(name)
        .accessibilityAddTraits(chosen ? .isSelected : [])
    }
}
