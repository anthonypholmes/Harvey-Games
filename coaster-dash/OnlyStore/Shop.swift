import StoreKit

/// The one purchase. Apple does the paying and remembers who has paid; the game only asks, through `Till`.
@MainActor
final class Shop: ObservableObject {
    enum State: Equatable {
        case ready, busy
        /// Waiting for a parent to agree on their own device (Ask to Buy).
        case waiting
        case nothingToRestore, noStore, failed
    }

    /// Kept on the iPad too, so a paid-for game stays open with no internet.
    @Published private(set) var everything: Bool
    @Published private(set) var state = State.ready
    /// Such as "£3.99". Nothing until the App Store has answered.
    @Published private(set) var price: String?

    private let settings: UserDefaults
    private let till: Till
    private var listening: Task<Void, Never>?

    init(settings: UserDefaults = .standard, till: Till = .apple) {
        self.settings = settings
        self.till = till
        everything = settings.bool(forKey: "everything")
        listening = Task { [weak self] in
            for await _ in till.changes() { await self?.check() }
        }
        Task { await check() }
    }

    deinit { listening?.cancel() }

    /// Asks what has been bought. Only a refund closes the game again: no answer isn't the same as no.
    func check() async {
        if let owned = await till.owned() { set(owned) }
    }

    private func set(_ everything: Bool) {
        settings.set(everything, forKey: "everything")
        if self.everything != everything { self.everything = everything }
        if everything { state = .ready }
    }

    /// Finds out the price. Only when a grown-up is looking at it.
    func open() async {
        guard state != .busy else { return }
        state = .ready
        guard price == nil else { return }
        state = .busy
        price = try? await till.price()
        state = price == nil ? .noStore : .ready
    }

    func buy() async {
        guard price != nil, state != .busy else { return }
        state = .busy
        do {
            switch try await till.buy() {
            case .paid: set(true)
            case .waiting: state = .waiting
            case .cancelled: state = .ready
            case .unproven: state = .failed
            }
        } catch {
            state = .failed
        }
    }

    func restore() async {
        guard state != .busy else { return }
        state = .busy
        do {
            await check()
            if !everything {
                try await till.sync()
                await check()
            }
            state = everything ? .ready : .nothingToRestore
        } catch StoreKitError.userCancelled {
            state = .ready
        } catch {
            state = .failed
        }
    }
}
