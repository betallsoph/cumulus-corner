import BoothCore

enum AwayText {
    static func title(_ notice: AwayNotice) -> String {
        let price = CommonText.money(notice.totalVnd)
        return notice.language.pick(
            "Mời bạn ra quầy trả \(price)", "Please pay \(price) at the counter")
    }

    /// Short sentences, one per line.
    static func facts(_ language: Language) -> [String] {
        [
            comeBack(language),
            language.pick(
                "Ảnh đã chụp và ảnh đã chọn còn nguyên.",
                "Your photos and your choices are kept."),
            language.pick(
                "Có khách khác trong buồng thì bạn đợi họ xong rồi vô nhé.",
                "If somebody else is in the booth, please wait until they are done."),
        ]
    }

    static func comeBack(_ language: Language) -> String {
        language.pick(
            "Trả tiền xong, bạn quay lại buồng này nhập mã vé lúc nãy để chụp tiếp.",
            "Then come back to this booth and enter your ticket code again to go on.")
    }

    static func close(_ language: Language) -> String { language.pick("Đã hiểu", "Got it") }
}
