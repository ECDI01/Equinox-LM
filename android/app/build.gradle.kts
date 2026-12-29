plugins { id("com.android.application") }

val appVersion = rootProject.file("../VERSION").readText().trim()
val versionParts = appVersion.split(".").map { it.toInt() }

android {
    namespace = "au.equinoxlm.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "au.equinoxlm.app"
        minSdk = 29
        targetSdk = 36
        versionName = appVersion
        versionCode = versionParts[0] * 10000 + versionParts[1] * 100 + versionParts[2]
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    // direct: the file on GitHub, with everything unlocked. play: the Play Store copy, with the free version and paid unlock.
    flavorDimensions += "shop"
    productFlavors {
        create("direct") { dimension = "shop"; isDefault = true }
        create("play") { dimension = "shop" }
    }
    // Test-install key only. It lets a new test version install over an old one.
    // A Play Store release must be signed with a private key that is never committed.
    signingConfigs {
        create("sideload") {
            storeFile = rootProject.file("sideload.keystore")
            storePassword = "android"
            keyAlias = "sideload"
            keyPassword = "android"
        }
    }
    buildTypes {
        debug { signingConfig = signingConfigs["sideload"] }
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs["sideload"]
        }
    }
}

// The screens and lessons live in /web and are shared with the iPhone app.
abstract class CopyWeb : DefaultTask() {
    @get:InputDirectory @get:PathSensitive(PathSensitivity.RELATIVE) abstract val from: DirectoryProperty
    @get:OutputDirectory abstract val out: DirectoryProperty
    @get:Inject abstract val files: FileSystemOperations
    @TaskAction fun copy() { files.sync { from(this@CopyWeb.from); into(out.dir("web")) } }
}
val copyWeb = tasks.register<CopyWeb>("copyWeb") { from.set(rootProject.file("../web")) }
androidComponents.onVariants { it.sources.assets?.addGeneratedSourceDirectory(copyWeb, CopyWeb::out) }

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.core:core:1.16.0")
    "playImplementation"("com.android.billingclient:billing:9.2.1")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test:rules:1.6.1")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
