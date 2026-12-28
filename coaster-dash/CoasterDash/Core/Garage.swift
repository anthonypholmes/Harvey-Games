import Foundation

/// His stars, and what he has bought with them. Items are plain names here; GarageItems.swift draws them.
///
/// Every star on a built-in track pays 1 the first time he ever touches it, even if he crashes straight after.
/// Finishing any track pays a small bonus that grows with the length of the ride, so a tiny track
/// stuffed with stars earns next to nothing.
struct Garage: Codable, Equatable {
    /// Enough for a first treat on the first visit.
    private(set) var stars = 10
    private(set) var owned: Set<String> = []
    /// Kind of item to the one he has on.
    private(set) var wearing: [String: String] = [:]
    /// Stars already paid for on each built-in track, as "column,row".
    private(set) var found: [String: Set<String>] = [:]

    /// The carts he has painted. Optional so that files from before there were any still load.
    private var paintings: [String: Painting]?

    /// What he has called his own tracks and carts. Kept apart from the tracks, so a new name changes nothing else.
    private var names: [String: String]?

    // MARK: Names

    static let longestName = 16

    func name(_ key: String) -> String? { names?[key] }

    /// An empty name goes back to the one it came with.
    mutating func name(_ key: String, _ new: String) {
        let tidy = String(new.split(whereSeparator: \.isWhitespace).joined(separator: " ").prefix(Self.longestName))
        var all = names ?? [:]
        all[key] = tidy.isEmpty ? nil : tidy
        names = all
    }

    func name(of slot: Slot) -> String { name(slot.rawValue) ?? slot.name }

    // MARK: Painting

    func painting(_ cart: String) -> Painting { paintings?[cart] ?? Painting() }

    mutating func paint(_ cart: String, _ painting: Painting) { paintings = (paintings ?? [:]).merging([cart: painting]) { $1 } }

    // MARK: Earning

    /// Returns true if this star is new and has been added to his stars.
    mutating func find(_ column: Int, _ row: Int, on slot: Slot) -> Bool {
        guard slot.isStarter, slot.original[column, row] == .star,
              found[slot.rawValue, default: []].insert("\(column),\(row)").inserted else { return false }
        stars += 1
        return true
    }

    func foundCount(on slot: Slot) -> Int { found[slot.rawValue]?.count ?? 0 }

    /// Up to 3 for finishing and up to 3 more for picking up stars that weren't new.
    /// A full-length track gives the most; one shorter than 30 squares gives nothing.
    static func bonus(oldStars: Int, squares: Int) -> Int {
        let most = max(0, min(3, squares / 30))
        return most + min(max(0, oldStars), most)
    }

    mutating func finish(oldStars: Int, squares: Int) -> Int {
        let bonus = Self.bonus(oldStars: oldStars, squares: squares)
        stars += bonus
        return bonus
    }

    // MARK: Spending

    /// Pays for the item, if he can afford it and doesn't have it already.
    mutating func buy(_ item: String, price: Int) -> Bool {
        guard !owned.contains(item), stars >= price else { return false }
        stars -= price
        owned.insert(item)
        return true
    }

    mutating func wear(_ item: String, as kind: String) { wearing[kind] = item }
}
