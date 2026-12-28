package au.equinoxlm.app

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.ImageFormat
import android.graphics.Rect
import android.graphics.YuvImage
import android.hardware.camera2.*
import android.hardware.camera2.params.OutputConfiguration
import android.hardware.camera2.params.SessionConfiguration
import android.media.Image
import android.media.ImageReader
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import android.util.Base64
import android.util.Size
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import kotlin.math.abs

/** Reads the back camera's live exposure and picture. Nothing is saved. */
class CameraMeter(context: Context, private val send: (JSONObject) -> Unit) {
    private val manager = context.getSystemService(CameraManager::class.java)
    private var thread: HandlerThread? = null
    private var handler: Handler? = null
    private var device: CameraDevice? = null
    private var reader: ImageReader? = null
    private var run = 0

    @Volatile private var spotX = -1f
    @Volatile private var spotY = -1f
    private var exposure: Long? = null
    private var iso: Double? = null
    private var aperture = 1.8
    private var results = 0
    private var lastFrame = 0L

    fun spot(x: Float, y: Float) { spotX = x; spotY = y }

    @SuppressLint("MissingPermission")
    fun start() {
        if (thread != null) return
        val mine = ++run
        val t = HandlerThread("meter").apply { start() }
        val h = Handler(t.looper)
        thread = t; handler = h
        exposure = null; iso = null; results = 0
        try {
            val id = manager.cameraIdList.firstOrNull {
                manager.getCameraCharacteristics(it).get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
            } ?: return fail("none")
            val info = manager.getCameraCharacteristics(id)
            aperture = info.get(CameraCharacteristics.LENS_INFO_AVAILABLE_APERTURES)?.firstOrNull()?.toDouble() ?: 1.8
            val rotation = info.get(CameraCharacteristics.SENSOR_ORIENTATION) ?: 90
            val size = pickSize(info.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)?.getOutputSizes(ImageFormat.YUV_420_888))
                ?: return fail("none")
            val r = ImageReader.newInstance(size.width, size.height, ImageFormat.YUV_420_888, 3)
            reader = r
            r.setOnImageAvailableListener({ src -> src.acquireLatestImage()?.use { onImage(it, rotation) } }, h)
            manager.openCamera(id, object : CameraDevice.StateCallback() {
                override fun onOpened(camera: CameraDevice) {
                    if (mine != run) { camera.close(); return }
                    device = camera
                    try { preview(camera, r, info, h, mine) } catch (e: Exception) { if (mine == run) fail("busy") }
                }
                override fun onDisconnected(camera: CameraDevice) { camera.close(); if (mine == run) fail("busy") }
                override fun onError(camera: CameraDevice, error: Int) { camera.close(); if (mine == run) fail("busy") }
            }, h)
        } catch (e: SecurityException) { fail("denied")
        } catch (e: Exception) { fail("busy") }
    }

    private fun preview(camera: CameraDevice, r: ImageReader, info: CameraCharacteristics, h: Handler, mine: Int) {
        val request = camera.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW).apply {
            addTarget(r.surface)
            set(CaptureRequest.CONTROL_MODE, CameraMetadata.CONTROL_MODE_AUTO)
            set(CaptureRequest.CONTROL_AE_MODE, CameraMetadata.CONTROL_AE_MODE_ON)
            val focus = info.get(CameraCharacteristics.CONTROL_AF_AVAILABLE_MODES) ?: IntArray(0)
            if (CameraMetadata.CONTROL_AF_MODE_CONTINUOUS_PICTURE in focus)
                set(CaptureRequest.CONTROL_AF_MODE, CameraMetadata.CONTROL_AF_MODE_CONTINUOUS_PICTURE)
            // A low minimum frame rate lets the camera use longer exposures, so it can read dimmer light.
            info.get(CameraCharacteristics.CONTROL_AE_AVAILABLE_TARGET_FPS_RANGES)
                ?.filter { it.upper in 15..30 }?.minByOrNull { it.lower * 100 - it.upper }
                ?.let { set(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, it) }
        }.build()
        val onResult = object : CameraCaptureSession.CaptureCallback() {
            override fun onCaptureCompleted(s: CameraCaptureSession, q: CaptureRequest, result: TotalCaptureResult) {
                val time = result.get(CaptureResult.SENSOR_EXPOSURE_TIME)
                val gain = result.get(CaptureResult.SENSOR_SENSITIVITY)
                val boost = result.get(CaptureResult.CONTROL_POST_RAW_SENSITIVITY_BOOST) ?: 100
                result.get(CaptureResult.LENS_APERTURE)?.takeIf { it > 0 }?.let { aperture = it.toDouble() }
                if (time != null && time > 0 && gain != null && gain > 0) { exposure = time; iso = gain * boost / 100.0 }
                else if (++results == 40 && exposure == null && mine == run) fail("values")
            }
        }
        val state = object : CameraCaptureSession.StateCallback() {
            override fun onConfigured(s: CameraCaptureSession) {
                if (mine == run) try { s.setRepeatingRequest(request, onResult, h) } catch (e: Exception) { if (mine == run) fail("busy") }
            }
            override fun onConfigureFailed(s: CameraCaptureSession) { if (mine == run) fail("busy") }
        }
        camera.createCaptureSession(SessionConfiguration(SessionConfiguration.SESSION_REGULAR,
            listOf(OutputConfiguration(r.surface)), { h.post(it) }, state))
    }

    private fun onImage(image: Image, rotation: Int) {
        val now = SystemClock.elapsedRealtime()
        val time = exposure ?: return
        val gain = iso ?: return
        if (now - lastFrame < 90) return
        lastFrame = now
        val (py, pu, pv) = image.planes
        fun read(p: Image.Plane): (Int, Int) -> Int {
            val b = p.buffer; val row = p.rowStride; val step = p.pixelStride
            return { x, y -> b.get(y * row + x * step).toInt() and 255 }
        }
        val f = FrameMath.upright(image.width, image.height, rotation, read(py), read(pu), read(pv), spotX, spotY)
        val jpeg = ByteArrayOutputStream(32_000)
        YuvImage(f.nv21, ImageFormat.NV21, f.width, f.height, null).compressToJpeg(Rect(0, 0, f.width, f.height), 62, jpeg)
        send(JSONObject().put("type", "frame").put("t", time / 1e9).put("iso", gain).put("n", aperture)
            .put("y", f.mean).put("ys", f.spot).put("img", Base64.encodeToString(jpeg.toByteArray(), Base64.NO_WRAP)))
    }

    private fun fail(reason: String) { send(JSONObject().put("type", "camerror").put("reason", reason)); stop() }

    @Synchronized fun stop() {
        run++
        try { device?.close() } catch (_: Exception) {}
        device = null
        reader?.setOnImageAvailableListener(null, null)
        val r = reader; reader = null
        val t = thread; thread = null
        val h = handler; handler = null
        // Close the reader on its own thread, after any frame that is still being read.
        if (h == null || !h.post { r?.close(); t?.quitSafely() }) { r?.close(); t?.quitSafely() }
    }

    private fun pickSize(sizes: Array<Size>?): Size? = sizes?.minByOrNull {
        abs(it.width * it.height - 640 * 480) + if (it.width * 3 == it.height * 4) 0 else 400_000
    }
}
