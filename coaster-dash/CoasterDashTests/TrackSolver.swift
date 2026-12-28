@testable import CoasterDash

/// Tries every possible moment to tap and works out which rides reach the finish.
struct TrackSolver {
    private(set) var canFinish = false
    /// Stars picked up on at least one ride that goes on to finish without crashing.
    private(set) var reachableStars: Set<Int> = []
    /// How forgiving the kindest way through is. Every tap on it can come at any moment in a stretch at least
    /// this many seconds long. Capped at one second.
    private(set) var kindness = 0.0

    private struct Key: Hashable { let x, feet, climb, boost: Int; let upsideDown, grounded: Bool }
    private struct Node { var ride: Ride; var next: [Int]; var stars: Set<Int>; var wins: Bool; var tapped: Int? }

    init(_ level: Level) {
        let frame = 8 // ticks between decisions: 30 a second
        var start = Ride(level: level)
        var events: [RideEvent] = []
        while start.phase != .rolling { start.advance(&events) }

        var layers: [[Node]] = [[Node(ride: start, next: [], stars: [], wins: false, tapped: nil)]]
        while let last = layers.last, !last.isEmpty, layers.count < 60 * 60 {
            var seen: [Key: Int] = [:]
            var layer: [Node] = []
            for index in last.indices where last[index].ride.phase == .rolling {
                for tap in (last[index].ride.grounded ? [false, true] : [false]) {
                    var ride = last[index].ride
                    if tap { ride.press() }
                    events.removeAll()
                    for _ in 0..<frame { ride.advance(&events) }
                    if case .crashed = ride.phase { continue }
                    let key = Key(x: Int(ride.x * 200), feet: Int(ride.feet * 200), climb: Int(ride.climb * 20),
                                  boost: Int(ride.boost * 200), upsideDown: ride.upsideDown, grounded: ride.grounded)
                    let target: Int
                    if let known = seen[key] { target = known } else {
                        target = layer.count
                        seen[key] = target
                        layer.append(Node(ride: ride, next: [], stars: [], wins: ride.phase == .finished, tapped: nil))
                    }
                    for case let .star(column, row) in events { layer[target].stars.insert(Level.index(column, row)) }
                    layers[layers.count - 1][index].next.append(target)
                    if tap { layers[layers.count - 1][index].tapped = target }
                }
            }
            layers.append(layer)
        }

        for depth in stride(from: layers.count - 2, through: 0, by: -1) {
            for index in layers[depth].indices where layers[depth][index].ride.phase == .rolling {
                layers[depth][index].wins = layers[depth][index].next.contains { layers[depth + 1][$0].wins }
            }
        }
        canFinish = layers[0][0].wins
        for layer in layers { for node in layer where node.wins { reachableStars.formUnion(node.stars) } }

        let longest = Int(1 / (Double(frame) * Ride.tick))
        for needed in stride(from: longest, to: 0, by: -1) where Self.isKind(layers, needed) {
            kindness = Double(needed * frame) * Ride.tick
            break
        }
    }

    /// Is there a way through where each tap has at least `needed` good moments in a row?
    private static func isKind(_ layers: [[Node]], _ needed: Int) -> Bool {
        var laterGood: [Bool] = [], laterRun: [Int] = []
        for layer in layers.reversed() {
            var good = Array(repeating: false, count: layer.count), run = Array(repeating: 0, count: layer.count)
            for (index, node) in layer.enumerated() {
                if node.ride.phase == .finished { good[index] = true; continue }
                let roll = node.next.first { $0 != node.tapped }
                if let tapped = node.tapped, laterGood[tapped] { run[index] = 1 + (roll.map { laterRun[$0] } ?? 0) }
                good[index] = run[index] >= needed || (roll.map { laterGood[$0] } ?? false)
            }
            (laterGood, laterRun) = (good, run)
        }
        return laterGood[0]
    }
}
