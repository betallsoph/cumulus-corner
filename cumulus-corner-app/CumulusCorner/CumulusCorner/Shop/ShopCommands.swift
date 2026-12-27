import BoothServer
import Foundation
import SwiftUI

/// Menu for staff: whether this booth talks to the shop, and what is still to be sent.
struct ShopCommands: Commands {
    let studio: Studio

    var body: some Commands {
        CommandMenu(ShopText.menu) {
            Text(state)
            if !studio.unknownFeatures.isEmpty {
                Text(ShopText.unknownFeatures(studio.unknownFeatures))
            }
            if let sender = studio.shop?.sender {
                Text(ShopText.waiting(sender.prints.count + sender.files.count))
                if !sender.refused.isEmpty {
                    Text(ShopText.refused(sender.refused.count))
                    Button(ShopText.sendAgain) { sender.sendRefusedAgain() }
                }
            }
        }
    }

    private var state: String {
        if let problem = studio.settingsProblem { return ShopText.broken(Self.words(problem)) }
        guard let shop = studio.shop else { return ShopText.tryOut }
        return ShopText.connected(shop.settings.gateway.host() ?? "")
    }

    private static func words(_ problem: SettingsError) -> String {
        switch problem {
        case .unreadable: ShopText.unreadable
        case .unknownFormat(let format): ShopText.newerFormat(format)
        case .badField(let name): ShopText.badField(name)
        }
    }
}
