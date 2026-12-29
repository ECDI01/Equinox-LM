package au.equinoxlm.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowManager
import android.webkit.*
import android.widget.FrameLayout
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File

class MainActivity : Activity(), SensorEventListener {
    lateinit var web: WebView
        private set
    private lateinit var meter: CameraMeter
    private lateinit var store: Store
    private lateinit var sensors: SensorManager
    private var wantMeter = false
    private var resumed = false
    private var asking = false
    private var awake = false          // the long exposure countdown keeps the screen on
    private var picking: ValueCallback<Array<Uri>>? = null
    private var captureUri: Uri? = null
    private var captureWaiting = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        sensors = getSystemService(SensorManager::class.java)
        meter = CameraMeter(applicationContext, ::toWeb)
        web = WebView(this).apply {
            setBackgroundColor(Color.BLACK)   // matches the loading screen
            overScrollMode = View.OVER_SCROLL_NEVER
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.textZoom = 100
        }
        val assets = WebViewAssetLoader.Builder()
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) = assets.shouldInterceptRequest(r.url)
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (r.url.host == WebViewAssetLoader.DEFAULT_DOMAIN) return false
                if (r.url.scheme == "https") try { startActivity(Intent(Intent.ACTION_VIEW, r.url)) } catch (_: Exception) {}
                return true
            }
            override fun onRenderProcessGone(v: WebView, d: RenderProcessGoneDetail): Boolean { recreate(); return true }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(v: WebView, done: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                picking?.onReceiveValue(null)
                picking = done
                if (p.isCaptureEnabled) takePhoto() else pickPhotos(p.mode == FileChooserParams.MODE_OPEN_MULTIPLE)
                return true
            }
        }
        // Only the bundled page can load here (see shouldOverrideUrlLoading), so only it can reach this.
        web.addJavascriptInterface(Bridge(), "EquinoxAndroid")
        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)   // matches the loading screen
            addView(web, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            setOnApplyWindowInsetsListener { v, w ->
                if (android.os.Build.VERSION.SDK_INT >= 30) {
                    val i = w.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
                    v.setPadding(i.left, i.top, i.right, i.bottom)
                } else @Suppress("DEPRECATION") v.setPadding(
                    w.systemWindowInsetLeft, w.systemWindowInsetTop, w.systemWindowInsetRight, w.systemWindowInsetBottom)
                w
            }
        }
        setContentView(root)
        store = Store(this, ::toWeb)
        web.loadUrl("https://${WebViewAssetLoader.DEFAULT_DOMAIN}/web/index.html")
    }

    private inner class Bridge {
        @JavascriptInterface fun post(text: String) {
            val m = JSONObject(text)
            runOnUiThread {
                when (m.getString("type")) {
                    "meter" -> { wantMeter = m.getBoolean("on"); if (wantMeter) startMeter(m.optBoolean("ask")) else stopMeter() }
                    "ready" -> { val ink = Color.rgb(17, 17, 17); web.setBackgroundColor(ink); (web.parent as View).setBackgroundColor(ink) }
                    "theme" -> theme(m.getBoolean("dark"))
                    "awake" -> { awake = m.getBoolean("on"); keepOn() }
                    "locate" -> locate()
                    "store" -> when (m.optString("ask")) { "buy" -> store.buy(); "restore" -> store.restore(); else -> store.state() }
                    "spot" -> meter.spot(m.getDouble("x").toFloat(), m.getDouble("y").toFloat())
                    "share" -> share(m.getString("name"), Base64.decode(m.getString("data"), Base64.DEFAULT))
                    "save" -> save(m.getString("name"), Base64.decode(m.getString("data"), Base64.DEFAULT))
                }
            }
        }
    }

    /** Match the strips behind the phone's own bars to the app's theme. */
    @Suppress("DEPRECATION")
    private fun theme(dark: Boolean) {
        val back = if (dark) Color.rgb(22, 22, 22) else Color.WHITE
        web.setBackgroundColor(back); (web.parent as View).setBackgroundColor(back)
        window.statusBarColor = back; window.navigationBarColor = back
        val light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        val view = window.decorView
        view.systemUiVisibility = if (dark) view.systemUiVisibility and light.inv() else view.systemUiVisibility or light
    }

    fun toWeb(m: JSONObject) {
        val js = "window.EquinoxNative&&EquinoxNative.receive($m)"
        runOnUiThread { if (!isDestroyed) web.evaluateJavascript(js, null) }
    }

    private fun allowed() = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED

    private fun startMeter(ask: Boolean) {
        if (!resumed || asking) return
        sensors.getDefaultSensor(Sensor.TYPE_LIGHT)?.let { sensors.registerListener(this, it, SensorManager.SENSOR_DELAY_UI) }
        keepOn(true)
        val asked = getPreferences(MODE_PRIVATE).getBoolean("asked", false)
        when {
            allowed() -> meter.start()
            !asked || (ask && shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) -> askCamera()
            ask -> startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
            else -> denied()
        }
    }

    private fun stopMeter() {
        meter.stop()
        sensors.unregisterListener(this)
        keepOn()
    }

    private fun keepOn(on: Boolean = false) {
        if (on || awake) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    // ---- rough location for the planner, only when the button is pressed. It never leaves the phone.
    private fun locate() {
        if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            if (asking) return
            asking = true
            requestPermissions(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION), 4)
        } else findPlace()
    }

    @SuppressLint("MissingPermission")
    private fun findPlace() {
        val lm = getSystemService(LocationManager::class.java)
        val fail = { toWeb(JSONObject().put("type", "location").put("reason", "none")) }
        val send = { p: android.location.Location -> toWeb(JSONObject().put("type", "location").put("lat", p.latitude).put("lon", p.longitude)) }
        try {
            val last = lm.getProviders(true).mapNotNull { try { lm.getLastKnownLocation(it) } catch (_: SecurityException) { null } }.maxByOrNull { it.time }
            // a fix from the last half hour is close enough for sun and moon times
            if (last != null && System.currentTimeMillis() - last.time < 1_800_000) { send(last); return }
            val from = when {
                Build.VERSION.SDK_INT >= 31 && lm.isProviderEnabled(LocationManager.FUSED_PROVIDER) -> LocationManager.FUSED_PROVIDER
                lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
                else -> null
            }
            if (from == null || Build.VERSION.SDK_INT < 30) { if (last != null) send(last) else fail(); return }
            lm.getCurrentLocation(from, null, mainExecutor) { p -> if (p != null) send(p) else if (last != null) send(last) else fail() }
        } catch (_: Exception) { fail() }
    }

    private fun denied() = toWeb(JSONObject().put("type", "camerror").put("reason", "denied"))

    private fun askCamera() {
        asking = true
        getPreferences(MODE_PRIVATE).edit().putBoolean("asked", true).apply()
        requestPermissions(arrayOf(Manifest.permission.CAMERA), 1)
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<String>, results: IntArray) {
        asking = false
        if (code == 4) {
            if (results.firstOrNull() == PackageManager.PERMISSION_GRANTED) findPlace()
            else toWeb(JSONObject().put("type", "location").put("reason", "denied"))
        }
        val ok = allowed()
        if (captureWaiting) { captureWaiting = false; if (ok) takePhoto() else { finishPick(null); say("Allow the camera to take lesson photos.") } }
        if (wantMeter && resumed) { if (ok) meter.start() else denied() }
    }

    override fun onResume() { super.onResume(); resumed = true; web.onResume(); store.resume(); keepOn(); if (wantMeter) startMeter(false) }
    override fun onPause() { resumed = false; stopMeter(); web.onPause(); super.onPause() }
    override fun onDestroy() { meter.stop(); store.close(); (web.parent as? ViewGroup)?.removeView(web); web.destroy(); super.onDestroy() }

    override fun onSensorChanged(e: SensorEvent) { toWeb(JSONObject().put("type", "light").put("lux", e.values[0].toDouble())) }
    override fun onAccuracyChanged(s: Sensor?, a: Int) {}

    // ---- lesson photos
    private fun sharedFile(name: String): Uri {
        val dir = File(cacheDir, "shared").apply { mkdirs() }
        return FileProvider.getUriForFile(this, "$packageName.files", File(dir, name))
    }

    private fun takePhoto() {
        if (!allowed()) { captureWaiting = true; askCamera(); return }
        stopMeter()
        val uri = sharedFile("photo-${System.currentTimeMillis()}.jpg")
        captureUri = uri
        val i = Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, uri)
            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        i.clipData = ClipData.newRawUri(null, uri)
        try { startActivityForResult(i, 2) } catch (e: Exception) { finishPick(null); say("No camera app was found.") }
    }

    private fun pickPhotos(many: Boolean) {
        val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, many)
        try { startActivityForResult(i, 3) } catch (e: Exception) { finishPick(null); say("No photo app was found.") }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(code: Int, result: Int, data: Intent?) {
        val clip = data?.clipData
        finishPick(when {
            result != RESULT_OK -> null
            code == 2 -> captureUri?.let { arrayOf(it) }
            clip != null -> Array(clip.itemCount) { clip.getItemAt(it).uri }
            else -> data?.data?.let { arrayOf(it) }
        })
    }

    private fun finishPick(uris: Array<Uri>?) { picking?.onReceiveValue(uris); picking = null; captureUri = null }

    // ---- comparisons
    private fun share(name: String, bytes: ByteArray) {
        val uri = sharedFile(name)
        contentResolver.openOutputStream(uri, "wt")?.use { it.write(bytes) }
        val i = Intent(Intent.ACTION_SEND).setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, uri)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        i.clipData = ClipData.newRawUri(null, uri)
        startActivity(Intent.createChooser(i, "Share your comparison"))
    }

    private fun save(name: String, bytes: ByteArray) {
        val v = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, name)
            put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
            put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Equinox LM")
        }
        val ok = try {
            contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v)
                ?.let { u -> contentResolver.openOutputStream(u)?.use { it.write(bytes); true } } ?: false
        } catch (e: Exception) { false }
        say(if (ok) "Saved to your photos, in the Equinox LM album." else "The image couldn’t be saved.")
    }

    private fun say(text: String) = toWeb(JSONObject().put("type", "toast").put("text", text))

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        web.evaluateJavascript("!!(window.EquinoxNative&&EquinoxNative.back())") { if (it != "true") finish() }
    }
}
