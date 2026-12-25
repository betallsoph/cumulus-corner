import Observation
import SwiftUI

/// The pictures the screens show. The app fills them in; the screens only draw them.
@Observable
public final class BoothPictures {
    /// Small copies of the photos taken so far. Photo 1 comes first.
    public var photos: [CGImage] = []
    /// The sheet as it will be printed.
    public var sheet: CGImage?
    public var hasCameraProblem = false

    public init() {}

    func photo(_ number: Int) -> CGImage? {
        photos.indices.contains(number - 1) ? photos[number - 1] : nil
    }
}
