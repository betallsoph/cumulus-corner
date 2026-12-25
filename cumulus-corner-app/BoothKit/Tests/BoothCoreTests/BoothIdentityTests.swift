import BoothCore
import Testing

struct BoothIdentityTests {
    @Test func nameFollowsLanguage() {
        let booth = BoothIdentity(number: 2)
        #expect(booth.name(in: .vi) == "Buồng 2")
        #expect(booth.name(in: .en) == "Booth 2")
    }
}
