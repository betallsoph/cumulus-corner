import BoothRender
import Testing
@testable import ShaderLab

struct RecordingTests {
    /// Pictures at 30 per second, without the ones named in `missing`.
    private func recording(
        seconds: Int, missing: Set<Int> = [], keepsAll: Bool = true, heat: (Int) -> Int = { _ in 0 }
    ) -> Recording {
        var recording = Recording()
        recording.keepsAll = keepsAll
        for index in 0...(seconds * 30) where !missing.contains(index) {
            let time = 1000 + Double(index) / 30
            recording.wasShown(time, at: time + 0.05)
            recording.add(
                Recording.Shot(
                    time: time, arrival: 20, matte: 10, faces: index % 3 == 0 ? 12 : nil,
                    stages: LiveStage.allCases.map { _ in 1 }),
                state: { MachineState(heat: heat(index / 30), memoryMegabytes: Double(index)) })
        }
        return recording
    }

    @Test func theSlowestInAHundred() throws {
        let spread = try #require(Spread((1...200).map(Double.init).shuffled()))
        #expect(spread.middle == 101)
        #expect(spread.slow == 198)
        #expect(Spread([7]) == Spread([7, 7]))
        #expect(Spread([]) == nil)
    }

    @Test func aSteadyCameraDropsNothing() throws {
        let now = try #require(recording(seconds: 10).numbers(from: 2, to: 4))
        #expect(abs(now.picturesPerSecond - 30) <= 0.5)
        #expect(now.dropped == 0)
        #expect(now.arrival.middle == 20)
        #expect(now.matte.middle == 10)
        #expect(now.faces == Spread([12]))
        #expect(now.gpu.middle == Double(LiveStage.allCases.count))
        #expect(abs(try #require(now.delay).middle - 50) < 0.001)
    }

    @Test func gapsCountAsDroppedPictures() throws {
        let recording = recording(seconds: 10, missing: [100, 101, 150])
        #expect(recording.numbers(from: 0, to: 10)?.dropped == 3)
        #expect(recording.numbers(from: 0, to: 3)?.dropped == 0)
    }

    @Test func theHottestMomentIsKept() {
        let recording = recording(seconds: 10, heat: { $0 == 5 ? 2 : 0 })
        #expect(recording.numbers(from: 0, to: 10)?.state.heat == 2)
        #expect(recording.numbers(from: 6, to: 10)?.state.heat == 0)
    }

    @Test func aMirrorThatIsNotMeasuredForgetsOldPictures() {
        let recording = recording(seconds: 120, keepsAll: false)
        #expect(recording.shots.count <= 600)
        #expect(abs(recording.length - 120) < 0.001)
        #expect(abs((recording.latest?.picturesPerSecond ?? 0) - 30) <= 1)
    }

    @Test func oneLinePerSecond() {
        let lines = recording(seconds: 5, missing: Set(60..<90)).csv().split(separator: "\n")
        #expect(lines.count == 6)
        // Thirteen numbers and one for every GPU stage, in the head and in every line.
        let counts = Set(lines.filter { !$0.hasPrefix("2,") }.map { $0.split(separator: ",").count })
        #expect(counts == [13 + LiveStage.allCases.count])
        #expect(lines[3] == "2,0")
    }

    @Test func aLongRunIsJudgedAtFourMinutes() {
        #expect(recording(seconds: 120).minutes == [1, 2])
        #expect(recording(seconds: 1200).minutes == [1, 2, 5, 10, 20])
        #expect(recording(seconds: 30).minutes.isEmpty)
    }

    @Test @MainActor func theTableHasEveryMeasurement() {
        let table = LabText.table(recording(seconds: 120), about: ["Máy thử"])
        #expect(table.hasPrefix("Máy thử\n"))
        #expect(table.contains("| | phút 1 | phút 2 |"))
        for stage in LiveStage.allCases { #expect(table.contains(LabText.name(of: stage))) }
        #expect(LabText.table(recording(seconds: 5), about: []).contains("| | cả lượt |"))
    }

    @Test func theMachineIsDescribedWithoutItsName() {
        #expect(Machine.description.contains("macOS"))
        #expect(Machine.state().memoryMegabytes > 1)
    }
}
