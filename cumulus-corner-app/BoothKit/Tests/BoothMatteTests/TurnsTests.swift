import Synchronization
import Testing
@testable import BoothMatte

struct TurnsTests {
    @Test func onlyOneAtATimeAndNobodyIsForgotten() async {
        let turns = Turns()
        let inside = Mutex(0)
        let finished = Mutex(0)
        await withTaskGroup { group in
            for _ in 0..<200 {
                group.addTask {
                    await turns.take()
                    #expect(inside.withLock { $0 += 1; return $0 } == 1)
                    await Task.yield()
                    inside.withLock { $0 -= 1 }
                    turns.giveBack()
                    finished.withLock { $0 += 1 }
                }
            }
        }
        #expect(finished.withLock { $0 } == 200)
    }
}
