plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.thedomstudioweb.x5cuyo"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.thedomstudioweb.x5cuyo"
        minSdk = 24          // Android 7.0 en adelante
        targetSdk = 34
        // Cada APK nueva que se reparta: subir versionCode en 1 (y versionName si querés)
        versionCode = 3
        versionName = "2.2"
    }

    // Firma automática en GitHub (workflow «App Android»): la llave llega por variables de entorno
    // desde los secretos del repo. En Android Studio se sigue firmando a mano como siempre.
    val llave = System.getenv("X5_KEYSTORE_FILE")
    if (!llave.isNullOrBlank()) {
        signingConfigs {
            create("x5") {
                storeFile = file(llave)
                storePassword = System.getenv("X5_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("X5_KEY_ALIAS")
                keyPassword = System.getenv("X5_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            if (!llave.isNullOrBlank()) signingConfig = signingConfigs.getByName("x5")
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.core:core-splashscreen:1.0.1")
}
