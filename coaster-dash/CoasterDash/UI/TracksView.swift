import SwiftUI

/// Every track as a picture of its best bit. Tapping one rides it or builds on it, whichever he came to do.
struct TracksView: View {
    @ObservedObject var model: GameModel

    private var riding: Bool { model.errand == .ride }

    var body: some View {
        Page(title: riding ? "Pick a ride" : "Pick a track to build", back: model.goHome) {
            StarChip(text: "\(model.garage.stars)").accessibilityLabel("\(model.garage.stars) stars to spend")
        } content: {
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 18) {
                    let mine = model.cards.filter { !$0.slot.isStarter && ($0.used || $0.slot == model.slot) }
                    let builtIn = model.cards.filter(\.slot.isStarter)
                    if riding {
                        grid(builtIn, new: nil)
                        if !mine.isEmpty { heading("My tracks") }
                        grid(mine, new: nil)
                    } else {
                        grid(mine, new: model.cards.first { !$0.slot.isStarter && !$0.used && $0.slot != model.slot }?.slot)
                        heading("Change one of these")
                        grid(builtIn, new: nil)
                    }
                }
                .padding(.horizontal, 8).padding(.top, 8).padding(.bottom, 24)
            }
        }
    }

    private func heading(_ text: String) -> some View {
        Text(text).font(.chunky(28)).foregroundStyle(Color.ink).padding(.top, 10).padding(.leading, 6).accessibilityAddTraits(.isHeader)
    }

    private func grid(_ cards: [GameModel.Card], new: Slot?) -> some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 290, maximum: 420), spacing: 20)], spacing: 22) {
            if let new {
                Button { model.start(new) } label: {
                    // The same shape as the others.
                    VStack(spacing: 0) {
                        Color.clear.aspectRatio(CGFloat(TrackPicture.columns) / CGFloat(TrackPicture.rows), contentMode: .fit)
                        Color.clear.frame(height: 75)
                    }
                    .overlay {
                        VStack(spacing: 8) {
                            if model.isLocked(track: new) { Padlock(size: 52) } else { Image(systemName: "plus").font(.system(size: 80, weight: .black)) }
                            Text(model.isLocked(track: new) ? "More tracks" : "New track").font(.chunky(28))
                        }
                    }
                }
                .buttonStyle(ChunkyStyle(color: .build, text: .white, corner: 24))
            }
            ForEach(cards) { card($0) }
        }
    }

    private func card(_ card: GameModel.Card) -> some View {
        let total = card.slot.original.starCount, found = model.garage.foundCount(on: card.slot), locked = model.isLocked(track: card.slot)
        return Button { model.start(card.slot) } label: {
            VStack(spacing: 0) {
                ZStack {
                    Color(cgColor: Theme.of(card.theme).skyTop)
                    if let picture = card.picture { Image(decorative: picture, scale: 2).resizable().transition(.opacity) }
                    if locked { Color.ink.opacity(0.4).overlay(Padlock(size: 52)) }
                }
                .aspectRatio(CGFloat(TrackPicture.columns) / CGFloat(TrackPicture.rows), contentMode: .fit)
                Rectangle().fill(Color.ink).frame(height: 3)
                VStack(alignment: .leading, spacing: 3) {
                    Text(model.garage.name(of: card.slot)).font(.chunky(23)).foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.8)
                        .padding(.trailing, card.slot.isStarter ? 0 : 52)
                    HStack(spacing: 16) {
                        if card.slot.isStarter { fact("star.fill", "\(found)/\(total)", found == total ? .starGold : .ink) }
                        if let best = card.best { fact("stopwatch.fill", String(format: "%.1f s", best), .ink) }
                        if !card.slot.isStarter, card.best == nil { fact("stopwatch.fill", "No best time yet", .ink) }
                        Spacer(minLength: 0)
                    }
                }
                .padding(.horizontal, 16).frame(height: 72)
            }
            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
            .overlay(alignment: .topTrailing) {
                if card.best != nil {
                    Image(systemName: "flag.checkered".symbol(or: "flag.fill")).font(.system(size: 22, weight: .heavy)).foregroundStyle(.white)
                        .padding(11).background(Circle().fill(Color.go)).overlay(Circle().stroke(Color.ink, lineWidth: 3)).padding(10)
                }
            }
        }
        .buttonStyle(ChunkyStyle(color: card.slot == model.slot ? .sun : .white, corner: 24))
        .accessibilityLabel(model.garage.name(of: card.slot) + (locked ? ", locked" : ""))
        .accessibilityValue([card.slot.isStarter ? "\(found) of \(total) stars" : nil, card.best.map { String(format: "best time %.1f seconds", $0) }].compactMap { $0 }.joined(separator: ", "))
        .overlay(alignment: .bottomTrailing) {
            if !card.slot.isStarter {
                IconButton(symbol: "pencil", label: "Name \(model.garage.name(of: card.slot))", size: CGSize(width: 50, height: 46)) { model.rename(card.slot) }.padding(13)
            }
        }
    }

    private func fact(_ symbol: String, _ text: String, _ color: Color) -> some View {
        Label(text, systemImage: symbol).font(.chunky(18)).foregroundStyle(color).monospacedDigit().lineLimit(1)
    }
}
