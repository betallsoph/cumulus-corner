import BoothServer

/// The four doors to the shop server. Tests put fakes behind them.
struct Servers {
    var tickets: any TicketServer
    var extras: any ExtrasServer
    var printer: any PrintServer
    var media: any MediaServer

    init(
        tickets: any TicketServer, extras: any ExtrasServer, printer: any PrintServer,
        media: any MediaServer
    ) {
        self.tickets = tickets
        self.extras = extras
        self.printer = printer
        self.media = media
    }

    /// The real one: everything goes through the same gateway.
    init(_ client: GatewayClient) {
        self.init(tickets: client, extras: client, printer: client, media: client)
    }
}
