package au.equinoxlm.app

import android.app.Activity
import com.android.billingclient.api.*
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClient.ProductType
import org.json.JSONObject

/** One payment through Google Play that unlocks the full version. The product must be set up in the Play Console with this id. */
class Store(private val activity: Activity, private val toWeb: (JSONObject) -> Unit) {
    private val id = "equinox_full"
    private var product: ProductDetails? = null
    private var owned: Boolean? = null      // null until Google Play has answered

    private val client = BillingClient.newBuilder(activity)
        .setListener { r, bought ->
            when (r.responseCode) {
                BillingResponseCode.OK -> check(bought.orEmpty(), false)
                BillingResponseCode.USER_CANCELED -> state()
                BillingResponseCode.ITEM_ALREADY_OWNED -> purchases(false)
                else -> state("The payment didn’t go through. You haven’t been charged by the app.")
            }
        }
        .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
        .enableAutoServiceReconnection()
        .build()

    init { connect() }

    private fun connect(then: () -> Unit = {}): Unit = client.startConnection(object : BillingClientStateListener {
        override fun onBillingSetupFinished(r: BillingResult) {
            if (r.responseCode == BillingResponseCode.OK) { details { state() }; purchases(false); then() } else state()
        }
        override fun onBillingServiceDisconnected() {}
    })

    private fun details(then: () -> Unit) {
        val ask = QueryProductDetailsParams.newBuilder().setProductList(listOf(
            QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(ProductType.INAPP).build())).build()
        client.queryProductDetailsAsync(ask) { r, found ->
            if (r.responseCode == BillingResponseCode.OK) product = found.productDetailsList.firstOrNull()
            then()
        }
    }

    private fun purchases(said: Boolean): Unit = client.queryPurchasesAsync(
        QueryPurchasesParams.newBuilder().setProductType(ProductType.INAPP).build()) { r, list ->
        // on an error keep what was known, so losing signal never locks a buyer out
        if (r.responseCode == BillingResponseCode.OK) { owned = false; check(list, said) }
        else state(if (said) "Google Play couldn’t be reached. Check your connection and try again." else null)
    }

    private fun check(list: List<Purchase>, said: Boolean) {
        val mine = list.filter { id in it.products }
        val paid = mine.filter { it.purchaseState == Purchase.PurchaseState.PURCHASED }
        if (paid.isNotEmpty()) owned = true
        // Google refunds a purchase that is not confirmed within three days
        paid.filter { !it.isAcknowledged }.forEach {
            client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(it.purchaseToken).build()) {}
        }
        state(when {
            paid.isNotEmpty() -> null
            mine.any { it.purchaseState == Purchase.PurchaseState.PENDING } -> "Your payment is still being processed. The app unlocks when it finishes."
            said -> "No earlier purchase was found on this Google account."
            else -> null
        })
    }

    fun state(note: String? = null) {
        val m = JSONObject().put("type", "store").put("mode", "play")
        owned?.let { m.put("owned", it) }
        product?.oneTimePurchaseOfferDetailsList?.firstOrNull()?.let { m.put("price", it.formattedPrice) }
        if (note != null) m.put("note", note)
        toWeb(m)
    }

    fun buy() {
        val p = product
        if (p == null) {
            val again = { details { if (product != null) activity.runOnUiThread { buy() } else state("Google Play couldn’t be reached. Check your connection and try again.") } }
            if (client.isReady) again() else state("Google Play couldn’t be reached. Check your connection and try again.")
            return
        }
        val item = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p)
        p.oneTimePurchaseOfferDetailsList?.firstOrNull()?.offerToken?.let { item.setOfferToken(it) }
        client.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(item.build())).build())
    }

    fun restore() { if (client.isReady) purchases(true) else connect { purchases(true) } }
    fun resume() { if (client.isReady) purchases(false) }
    fun close() = client.endConnection()
}
