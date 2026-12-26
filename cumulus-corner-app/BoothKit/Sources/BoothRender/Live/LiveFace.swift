import CoreGraphics

/// Where a face is in the camera picture: from 0 to 1 in both directions, starting at the top left,
/// in the true direction.
public struct LiveFace: Equatable, Sendable {
    /// From the eyebrows to the chin, as face finders give it.
    public var box: CGRect
    /// What must stay sharp: eyes, eyebrows and lips.
    public var sharp: [CGRect]

    public init(box: CGRect, sharp: [CGRect] = []) {
        self.box = box
        self.sharp = sharp
    }

    /// More faces than this are not smoothed, the smallest ones first.
    static let most = 8
    static let mostSharp = 5
    /// How many bytes `most` faces take in the shader.
    static let bytes = most * (1 + mostSharp) * MemoryLayout<SIMD4<Float>>.stride

    /// The same layout as `Face` in Live.metal, one after the other. A size of 0 means there is none.
    static func numbers(_ faces: [LiveFace]) -> [SIMD4<Float>] {
        let largest = faces.sorted { $0.box.width * $0.box.height > $1.box.width * $1.box.height }
            .prefix(most)
        var all = largest.flatMap { face in
            let sharp = face.sharp.prefix(mostSharp).map(oval)
            return [oval(face.box)] + sharp
                + Array(repeating: .zero, count: mostSharp - sharp.count)
        }
        all += Array(repeating: .zero, count: most * (1 + mostSharp) - all.count)
        return all
    }

    /// Middle, and half of width and height.
    private static func oval(_ box: CGRect) -> SIMD4<Float> {
        [Float(box.midX), Float(box.midY), Float(box.width / 2), Float(box.height / 2)]
    }
}
