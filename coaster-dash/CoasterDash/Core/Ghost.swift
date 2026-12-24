/// His best ride on a track. The ride is always worked out the same way, so the moments he tapped are enough
/// to play it again exactly.
struct Ghost: Codable, Equatable {
    /// Which track it was ridden on. Changing the track makes a new race.
    let track: UInt64
    let taps: [Int]
    /// Everything his fingers did, on a track with a bird on it. Holding and letting go matter there.
    let inputs: [Int]?
    let ticks: Int
    let stars: Int

    init(_ ride: Ride) {
        track = ride.level.fingerprint
        taps = ride.taps
        inputs = ride.level.tiles.contains(.bird) ? ride.inputs : nil
        ticks = ride.ticks
        stars = ride.stars.count
    }

    var seconds: Double { Double(ticks) * Ride.tick - Ride.startPause }

    func isBeaten(by other: Ghost) -> Bool {
        other.ticks < ticks || (other.ticks == ticks && other.stars > stars)
    }

    /// Does it still get to the finish at the same moment? Not if the track or the ride rules have changed.
    func works(on level: Level) -> Bool {
        guard track == level.fingerprint else { return false }
        var racer = Racer(self, on: level), events: [RideEvent] = []
        for _ in 0..<ticks { racer.advance(&events) }
        return racer.ride.phase == .finished && racer.ride.ticks == ticks
    }

    /// A ghost out on the track.
    struct Racer {
        private(set) var ride: Ride
        private let inputs: [(tick: Int, input: Ride.Input)]
        private var next = 0

        init(_ ghost: Ghost, on level: Level) {
            ride = Ride(level: level)
            inputs = ghost.inputs?.map { ($0 / 3, Ride.Input(rawValue: max(0, $0) % 3)!) } ?? ghost.taps.map { ($0, .press) }
        }

        mutating func advance(_ events: inout [RideEvent]) {
            while next < inputs.count, inputs[next].tick <= ride.ticks {
                switch inputs[next].input {
                case .press: ride.press()
                case .letGo: ride.letGo()
                case .hopOff: ride.hopOff(&events)
                }
                next += 1
            }
            ride.advance(&events)
        }
    }
}

extension Level {
    /// A number that changes when anything the cart can bump into does. Colours, decorations and surprises don't count.
    var fingerprint: UInt64 {
        tiles.reduce(14_695_981_039_346_656_037) { ($0 ^ UInt64($1.isSurprise ? 0 : $1.rawValue)) &* 1_099_511_628_211 }
    }
}
