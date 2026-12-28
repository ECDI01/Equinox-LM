package au.equinoxlm.app

import kotlin.math.pow

/** One upright 4:3 picture cut from a camera frame, with its average brightness. */
class Frame(val nv21: ByteArray, val width: Int, val height: Int, val mean: Double, val spot: Double)

object FrameMath {
    /** Linear light for each 8-bit brightness value (sRGB curve). */
    private val linear = DoubleArray(256) {
        val v = it / 255.0
        if (v <= 0.04045) v / 12.92 else ((v + 0.055) / 1.055).pow(2.4)
    }

    /**
     * Turns the camera's Y, U and V planes upright, cuts the middle 4:3 part and measures it.
     * rotation is the clockwise turn needed; spotX and spotY are 0..1 in the result, or below 0 for none.
     */
    fun upright(
        w: Int, h: Int, rotation: Int,
        y: (Int, Int) -> Int, u: (Int, Int) -> Int, v: (Int, Int) -> Int,
        spotX: Float, spotY: Float,
    ): Frame {
        val turned = rotation == 90 || rotation == 270
        val uw = if (turned) h else w
        val uh = if (turned) w else h
        var outW = uw
        var outH = uw * 3 / 4
        if (outH > uh) { outH = uh; outW = uh * 4 / 3 }
        outW = outW and 1.inv(); outH = outH and 1.inv()
        val ox = (uw - outW) / 2 and 1.inv()
        val oy = (uh - outH) / 2 and 1.inv()
        fun sx(x: Int, yy: Int) = when (rotation) { 90 -> yy; 180 -> w - 1 - x; 270 -> w - 1 - yy; else -> x }
        fun sy(x: Int, yy: Int) = when (rotation) { 90 -> h - 1 - x; 180 -> h - 1 - yy; 270 -> x; else -> yy }

        val out = ByteArray(outW * outH * 3 / 2)
        val cx = spotX * outW
        val cy = spotY * outH
        val r2 = (outW * 0.05f) * (outW * 0.05f)
        var sum = 0.0; var spotSum = 0.0; var spotN = 0
        var i = 0
        for (yy in 0 until outH) for (xx in 0 until outW) {
            val p = y(sx(xx + ox, yy + oy), sy(xx + ox, yy + oy))
            out[i++] = p.toByte()
            val l = linear[p]
            sum += l
            val dx = xx - cx; val dy = yy - cy
            if (dx * dx + dy * dy <= r2) { spotSum += l; spotN++ }
        }
        for (yy in 0 until outH step 2) for (xx in 0 until outW step 2) {
            val a = sx(xx + ox, yy + oy) / 2; val b = sy(xx + ox, yy + oy) / 2
            out[i++] = v(a, b).toByte()
            out[i++] = u(a, b).toByte()
        }
        val mean = sum / (outW * outH)
        return Frame(out, outW, outH, mean, if (spotN > 0) spotSum / spotN else mean)
    }
}
