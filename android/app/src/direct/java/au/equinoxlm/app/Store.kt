package au.equinoxlm.app

import android.app.Activity
import org.json.JSONObject

/** The copy downloaded from GitHub: no shop, so everything is unlocked. The Play Store copy uses src/play instead. */
@Suppress("UNUSED_PARAMETER")
class Store(activity: Activity, private val toWeb: (JSONObject) -> Unit) {
    fun state() = toWeb(JSONObject().put("type", "store").put("mode", "direct"))
    fun buy() = state()
    fun restore() = state()
    fun resume() {}
    fun close() {}
}
