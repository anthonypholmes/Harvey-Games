@testable import CoasterDash

/// Tries every possible moment to tap and works out which rides reach the finish.
struct TrackSolver {
    private(set) var canFinish = false
    /// Stars picked up on at least one ride that goes on to finish without crashing.
    private(set) var reachableStars: Set<Int> = []
    /// For each stretch where a tap is needed: how long the stretch of good moments to tap is, in seconds.
    private(set) var tightestJump = Double.infinity
    private(set) var tightestJumpColumn = 0.0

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

        // Roll along the ground from each landing without tapping. If that ends in a crash, count how many
        // of those moments were good ones to tap.
        for depth in layers.indices {
            for index in layers[depth].indices {
                let node = layers[depth][index]
                guard node.wins, node.ride.grounded, node.ride.phase == .rolling else { continue }
                if depth > 0, layers[depth - 1].contains(where: { $0.ride.grounded && $0.next.first == index && $0.wins }) { continue }
                var good = 0, column = 0.0, at = index, level = depth
                while true {
                    let here = layers[level][at]
                    guard here.ride.grounded, here.ride.phase == .rolling else { break }
                    if let tapped = here.tapped, layers[level + 1][tapped].wins { good += 1; column = here.ride.x }
                    guard let roll = here.next.first, roll != here.tapped, layers[level + 1][roll].wins else {
                        let window = Double(good) * Double(frame) * Ride.tick
                        if window < tightestJump { tightestJump = window; tightestJumpColumn = column }
                        break
                    }
                    at = roll
                    level += 1
                }
            }
        }
    }
}
