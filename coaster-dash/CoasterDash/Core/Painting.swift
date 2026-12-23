/// A cart he has painted himself: the colour of the box, then every stroke in order.
/// Places and widths are in the cart's own square; see CartArt.
struct Painting: Codable, Equatable {
    struct Stroke: Codable, Equatable {
        /// Nothing means the stroke rubs out.
        var color: UInt32?
        var width: Double
        /// x, y, x, y and so on.
        var points: [Double] = []

        /// Skips points too close together to see, so long scribbles stay small.
        mutating func add(_ x: Double, _ y: Double) {
            let x = (x * 1000).rounded() / 1000, y = (y * 1000).rounded() / 1000
            if points.count >= 2 {
                let across = x - points[points.count - 2], up = y - points[points.count - 1]
                guard across * across + up * up > 0.0001 else { return }
            }
            points += [x, y]
        }
    }

    var box: UInt32 = 0xF1F3FA
    var strokes: [Stroke] = []

    /// The carts he can paint. The names are saved, so never change them.
    static let carts = ["mine1", "mine2", "mine3"]
    /// What one is called until he names it.
    static func standardName(_ cart: String) -> String { "My Cart \((carts.firstIndex(of: cart) ?? 0) + 1)" }
}
