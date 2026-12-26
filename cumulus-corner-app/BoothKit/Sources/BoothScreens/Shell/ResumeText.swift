import BoothCore

enum ResumeText {
    static func title(_ visit: InterruptedVisit) -> String {
        guard visit.answer == nil else {
            return visit.language.pick("Đang mở lại ảnh của bạn", "Opening your photos again")
        }
        return visit.language.pick(
            "Máy vừa bị tắt ngang. Mình làm tiếp nhé?", "The booth went off. Shall we go on?")
    }

    /// Short sentences, one per line.
    static func facts(_ visit: InterruptedVisit) -> [String] {
        let language = visit.language
        let time = language.pick(
            "Lúc máy tắt thì đồng hồ đứng yên, giờ của bạn tính tiếp từ đó.",
            "The clock stood still meanwhile and goes on from there.")
        let others = language.pick(
            "Nếu đây không phải lượt của bạn thì chọn “Không”.",
            "If this is not your visit, please choose “No”.")
        let package = visit.ticket.map {
            CommonText.visit($0.package.name, people: $0.people, language)
        }
        return [package, photos(visit.photoCount, language), time, others].compactMap(\.self)
    }

    private static func photos(_ count: Int, _ language: Language) -> String {
        guard count > 0 else { return language.pick("Chưa chụp tấm nào.", "No photos yet.") }
        return language.pick(
            "Đã chụp \(count) tấm, ảnh còn đủ.",
            count == 1 ? "Your photo is still there." : "All \(count) photos are still there.")
    }

    static func goOn(_ language: Language) -> String { language.pick("Làm tiếp", "Go on") }

    static func finish(_ visit: InterruptedVisit) -> String {
        visit.photoCount == 0 || visit.isConfirmed
            ? visit.language.pick("Không, kết thúc", "No, finish")
            : visit.language.pick("Không, in ảnh đã chụp", "No, print my photos")
    }

    static func usePanel(_ language: Language) -> String {
        language.pick("Bạn chọn trên bảng bấm nhé", "Please choose on the panel")
    }
}
