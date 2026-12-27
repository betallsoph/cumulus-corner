import CoreGraphics

/// Everything around the customers, in the shape of the photo and in the true direction.
public struct StagePicture: Sendable {
    /// The scene, with the body of the character in it. Where it is clear, the booth's own
    /// backdrop stays.
    public let behind: CGImage
    /// The character's arm.
    public let front: CGImage?

    /// Large enough for the longer side of a print.
    private static let longestSide = 2700.0

    /// `shape` is the photo's width divided by its height. `nil` when there is no memory for it.
    public init?(scene: CGImage?, character: CharacterCatalog.Parts?, shape: Double) {
        if let scene, character == nil {
            behind = scene
            front = nil
            return
        }
        // Even, because camera pictures keep one color for two pixels.
        let width = Int(min(Self.longestSide, Self.longestSide * shape) / 2) * 2
        let height = Int(Double(width) / shape / 2) * 2
        let whole = CGRect(x: 0, y: 0, width: width, height: height)
        guard let back = CGContext.clear(width: width, height: height) else { return nil }
        if let scene {
            let size = CGSize(width: scene.width, height: scene.height)
            let scale = max(whole.width / size.width, whole.height / size.height)
            back.draw(
                scene,
                in: whole.insetBy(
                    dx: (whole.width - size.width * scale) / 2,
                    dy: (whole.height - size.height * scale) / 2))
        }
        var arm: CGImage?
        if let character {
            let body = character.body
            // As high as the photo, at its right edge.
            let across = whole.height * CGFloat(body.width) / CGFloat(body.height)
            let place = CGRect(x: whole.width - across, y: 0, width: across, height: whole.height)
            back.draw(body, in: place)
            if let picture = character.arm {
                guard let context = CGContext.clear(width: width, height: height) else { return nil }
                context.draw(picture, in: place)
                arm = context.makeImage()
            }
        }
        guard let picture = back.makeImage() else { return nil }
        behind = picture
        front = arm
    }
}
