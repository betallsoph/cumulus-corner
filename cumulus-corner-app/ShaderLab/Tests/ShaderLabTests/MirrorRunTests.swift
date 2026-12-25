import BoothMatte
import Testing
@testable import ShaderLab

struct MirrorRunTests {
    @Test func takesEveryLevelUnlessOneIsNamed() {
        #expect(MirrorRun(["ShaderLab", "--mirror=120"])?.levels == VisionMatte.Level.allCases)
        #expect(MirrorRun(["ShaderLab", "--mirror=120"])?.seconds == 120)
        #expect(MirrorRun(["ShaderLab", "--mirror=1200,balanced"])?.levels == [.balanced])
        #expect(MirrorRun(["ShaderLab", "--mirror=120"])?.isFake == false)
        #expect(MirrorRun(["ShaderLab", "--mirror=20,fake"])?.isFake == true)
        #expect(MirrorRun(["ShaderLab", "--mirror=20,fake"])?.levels == VisionMatte.Level.allCases)
    }

    @Test(arguments: ["--measure", "--mirror=", "--mirror=0", "--mirror=soon", "--mirror=120,pretty"])
    func leavesEverythingElseAlone(_ argument: String) {
        #expect(MirrorRun(["ShaderLab", argument]) == nil)
    }
}
