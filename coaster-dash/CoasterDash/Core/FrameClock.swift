/// The time between frames. The system's clock wobbles by a millisecond or two even when the frames themselves come
/// out evenly, and moving things by the wobbly amount looks like judder. So a time close to a whole number of frames
/// counts as exactly that many.
struct FrameClock {
    /// Frames a second the screen can show.
    var rate = 60.0
    private var last = 0.0

    /// Seconds to move everything on by. After a long gap it is a short time, so nothing leaps.
    mutating func step(to now: Double) -> Double {
        let gap = max(0, now - last), frames = (gap * rate).rounded()
        last = now
        return min(0.05, frames >= 1 && abs(gap * rate - frames) < 0.25 ? frames / rate : gap)
    }
}
