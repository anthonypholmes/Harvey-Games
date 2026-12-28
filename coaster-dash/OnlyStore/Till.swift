import StoreKit

/// The few things the shop asks of Apple. Tests give it a pretend one, because Xcode's own doesn't work in every simulator.
struct Till: Sendable {
    enum Outcome { case paid, waiting, cancelled, unproven }

    /// The price, such as "£3.99", or nil when the App Store has nothing to sell.
    var price: @Sendable () async throws -> String?
    var buy: @Sendable () async throws -> Outcome
    /// True when it has been bought, false when it was refunded, nil when there is no record of it.
    var owned: @Sendable () async -> Bool?
    /// Asks for the Apple Account password, then fetches its purchases.
    var sync: @Sendable () async throws -> Void
    /// Something was bought elsewhere, agreed to by a parent, or refunded.
    var changes: @Sendable () -> AsyncStream<Void>

    static let apple = Till(
        price: { try await product()?.displayPrice },
        buy: {
            guard let product = try await product() else { throw StoreKitError.unknown }
            switch try await product.purchase() {
            case .success(.verified(let transaction)):
                await transaction.finish()
                return .paid
            case .success(.unverified): return .unproven
            case .pending: return .waiting
            case .userCancelled: return .cancelled
            @unknown default: return .unproven
            }
        },
        owned: {
            guard case .verified(let latest)? = await Transaction.latest(for: Edition.everythingID) else { return nil }
            return latest.revocationDate == nil
        },
        sync: { try await AppStore.sync() },
        changes: {
            AsyncStream { stream in
                let listening = Task {
                    for await update in Transaction.updates {
                        guard case .verified(let transaction) = update else { continue }
                        await transaction.finish()
                        stream.yield()
                    }
                }
                stream.onTermination = { _ in listening.cancel() }
            }
        })

    /// For tests that aren't about buying: a shop window with nobody behind it.
    static let shut = Till(price: { "£3.99" }, buy: { .cancelled }, owned: { nil }, sync: {}, changes: { AsyncStream { $0.finish() } })

    private static func product() async throws -> Product? { try await Product.products(for: [Edition.everythingID]).first }
}
