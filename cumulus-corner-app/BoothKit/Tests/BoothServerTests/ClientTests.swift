import BoothCore
import Foundation
import Testing
@testable import BoothServer

/// Every call against `shared-contracts/api/booth.en.md`, `print.en.md` and `media.en.md`.
struct ClientTests {
    private static let redeemed = """
        {"sessionId":"ses_1","packageId":"hoc-sinh","people":3,"lang":"en","queueNumber":"A07",\
        "startedAt":"2026-12-25T17:00:00.000Z","resume":null}
        """

    // MARK: Ticket

    @Test func aRightCodeOpensAVisit() async throws {
        let (client, host) = try FakeGateway.client(.init(status: 200, body: Self.redeemed))
        let redeemed = try await client.redeem("004211")
        #expect(
            redeemed
                == RedeemedTicket(
                    ticket: Ticket(
                        sessionID: "ses_1", package: PhotoPackage.with(id: "hoc-sinh")!, people: 3,
                        language: .en)))
        let call = try #require(FakeGateway.calls(to: host).first)
        #expect(call.method == "POST" && call.path == "/api/payment/booth/tickets/redeem")
        #expect(call.json == #"{"code":"004211"}"#)
        #expect(call.headers["Authorization"] == "Device ccd_secret")
        #expect(call.headers["Content-Type"] == "application/json")
    }

    @Test(arguments: [0, 3])
    func anOldCodeLeadsBackToItsVisit(shots: Int) async throws {
        let (client, _) = try FakeGateway.client(
            .init(
                status: 200,
                body: Self.redeemed.replacing(
                    #""resume":null"#, with: #""resume":{"reshootShots":\#(shots)}"#)))
        let redeemed = try await client.redeem("004211")
        #expect(redeemed.ticket.sessionID == "ses_1" && redeemed.reshootShots == shots)
    }

    static let problems: [(FakeGateway.Answer, ServerError)] = [
        (.no(404, "ticket_not_usable"), .ticketNotUsable),
        (.no(409, "reshoot_not_paid"), .refused("reshoot_not_paid")),
        (.no(409, "other_booth"), .refused("other_booth")),
        (.no(429, "too_many_attempts", headers: ["Retry-After": "287"]), .tooManyAttempts(seconds: 287)),
        (.no(429, "too_many_attempts"), .tooManyAttempts(seconds: 300)),
        (.no(429, "rate_limited", headers: ["Retry-After": "1"]), .noAnswer),
        (.no(401, "unauthorized_device"), .notAllowed),
        (.no(403, "unknown_booth"), .notAllowed),
        (.no(403, "forbidden_route"), .notAllowed),
        (.no(404, "route_not_found"), .noAnswer),
        (.no(400, "invalid_request"), .refused("invalid_request")),
        (.no(502, "upstream_unavailable"), .noAnswer),
        (.init(status: 500, body: "<html>"), .noAnswer),
        (.init(status: 404, body: "404 page not found"), .noAnswer),
        (.dropped, .noAnswer),
        (.init(status: 200, body: #"{"sessionId":"ses_1"}"#), .badAnswer),
        (
            .init(
                status: 200,
                body: #"{"sessionId":"s","packageId":"goi-moi","people":1,"lang":"vi"}"#),
            .unknownPackage
        ),
    ]

    @Test(arguments: problems)
    func everyOtherAnswerHasItsError(answer: FakeGateway.Answer, error: ServerError) async throws {
        let (client, _) = try FakeGateway.client(answer)
        await #expect(throws: error) { try await client.redeem("123456") }
    }

    @Test func theSameCodeCanBeSentAgainAfterADroppedConnection() async throws {
        let (client, host) = try FakeGateway.client(
            .dropped, .init(status: 200, body: Self.redeemed))
        await #expect(throws: ServerError.noAnswer) { try await client.redeem("123456") }
        #expect(try await client.redeem("123456").ticket.sessionID == "ses_1")
        #expect(FakeGateway.calls(to: host).map(\.json) == Array(repeating: #"{"code":"123456"}"#, count: 2))
    }

    @Test func asksWhetherAnotherBoothHasTheTicket() async throws {
        let (client, host) = try FakeGateway.client(
            .init(status: 200, body: #"{"sessionId":"ses_1","reopenedAt":null}"#),
            .init(status: 200, body: #"{"sessionId":"ses_1","reopenedAt":"2026-12-26T09:00:00.000Z"}"#),
            .init(status: 200, body: #"{"sessionId":"ses_2","reopenedAt":"2026-12-26T09:00:00.000Z"}"#),
            .no(404, "session_not_found"))
        #expect(try await client.isReopened("ses_1") == false)
        #expect(try await client.isReopened("ses_1"))
        await #expect(throws: ServerError.badAnswer) { try await client.isReopened("ses_1") }
        await #expect(throws: ServerError.refused("session_not_found")) {
            try await client.isReopened("ses_1")
        }
        let call = try #require(FakeGateway.calls(to: host).first)
        #expect(call.method == "GET" && call.path == "/api/payment/booth/sessions/ses_1")
    }

    // MARK: Extras

    @Test func readsThePricesAndSkipsWhatItDoesNotKnow() async throws {
        let (client, host) = try FakeGateway.client(
            .init(
                status: 200,
                body: """
                    {"items":[
                      {"id":"extra_print","name":{"vi":"a","en":"b"},"priceVnd":16000,"maxPerOrder":4},
                      {"id":"reshoot_2","name":{"vi":"a","en":"b"},"priceVnd":17000,"maxPerOrder":1,"shots":2},
                      {"id":"new_item","name":{"vi":"a","en":"b"},"priceVnd":1,"maxPerOrder":1}]}
                    """))
        #expect(
            try await client.prices()
                == AddonPrices(
                    extraPrintVnd: 16_000, maxExtraPrints: 4, digitalVnd: nil,
                    reshoots: [Reshoot(id: "reshoot_2", priceVnd: 17_000, shots: 2)]))
        #expect(FakeGateway.calls(to: host).first?.path == "/api/payment/booth/catalog")
    }

    @Test func ordersExtrasAndAsksAboutThem() async throws {
        let waiting = """
            {"id":"add_1","code":"DL1-M001","boothNumber":1,"items":[],"totalVnd":40000,
             "paymentMethod":"cash","status":"awaiting_cash","cancelReason":null,"printState":"none",
             "digitalUnlocked":false,"createdAt":"2026-12-25T17:00:00.000Z","paidAt":null,
             "bank":null,"sessionId":"ses_1"}
            """
        // The counter shows a QR code, and then the money is there.
        let scanning = """
            {"id":"add_1","totalVnd":40000,"status":"awaiting_payment",
             "bank":{"qrPayload":"000201","transferNote":"DL1-M001","expiresAt":"2026-12-25T17:30:00.000Z"}}
            """
        let paid = #"{"id":"add_1","totalVnd":40000,"status":"paid","bank":null}"#
        let (client, host) = try FakeGateway.client(
            .init(status: 201, body: waiting), .init(status: 200, body: scanning),
            .init(status: 200, body: paid))
        let order = try await client.order(
            ExtrasWish(extraPrints: 2, hasDigital: true, sessionID: "ses_1"))
        #expect(order == ExtrasOrder(id: "add_1", totalVnd: 40_000, status: .awaitingCash))
        #expect(try await client.order(id: "add_1").status == .awaitingPayment)
        #expect(try await client.order(id: "add_1").status == .paid)

        let calls = FakeGateway.calls(to: host)
        #expect(calls.map(\.method) == ["POST", "GET", "GET"])
        #expect(calls[0].path == "/api/payment/booth/addons")
        #expect(calls[1].path == "/api/payment/booth/addons/add_1")
        #expect(
            calls[0].json == """
                {"items":[{"id":"extra_print","quantity":2},{"id":"digital_upgrade","quantity":1}],\
                "sessionId":"ses_1"}
                """)
    }

    /// Alone on its order, once, and for a visit the server knows. It takes nothing else.
    @Test func morePhotosAreOrderedAlone() async throws {
        let (client, host) = try FakeGateway.client(
            .init(status: 201, body: #"{"id":"add_3","totalVnd":20000,"status":"awaiting_cash"}"#),
            .no(409, "invalid_state"))
        let wish = ExtrasWish(
            reshoot: Reshoot(id: "reshoot_3", priceVnd: 20_000, shots: 3), sessionID: "ses_1")
        #expect(try await client.order(wish).status == .awaitingCash)
        await #expect(throws: ServerError.refused("invalid_state")) {
            try await client.order(wish)
        }
        #expect(
            FakeGateway.calls(to: host).first?.json == """
                {"items":[{"id":"reshoot_3","quantity":1}],"sessionId":"ses_1"}
                """)
    }

    // MARK: Print

    @Test func aSheetIsSentWithItsJobID() async throws {
        let (client, host) = try FakeGateway.client(
            .init(status: 201), .init(status: 200), .no(409, "job_conflict"))
        let job = PrintJob(
            id: "11111111-1111-4111-8111-111111111111", kind: .extra, copies: 3, sessionID: "ses_1")
        // Bigger than one read of a stream.
        let sheet = Data((0..<200_000).map { UInt8(truncatingIfNeeded: $0) })
        try await client.send(job, sheet: sheet)
        try await client.send(job, sheet: sheet)
        await #expect(throws: ServerError.refused("job_conflict")) {
            try await client.send(job, sheet: sheet)
        }
        let calls = FakeGateway.calls(to: host)
        #expect(calls.count == 3)
        for call in calls {
            #expect(call.method == "PUT" && call.path == "/api/print/booth/jobs/\(job.id)")
            #expect(call.query == ["copies": "3", "kind": "extra", "sessionId": "ses_1"])
            #expect(call.headers["Content-Type"] == "image/png")
            #expect(call.body == sheet)
        }
    }

    // MARK: Digital files

    @Test func handsOverAVisit() async throws {
        let code = "AAAAAAAAAAAAAAAAAAAAAA"
        let empty = #"{"code":"\#(code)","state":"receiving","files":[]}"#
        let full = #"{"code":"\#(code)","state":"waiting_to_upload","files":[{"name":"photo-1.jpg","bytes":3}]}"#
        let (client, host) = try FakeGateway.client(
            .init(status: 201, body: empty), .init(status: 201, body: full),
            .no(409, "files_missing"), .init(status: 200, body: full))
        let info = VisitInfo(
            sessionId: "ses_1", packageId: "cap-doi", digitalIncluded: true, lang: "vi",
            shotAt: "2026-12-25T17:00:00Z")
        #expect(try await client.open(code, info).isReceiving)
        try await client.send(Data([1, 2, 3]), name: "photo-1.jpg", to: code)
        let files = [VisitFile(name: "photo-1.jpg", bytes: 3)]
        await #expect(throws: ServerError.refused("files_missing")) {
            try await client.complete(code, files: files)
        }
        try await client.complete(code, files: files)

        let visit = "/api/media/booth/sessions/\(code)"
        let calls = FakeGateway.calls(to: host)
        #expect(calls.map(\.method) == ["PUT", "PUT", "POST", "POST"])
        #expect(
            calls.map(\.path) == [
                visit, "\(visit)/files/photo-1.jpg", "\(visit)/complete", "\(visit)/complete",
            ])
        #expect(
            calls[0].json == """
                {"digitalIncluded":true,"lang":"vi","packageId":"cap-doi","sessionId":"ses_1",\
                "shotAt":"2026-12-25T17:00:00Z"}
                """)
        #expect(calls[1].headers["Content-Type"] == "image/jpeg" && calls[1].body == Data([1, 2, 3]))
        #expect(calls[3].json == #"{"files":[{"bytes":3,"name":"photo-1.jpg"}]}"#)
    }

    /// The shop's cloud-uploader refuses a file whose type and name do not fit together.
    @Test func everyFileIsSentAsWhatItIs() async throws {
        let types = [
            "sheet-1.png": "image/png", "photo-12.jpg": "image/jpeg", "gif-1.gif": "image/gif",
            "video-1.mp4": "video/mp4",
        ]
        for (name, type) in types {
            let (client, host) = try FakeGateway.client(.init(status: 201))
            try await client.send(Data([1]), name: name, to: "AAAAAAAAAAAAAAAAAAAAAA")
            #expect(FakeGateway.calls(to: host).first?.headers["Content-Type"] == type, "\(name)")
        }
    }
}
