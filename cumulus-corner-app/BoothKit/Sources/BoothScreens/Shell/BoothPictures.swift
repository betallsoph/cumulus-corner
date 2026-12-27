import Observation
import SwiftUI

/// The pictures the screens show. The app fills them in; the screens only draw them.
@Observable
public final class BoothPictures {
    /// Small copies of the photos taken so far. Photo 1 comes first.
    public var photos: [CGImage] = []
    /// A small picture of every scene, by its id.
    public var scenes: [String: CGImage] = [:]
    /// A small picture of every character, by its id.
    public var characters: [String: CGImage] = [:]
    /// The sheet as it will be printed.
    public var sheet: CGImage?
    /// The QR codes of the bank transfers, by the order each one pays.
    public var payCodes: [String: CGImage] = [:]
    /// The QR code to the digital photos, the same as on the print.
    public var downloadCode: CGImage?
    public var hasCameraProblem = false

    public init() {}

    func photo(_ number: Int) -> CGImage? {
        photos.indices.contains(number - 1) ? photos[number - 1] : nil
    }
}

/// A QR code with a black border, as large as its place allows.
struct CodeView: View {
    let code: CGImage

    var body: some View {
        Image(decorative: code, scale: 1)
            .resizable()
            .interpolation(.none)
            .scaledToFit()
            .border(.black, width: 2)
    }
}
