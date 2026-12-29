package au.equinoxlm.app

import android.Manifest
import android.os.SystemClock
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.rule.ActivityTestRule
import androidx.test.rule.GrantPermissionRule
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@Suppress("DEPRECATION")
@RunWith(AndroidJUnit4::class)
class MeterTest {
    @get:Rule val permission: GrantPermissionRule = GrantPermissionRule.grant(Manifest.permission.CAMERA)
    @get:Rule val app = ActivityTestRule(MainActivity::class.java)

    private fun js(code: String): String {
        var out = ""; val done = CountDownLatch(1)
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            app.activity.web.evaluateJavascript(code) { out = it; done.countDown() }
        }
        assertTrue("no answer from the page", done.await(20, TimeUnit.SECONDS))
        return out
    }

    private fun waitFor(code: String, seconds: Int = 60) {
        val end = SystemClock.elapsedRealtime() + seconds * 1000
        while (SystemClock.elapsedRealtime() < end) { if (js("!!($code)") == "true") return; SystemClock.sleep(500) }
        throw AssertionError("timed out waiting for: $code; reading: " + js("document.querySelector('.vf')?.innerText"))
    }

    /** The live camera must reach the screen as a picture and a number. */
    @Test fun liveCameraGivesAReading() {
        waitFor("window.EquinoxNative&&EquinoxNative.on")
        waitFor("document.getElementById('camimg')&&document.getElementById('camimg').naturalWidth>100")
        waitFor("/EV -?\\d/.test(document.querySelector('.ev').innerText)")
        println("READING " + js("document.querySelector('.ev').innerText+' '+document.querySelector('.trio').innerText"))
        js("document.getElementById('hold').click()")
        waitFor("/held/.test(document.querySelector('.ev').innerText)")
    }

    @Test fun lessonsOpenAndBackWorks() {
        // the tab bar is in the page before the scripts run, so wait for a screen they have drawn
        waitFor("window.EquinoxNative&&document.querySelector('#main .fit')")
        js("document.querySelector('[data-tab=learn]').click()")
        assertEquals("50", js("document.querySelectorAll('[data-lesson]').length"))
        for (t in listOf("light", "dark")) {
            if (js("document.getElementById('theme').dataset.themeTo") == "\"$t\"") js("document.getElementById('theme').click()")
            val back = if (t == "light") "rgb(255, 255, 255)" else "rgb(22, 22, 22)"
            waitFor("getComputedStyle(document.querySelector('.app')).backgroundColor==='$back'")
        }
        js("document.querySelector('[data-lesson=fireworks]').click()")
        waitFor("document.querySelector('.demo svg')")
        assertEquals("true", js("EquinoxNative.back()"))
        // a studio lesson leads to its practice shot
        js("document.querySelector('[data-lesson=position]').click()")
        waitFor("document.querySelector('.demo svg')")
        js("document.getElementById('tryit').click()"); js("document.getElementById('light-side').click()")
        waitFor("document.getElementById('light-side').getAttribute('aria-pressed')==='true'&&document.querySelector('.vf svg')")
        js("document.querySelector('[data-tab=learn]').click()")
        if (js("document.querySelectorAll('[data-lesson]').length") != "50") js("EquinoxNative.back()")
        waitFor("document.querySelectorAll('[data-lesson]').length===50")
    }

    /** An order ticked as arrived must join the lens list. */
    @Test fun arrivedOrderMovesToGear() {
        waitFor("window.EquinoxNative&&document.querySelector('#main .fit')")
        js("document.querySelector('[data-tab=gear]').click()")
        js("document.getElementById('orders').click()"); js("document.getElementById('neworder').click()")
        js("var n=document.getElementById('o-name');n.value='Canon EF 35mm f/2 IS';n.dispatchEvent(new Event('input',{bubbles:true}))")
        js("document.getElementById('saveorder').click()")
        assertEquals("true", js("document.querySelectorAll('[data-arrive]').length===1"))
        js("document.querySelector('[data-ship]').click()")
        waitFor("/Shipped, on the way/.test(document.getElementById('main').innerText)")
        js("document.querySelector('[data-arrive]').click()")
        assertEquals("true", js("EquinoxNative.back()"))
        waitFor("/Canon EF 35mm/.test(document.querySelector('[data-part=lenses]').innerText)")
    }

    /** A timed test runs its clock, and ending it saves no time. */
    @Test fun timedTestRunsAndEnds() {
        waitFor("window.EquinoxNative&&document.querySelector('#main .fit')")
        js("document.querySelector('[data-tab=practice]').click()")
        // the lessons test may have left a practice shot open, and the app returns to it
        if (js("!!document.getElementById('starttest')") != "true") js("EquinoxNative.back()")
        js("document.getElementById('starttest').click()")
        waitFor("parseFloat(document.querySelector('#shoot .clock').textContent)>0.5")
        assertEquals("true", js("EquinoxNative.back()"))
        waitFor("document.getElementById('starttest')&&!document.getElementById('bests')")
    }

    /** Sun times use the phone's own calendar and time zone data, and the countdown keeps the screen on. */
    @Test fun toolsWork() {
        waitFor("window.EquinoxNative&&document.querySelector('#main .fit')")
        js("document.querySelector('[data-tab=tools]').click()")
        js("document.getElementById('tool-plan').click()")
        js("var p=document.getElementById('p-place');p.value=[...p.options].find(o=>o.text==='Brisbane').value;p.dispatchEvent(new Event('change',{bubbles:true}))")
        js("var d=document.getElementById('p-date');d.value='2027-06-21';d.dispatchEvent(new Event('change',{bubbles:true}))")
        waitFor("/Up 6:37.am[^]*Down 5:01.pm/.test(document.querySelector('[data-part=light]').innerText)")
        js("document.getElementById('saveplace').click()")
        waitFor("document.querySelector('[data-useplace]')")
        assertEquals("true", js("EquinoxNative.back()"))
        js("document.getElementById('tool-nd').click()")
        js("document.getElementById('ndstart').click()")
        waitFor("/Shutter open/.test(document.getElementById('main').innerText)")
        val on = android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
        assertTrue("screen stays on", app.activity.window.attributes.flags and on != 0)
        js("document.getElementById('ndstop').click()")
        waitFor("document.getElementById('ndstart')")
        SystemClock.sleep(500)
        assertEquals(0, app.activity.window.attributes.flags and on)
    }

    /** A film roll keeps its shots, and Back returns to the list of rolls. */
    @Test fun filmLogWorks() {
        waitFor("window.EquinoxNative&&document.querySelector('#main .fit')")
        js("document.querySelector('[data-tab=tools]').click()")
        js("document.getElementById('tool-film').click()")
        js("document.getElementById('r-name').value='HP5 Plus';document.getElementById('newroll').click()")
        js("document.getElementById('addshot').click()")
        waitFor("/1 of 36 shots/.test(document.getElementById('main').innerText)")
        assertEquals("true", js("EquinoxNative.back()"))
        waitFor("document.querySelector('[data-roll]')")
        js("document.querySelector('[data-act=alltools]').click()")
        js("document.getElementById('tool-sd').click()")
        waitFor("/[\\d,]{3,}/.test(document.querySelector('[data-part=sd] .time').innerText)")
        js("document.querySelector('[data-act=alltools]').click()")
        js("document.getElementById('tool-fov').click()")
        waitFor("document.querySelector('svg.fov').getBoundingClientRect().height>100")
    }

    /** The GitHub copy has everything open, and its switch shows the free version and the offer. */
    @Test fun freeVersionPreview() {
        waitFor("window.EquinoxNative&&document.querySelector('#main .fit')")
        js("document.querySelector('[data-tab=gear]').click()")
        if (js("!!document.getElementById('tryfree')") != "true") js("EquinoxNative.back()")
        waitFor("document.getElementById('tryfree')&&!document.getElementById('tryfree').checked")
        js("document.getElementById('tryfree').click()")
        js("document.querySelector('[data-tab=tools]').click()")
        js("document.getElementById('tool-plan').click()")
        waitFor("document.getElementById('buy')&&!document.getElementById('sheet').hidden")
        js("document.getElementById('buy').click()")
        waitFor("document.getElementById('sheet').hidden&&!document.querySelector('.lock')")
    }
}
