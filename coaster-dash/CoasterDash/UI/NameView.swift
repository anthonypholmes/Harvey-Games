import SwiftUI

/// Typing a name for a track or a cart. It sits high up, clear of the keyboard.
struct NameView: View {
    @ObservedObject var model: GameModel
    let naming: GameModel.Naming
    @State private var name: String
    @FocusState private var typing: Bool

    init(model: GameModel, naming: GameModel.Naming) {
        self.model = model
        self.naming = naming
        _name = State(initialValue: naming.now)
    }

    var body: some View {
        ZStack(alignment: .top) {
            Color.ink.opacity(0.55).padding(-400).onTapGesture(perform: done).accessibilityHidden(true)
            HStack(spacing: 16) {
                TextField(naming.standard, text: $name)
                    .font(.chunky(30)).foregroundStyle(Color.ink).multilineTextAlignment(.center)
                    .textInputAutocapitalization(.words).disableAutocorrection(true).submitLabel(.done)
                    .focused($typing)
                    .onSubmit(done)
                    .onChange(of: name) { new in if new.count > Garage.longestName { name = String(new.prefix(Garage.longestName)) } }
                    .padding(.horizontal, 16).frame(width: 400, height: 72)
                    .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(.white))
                    .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color.ink, lineWidth: 3))
                    .accessibilityLabel("Name")
                WordButton(word: "Done", symbol: "checkmark", color: .go, text: .white, width: 160, action: done)
            }
            .board("What's it called?")
            .padding(.top, 136)
        }
        .onAppear { typing = true }
    }

    private func done() { model.finishNaming(name) }
}
