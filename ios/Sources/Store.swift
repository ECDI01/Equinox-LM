import Foundation
import StoreKit

/// One payment through the App Store that unlocks the full version. The product must be set up in App Store Connect with this id.
/// Builds made without EQUINOX_STORE=YES have no shop and everything is unlocked.
@MainActor
final class Store {
    private let id = "equinox_full"
    private let selling = (Bundle.main.object(forInfoDictionaryKey: "EquinoxStore") as? String) == "YES"
    private let toWeb: ([String: Any]) -> Void
    private var product: Product?
    private var updates: Task<Void, Never>?

    nonisolated init(toWeb: @escaping ([String: Any]) -> Void) { self.toWeb = toWeb }

    func state(_ note: String? = nil) async {
        guard selling else { return toWeb(["type": "store", "mode": "direct"]) }
        listen()
        if product == nil { product = try? await Product.products(for: [id]).first }
        var owned = false
        for await result in Transaction.currentEntitlements {
            if case .verified(let t) = result, t.productID == id, t.revocationDate == nil { owned = true }
        }
        var m: [String: Any] = ["type": "store", "mode": "ios", "owned": owned]
        if let price = product?.displayPrice { m["price"] = price }
        if let note, !owned { m["note"] = note }
        toWeb(m)
    }

    /// Purchases that finish later, such as ones a parent approves
    private func listen() {
        guard updates == nil else { return }
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let t) = result { await t.finish() }
                await self?.state()
            }
        }
    }

    func buy() async {
        guard selling else { return await state() }
        if product == nil { product = try? await Product.products(for: [id]).first }
        guard let product else { return await state("The App Store couldn’t be reached. Check your connection and try again.") }
        do {
            switch try await product.purchase() {
            case .success(let result):
                if case .verified(let t) = result { await t.finish() }
                await state()
            case .pending: await state("Your payment is still being processed. The app unlocks when it finishes.")
            default: await state()
            }
        } catch { await state("The payment didn’t go through. You haven’t been charged by the app.") }
    }

    func restore() async {
        guard selling else { return await state() }
        try? await AppStore.sync()
        await state("No earlier purchase was found on this Apple account.")
    }
}
