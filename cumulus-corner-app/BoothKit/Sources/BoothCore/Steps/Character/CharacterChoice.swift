public struct CharacterChoice: Codable, Equatable, Sendable {
    /// `nil`: nobody stands next to the customers.
    public var characterID: String?
    /// The poses to copy, in the order they were pressed. None: no game.
    public private(set) var poseIDs: [String] = []

    public mutating func togglePose(_ id: String) {
        if let place = poseIDs.firstIndex(of: id) {
            poseIDs.remove(at: place)
        } else {
            poseIDs.append(id)
        }
    }

    public mutating func clearPoses() {
        poseIDs = []
    }
}
