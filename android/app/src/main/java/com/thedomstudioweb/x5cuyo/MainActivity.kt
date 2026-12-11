package com.thedomstudioweb.x5cuyo

import android.Manifest
import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Message
import android.provider.MediaStore
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import android.util.Base64
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.GeolocationPermissions
import android.webkit.MimeTypeMap
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

/**
 * X5 Cuyo · Hub Comercial — app Android.
 *
 * Abre el Hub publicado en GitHub Pages dentro de un WebView, así cada
 * cambio que se sube a GitHub llega a la app sin reinstalar nada.
 * Lo que agrega la app sobre la versión web:
 *  - Puente window.X5Android: guardar en Descargas y "Compartir" nativo
 *    (PDF de legajos, DNI, Word del X5 Check, imagen de la Auditoría).
 *  - Cámara y galería para el escáner, el DNI y las fotos del X5 Check.
 *  - WhatsApp, llamadas, Telegram y enlaces externos se abren en su app.
 *  - Botón Atrás del teléfono, pantalla de inicio y aviso sin conexión.
 *  - Actualización de la app: busca en GitHub Releases una versión nueva
 *    (etiqueta «apk-<versionCode>» con el archivo .apk adjunto), la descarga
 *    y abre el instalador. Así los cambios de la parte Android llegan solos.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        const val HUB_URL = "https://thedomstudioweb.github.io/Agenda-Vendedores-X5/"
        private const val HUB_HOST = "thedomstudioweb.github.io"
        private const val HUB_PATH = "/agenda-vendedores-x5"
        // Última versión publicada de la APK (GitHub Releases del repo, público)
        private const val RELEASES_API = "https://api.github.com/repos/TheDomStudioWeb/Agenda-Vendedores-X5/releases/latest"
        private const val CADA_HORAS = 6L   // cada cuánto se fija si hay una versión nueva
    }

    private var apkPendiente: File? = null   // descargada, esperando el permiso para instalar
    private var buscandoActualizacion = false

    private lateinit var webView: WebView
    private lateinit var progress: ProgressBar
    private lateinit var offline: View

    private var huboError = false
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var cameraUri: Uri? = null
    private var pendingSave: (() -> Unit)? = null

    // Resultado del selector de archivos / cámara
    private val pickFiles =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val cb = fileCallback ?: return@registerForActivityResult
            fileCallback = null
            var uris: Array<Uri>? = null
            if (result.resultCode == RESULT_OK) {
                val data = result.data
                val clip = data?.clipData
                val single = data?.data
                val foto = cameraUri
                uris = when {
                    clip != null && clip.itemCount > 0 -> Array(clip.itemCount) { clip.getItemAt(it).uri }
                    single != null -> arrayOf(single)
                    foto != null -> arrayOf(foto)
                    else -> null
                }
            }
            cameraUri = null
            cb.onReceiveValue(uris)
        }

    // Ubicación para el ingreso y egreso georreferenciado (solo se pide cuando el Hub la necesita)
    private var geoCallback: GeolocationPermissions.Callback? = null
    private var geoOrigin: String? = null
    private val askLocation =
        registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
            val ok = res[Manifest.permission.ACCESS_FINE_LOCATION] == true || res[Manifest.permission.ACCESS_COARSE_LOCATION] == true
            geoCallback?.invoke(geoOrigin, ok, false)
            geoCallback = null; geoOrigin = null
            if (!ok) toast("Sin permiso de ubicación no se puede marcar el ingreso ni la salida.")
        }

    // Micrófono para Hubbie (solo se pide la primera vez que se toca su botón)
    private val askMic =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
            if (ok) abrirEscucha() else { emitirVoz("fin", ""); toast("Sin permiso de micrófono Hubbie no puede escucharte. Podés escribirle.") }
        }

    // Permiso de almacenamiento (solo Android 9 o anterior)
    private val askStorage =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
            val action = pendingSave
            pendingSave = null
            if (ok) action?.invoke() else toast("Sin permiso para guardar. Probá con Compartir.")
        }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webview)
        progress = findViewById(R.id.progress)
        offline = findViewById(R.id.offline)
        findViewById<Button>(R.id.retry).setOnClickListener {
            offline.visibility = View.GONE
            webView.loadUrl(webView.url ?: HUB_URL)
        }

        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true)

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            setGeolocationEnabled(true)
            loadWithOverviewMode = true
            useWideViewPort = true
            mediaPlaybackRequiresUserGesture = false
            javaScriptCanOpenWindowsAutomatically = true
            setSupportMultipleWindows(true)
            userAgentString = "$userAgentString X5CuyoApp/${BuildConfig.VERSION_NAME}"
        }
        webView.addJavascriptInterface(X5Bridge(), "X5Android")
        webView.addJavascriptInterface(VozBridge(), "X5Voz")
        webView.webViewClient = HubClient()
        webView.webChromeClient = HubChromeClient()
        webView.setDownloadListener { url, _, contentDisposition, mimeType, _ ->
            descargarHttp(url, contentDisposition, mimeType)
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl(urlInicial(intent))
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val data = intent.data
        if (data != null && esDelHub(data)) webView.loadUrl(data.toString())
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        // Volvió de dar el permiso «instalar apps»: se sigue con la instalación
        apkPendiente?.let { f -> if (puedeInstalar()) { apkPendiente = null; abrirInstalador(f) } }
        buscarActualizacion(false)
        // Volvió a la app (por ejemplo, después de una llamada): Hubbie pregunta «¿Cómo te fue?»
        webView.evaluateJavascript("window.__x5vuelve && window.__x5vuelve()", null)
    }

    // ── Actualización de la app (GitHub Releases) ───────────────────

    private fun versionActual(): Long = BuildConfig.VERSION_CODE.toLong()

    /** Se fija en GitHub si hay una APK más nueva. Sin forzar, como máximo cada CADA_HORAS. */
    private fun buscarActualizacion(forzar: Boolean) {
        if (buscandoActualizacion) return
        val prefs = getSharedPreferences("actualizacion", MODE_PRIVATE)
        val ahora = System.currentTimeMillis()
        if (!forzar && ahora - prefs.getLong("ultima", 0L) < CADA_HORAS * 3_600_000L) return
        buscandoActualizacion = true
        Thread {
            try {
                val con = (URL(RELEASES_API).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 10_000; readTimeout = 10_000
                    setRequestProperty("Accept", "application/vnd.github+json")
                    setRequestProperty("User-Agent", "X5CuyoApp/${BuildConfig.VERSION_NAME}")
                }
                val codigo = con.responseCode
                if (codigo == 404) { prefs.edit().putLong("ultima", ahora).apply(); if (forzar) runOnUiThread { toast("La app está al día.") }; return@Thread }
                if (codigo != 200) return@Thread
                val json = JSONObject(con.inputStream.bufferedReader().use { it.readText() })
                prefs.edit().putLong("ultima", ahora).apply()
                val tag = json.optString("tag_name")
                val nueva = Regex("^apk-(\\d+)$").find(tag)?.groupValues?.get(1)?.toLongOrNull() ?: return@Thread
                if (nueva <= versionActual()) { if (forzar) runOnUiThread { toast("La app está al día.") }; return@Thread }
                val assets = json.optJSONArray("assets") ?: return@Thread
                var url: String? = null
                for (i in 0 until assets.length()) {
                    val a = assets.getJSONObject(i)
                    if (a.optString("name").endsWith(".apk", ignoreCase = true)) { url = a.optString("browser_download_url"); break }
                }
                if (url.isNullOrBlank()) return@Thread
                val titulo = json.optString("name").ifBlank { "Versión nueva" }
                val notas = json.optString("body").trim().take(400)
                runOnUiThread { ofrecerActualizacion(titulo, notas, url, nueva) }
            } catch (_: Exception) {
                // sin conexión o GitHub no respondió: se vuelve a intentar más tarde
            } finally {
                buscandoActualizacion = false
            }
        }.start()
    }

    private fun ofrecerActualizacion(titulo: String, notas: String, url: String, version: Long) {
        if (isFinishing) return
        AlertDialog.Builder(this)
            .setTitle("Hay una versión nueva de X5 Cuyo")
            .setMessage(titulo + (if (notas.isNotEmpty()) "\n\n$notas" else "") + "\n\nSe descarga y se instala encima de la actual: no se pierde la sesión ni los datos.")
            .setPositiveButton("Actualizar") { _, _ -> descargarApk(url, version) }
            .setNegativeButton("Más tarde", null)
            .show()
    }

    private fun descargarApk(url: String, version: Long) {
        val barra = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply { max = 100; isIndeterminate = true }
        val pad = (20 * resources.displayMetrics.density).toInt()
        val caja = android.widget.FrameLayout(this).apply { setPadding(pad, pad / 2, pad, 0); addView(barra) }
        val dialogo = AlertDialog.Builder(this).setTitle("Descargando la actualización…").setView(caja).setCancelable(false).show()
        Thread {
            try {
                val dir = File(cacheDir, "actualizacion").apply { mkdirs(); listFiles()?.forEach { it.delete() } }
                val destino = File(dir, "X5-Cuyo-$version.apk")
                val con = (URL(url).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 15_000; readTimeout = 30_000; instanceFollowRedirects = true
                    setRequestProperty("User-Agent", "X5CuyoApp/${BuildConfig.VERSION_NAME}")
                }
                if (con.responseCode != 200) throw IllegalStateException("http ${con.responseCode}")
                val total = con.contentLengthLong
                con.inputStream.use { entrada ->
                    FileOutputStream(destino).use { salida ->
                        val buf = ByteArray(64 * 1024); var leidos = 0L; var n = 0
                        while (entrada.read(buf).also { n = it } > 0) {
                            salida.write(buf, 0, n); leidos += n
                            if (total > 0) { val p = (leidos * 100 / total).toInt(); runOnUiThread { barra.isIndeterminate = false; barra.progress = p } }
                        }
                    }
                }
                runOnUiThread { dialogo.dismiss(); instalarApk(destino) }
            } catch (_: Exception) {
                runOnUiThread { dialogo.dismiss(); toast("No se pudo descargar la actualización. Probá de nuevo con buena señal.") }
            }
        }.start()
    }

    private fun puedeInstalar(): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) return packageManager.canRequestPackageInstalls()
        return true
    }

    private fun instalarApk(apk: File) {
        if (puedeInstalar()) { abrirInstalador(apk); return }
        // Android 8+: la primera vez hay que permitir que X5 Cuyo instale apps
        apkPendiente = apk
        AlertDialog.Builder(this)
            .setTitle("Falta un permiso")
            .setMessage("Para actualizar, Android pide permitir que X5 Cuyo instale apps. En la pantalla que se abre, activá «Permitir de esta fuente» y volvé con Atrás.")
            .setPositiveButton("Ir a permitir") { _, _ ->
                try { startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName"))) }
                catch (_: ActivityNotFoundException) { toast("Abrí Ajustes › Aplicaciones › X5 Cuyo › Instalar apps desconocidas.") }
            }
            .setNegativeButton("Cancelar") { _, _ -> apkPendiente = null }
            .show()
    }

    private fun abrirInstalador(apk: File) {
        try {
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", apk)
            startActivity(Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            })
        } catch (_: Exception) { toast("No se pudo abrir el instalador.") }
    }

    override fun onPause() {
        cerrarEscucha(null)
        tts?.stop()
        webView.onPause()
        super.onPause()
    }

    // ── Navegación ──────────────────────────────────────────────────

    private fun urlInicial(intent: Intent?): String {
        val data = intent?.data
        return if (data != null && esDelHub(data)) data.toString() else HUB_URL
    }

    /** true = se abre dentro de la app; false = se abre en otra app. */
    private fun esDelHub(uri: Uri): Boolean {
        val scheme = uri.scheme?.lowercase() ?: return false
        if (scheme == "about" || scheme == "blob" || scheme == "data") return true
        if (scheme != "https" && scheme != "http") return false
        val host = uri.host?.lowercase() ?: return false
        val path = (uri.path ?: "").lowercase()
        return host == HUB_HOST && path.startsWith(HUB_PATH)
    }

    private fun abrirAfuera(uri: Uri) {
        try {
            val scheme = uri.scheme?.lowercase() ?: ""
            val intent = when (scheme) {
                "intent" -> Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME).apply {
                    addCategory(Intent.CATEGORY_BROWSABLE)
                    component = null
                    selector = null
                }
                "tel" -> Intent(Intent.ACTION_DIAL, uri)
                "mailto" -> Intent(Intent.ACTION_SENDTO, uri)
                "http", "https" -> Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)
                else -> Intent(Intent.ACTION_VIEW, uri)
            }
            startActivity(intent)
        } catch (e: ActivityNotFoundException) {
            toast("No hay una app para abrir este enlace")
        } catch (e: Exception) {
            toast("No se pudo abrir el enlace")
        }
    }

    private inner class HubClient : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val uri = request.url
            if (esDelHub(uri)) return false
            abrirAfuera(uri)
            return true
        }

        override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
            huboError = false
        }

        override fun onPageFinished(view: WebView, url: String?) {
            progress.visibility = View.GONE
            offline.visibility = if (huboError) View.VISIBLE else View.GONE
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) {
                huboError = true
                offline.visibility = View.VISIBLE
            }
        }
    }

    private inner class HubChromeClient : WebChromeClient() {
        /** Ubicación para el Hub (ingreso y egreso): se pide el permiso del teléfono solo para el Hub. */
        override fun onGeolocationPermissionsShowPrompt(origin: String?, callback: GeolocationPermissions.Callback?) {
            if (origin == null || !origin.contains(HUB_HOST)) { callback?.invoke(origin, false, false); return }
            val fino = ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            val grueso = ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
            if (fino || grueso) { callback?.invoke(origin, true, false); return }
            geoCallback = callback; geoOrigin = origin
            askLocation.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
        }

        override fun onProgressChanged(view: WebView, newProgress: Int) {
            progress.progress = newProgress
            progress.visibility = if (newProgress < 100) View.VISIBLE else View.GONE
        }

        /** window.open / target="_blank": se decide si va dentro de la app o a otra app. */
        override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, resultMsg: Message): Boolean {
            val temporal = WebView(this@MainActivity)
            temporal.webViewClient = object : WebViewClient() {
                private var hecho = false

                private fun manejar(v: WebView, url: String?) {
                    if (hecho || url.isNullOrEmpty() || url == "about:blank") return
                    hecho = true
                    val uri = Uri.parse(url)
                    if (esDelHub(uri)) webView.loadUrl(uri.toString()) else abrirAfuera(uri)
                    v.post { v.destroy() }
                }

                override fun shouldOverrideUrlLoading(v: WebView, request: WebResourceRequest): Boolean {
                    manejar(v, request.url.toString())
                    return true
                }

                override fun onPageStarted(v: WebView, url: String?, favicon: Bitmap?) {
                    manejar(v, url)
                }
            }
            val transport = resultMsg.obj as WebView.WebViewTransport
            transport.webView = temporal
            resultMsg.sendToTarget()
            return true
        }

        /** <input type="file">: cámara (escáner, DNI, X5 Check) o archivos. */
        override fun onShowFileChooser(
            view: WebView,
            callback: ValueCallback<Array<Uri>>,
            params: WebChromeClient.FileChooserParams
        ): Boolean {
            fileCallback?.onReceiveValue(null)
            fileCallback = callback
            cameraUri = null

            val tipos = params.acceptTypes
                .flatMap { it.split(",") }
                .map { it.trim().lowercase() }
                .filter { it.isNotEmpty() }
            val aceptaImagenes = tipos.isEmpty() || tipos.any { it.startsWith("image") }

            return try {
                val camara = if (aceptaImagenes) intentCamara() else null
                if (params.isCaptureEnabled && camara != null) {
                    pickFiles.launch(camara)
                } else {
                    val mimes = tipos.map { t ->
                        if (t.startsWith(".")) {
                            MimeTypeMap.getSingleton().getMimeTypeFromExtension(t.removePrefix(".")) ?: "*/*"
                        } else t
                    }.distinct()
                    val elegir = Intent(Intent.ACTION_GET_CONTENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = if (mimes.size == 1) mimes[0] else "*/*"
                        if (mimes.size > 1) putExtra(Intent.EXTRA_MIME_TYPES, mimes.toTypedArray())
                        if (params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE) {
                            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                        }
                    }
                    val chooser = Intent.createChooser(elegir, "Elegir archivo")
                    if (camara != null) chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(camara))
                    pickFiles.launch(chooser)
                }
                true
            } catch (e: Exception) {
                fileCallback = null
                cameraUri = null
                toast("No se pudo abrir la cámara ni los archivos")
                false
            }
        }
    }

    private fun intentCamara(): Intent? {
        return try {
            val dir = File(cacheDir, "camara").apply { mkdirs() }
            val file = File.createTempFile("foto_", ".jpg", dir)
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            cameraUri = uri
            Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                clipData = ClipData.newRawUri("foto", uri)
                addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
        } catch (e: Exception) {
            null
        }
    }

    // ── Puente con la web: window.X5Android ─────────────────────────

    inner class X5Bridge {
        /** Versión de la app instalada (la muestra el Hub) */
        @JavascriptInterface
        fun appVersion(): String = BuildConfig.VERSION_NAME + " (" + BuildConfig.VERSION_CODE + ")"

        /** «Buscar actualización» desde el Hub */
        @JavascriptInterface
        fun buscarActualizacion() { runOnUiThread { buscarActualizacion(true) } }

        @JavascriptInterface
        fun saveFile(base64: String, nombre: String, mime: String) {
            val bytes = decodificar(base64) ?: return
            runOnUiThread { guardarEnDescargas(bytes, limpiarNombre(nombre), mimeSeguro(mime)) }
        }

        @JavascriptInterface
        fun shareFile(base64: String, nombre: String, mime: String) {
            val bytes = decodificar(base64) ?: return
            runOnUiThread { compartir(bytes, limpiarNombre(nombre), mimeSeguro(mime)) }
        }
    }

    private fun decodificar(base64: String): ByteArray? = try {
        Base64.decode(base64, Base64.DEFAULT)
    } catch (e: Exception) {
        runOnUiThread { toast("No se pudo leer el archivo") }
        null
    }

    private fun limpiarNombre(nombre: String): String =
        nombre.replace(Regex("[\\\\/:*?\"<>|]"), "_").take(120).ifBlank { "archivo" }

    private fun mimeSeguro(mime: String): String = mime.ifBlank { "application/octet-stream" }

    private fun guardarEnDescargas(bytes: ByteArray, nombre: String, mime: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, nombre)
                    put(MediaStore.Downloads.MIME_TYPE, mime)
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/X5 Cuyo")
                }
                val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    ?: throw IllegalStateException("sin uri")
                val out = contentResolver.openOutputStream(uri) ?: throw IllegalStateException("sin salida")
                out.use { it.write(bytes) }
                avisarGuardado(nombre, uri, mime)
            } catch (e: Exception) {
                toast("No se pudo guardar el archivo")
            }
        } else {
            val permiso = Manifest.permission.WRITE_EXTERNAL_STORAGE
            if (ContextCompat.checkSelfPermission(this, permiso) != PackageManager.PERMISSION_GRANTED) {
                pendingSave = { guardarEnDescargas(bytes, nombre, mime) }
                askStorage.launch(permiso)
                return
            }
            try {
                @Suppress("DEPRECATION")
                val base = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                val dir = File(base, "X5 Cuyo").apply { mkdirs() }
                val file = File(dir, nombre)
                FileOutputStream(file).use { it.write(bytes) }
                val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
                avisarGuardado(nombre, uri, mime)
            } catch (e: Exception) {
                toast("No se pudo guardar el archivo")
            }
        }
    }

    private fun avisarGuardado(nombre: String, uri: Uri, mime: String) {
        AlertDialog.Builder(this)
            .setTitle("Archivo guardado")
            .setMessage("$nombre\n\nQuedó en Descargas › X5 Cuyo.")
            .setPositiveButton("Abrir") { _, _ -> abrirArchivo(uri, mime) }
            .setNegativeButton("Listo", null)
            .show()
    }

    private fun abrirArchivo(uri: Uri, mime: String) {
        try {
            val ver = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, mime)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(ver)
        } catch (e: ActivityNotFoundException) {
            toast("No hay una app para abrir este tipo de archivo")
        }
    }

    private fun compartir(bytes: ByteArray, nombre: String, mime: String) {
        try {
            val dir = File(cacheDir, "compartir").apply { mkdirs() }
            val file = File(dir, nombre)
            FileOutputStream(file).use { it.write(bytes) }
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            val enviar = Intent(Intent.ACTION_SEND).apply {
                type = mime
                putExtra(Intent.EXTRA_STREAM, uri)
                clipData = ClipData.newRawUri(nombre, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(Intent.createChooser(enviar, "Compartir"))
        } catch (e: Exception) {
            toast("No se pudo compartir el archivo")
        }
    }

    /** Descargas comunes por enlace http (no las usa el Hub hoy, quedan cubiertas). */
    private fun descargarHttp(url: String, contentDisposition: String?, mimeType: String?) {
        if (!url.startsWith("http")) return
        try {
            val nombre = URLUtil.guessFileName(url, contentDisposition, mimeType)
            val request = DownloadManager.Request(Uri.parse(url)).apply {
                setMimeType(mimeType)
                setTitle(nombre)
                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, nombre)
            }
            (getSystemService(DOWNLOAD_SERVICE) as DownloadManager).enqueue(request)
            toast("Descargando $nombre")
        } catch (e: Exception) {
            abrirAfuera(Uri.parse(url))
        }
    }

    private fun toast(msg: String) = Toast.makeText(this, msg, Toast.LENGTH_LONG).show()

    // ── Hubbie: voz del teléfono para el asistente flotante del Hub ──
    // El Hub (web) llama a window.X5Voz; las respuestas vuelven por window.__x5voz(tipo, texto).
    private var reconocedor: SpeechRecognizer? = null
    private var parcialVoz = ""
    private var tts: TextToSpeech? = null
    private var ttsListo = false
    /* Dictado con pausas: el reconocedor de Android corta en cada silencio corto. Cada tramo que
       termina se suma al anterior y se vuelve a escuchar; recién se entrega cuando hay una pausa
       larga de verdad (más larga si la frase quedó colgada: «…a las», «…y», «…para»). */
    private var acumuladoVoz = ""
    private var parandoVoz = false
    private var inicioVoz = 0L
    private var intentVoz: Intent? = null
    private val TOPE_VOZ = 45000L
    private val topeVoz = Runnable { cerrarEscucha(textoVoz()) }
    private val pausaVoz = Runnable { cerrarEscucha(textoVoz()) }
    private val COLGADA = Regex("""(?i)\b(y|o|a|al|de|del|el|la|los|las|un|una|para|con|en|que|por|es|se llama|tel[eé]fono|n[uú]mero|a las|el d[ií]a|interesad[oa] en|quiere|busca|entre|hasta|desde|mil|millones?)$""")

    private fun textoVoz(): String = (acumuladoVoz + " " + parcialVoz).trim().replace(Regex("\\s+"), " ")
    private fun esperaPausa(): Long = if (COLGADA.containsMatchIn(textoVoz())) 4000L else 2300L

    private fun emitirVoz(tipo: String, texto: String) {
        runOnUiThread {
            webView.evaluateJavascript("window.__x5voz&&window.__x5voz(${JSONObject.quote(tipo)},${JSONObject.quote(texto)})", null)
        }
    }

    private fun abrirEscucha() {
        cerrarEscucha(null)
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { emitirVoz("fin", ""); toast("Este teléfono no tiene reconocimiento de voz."); return }
        parcialVoz = ""; acumuladoVoz = ""; parandoVoz = false; inicioVoz = System.currentTimeMillis()
        val r = SpeechRecognizer.createSpeechRecognizer(this)
        reconocedor = r
        r.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {}
            override fun onBeginningOfSpeech() { webView.removeCallbacks(pausaVoz) }
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onError(error: Int) {
                if (reconocedor !== r) return
                // Silencio o nada reconocido en un tramo: si ya dijo algo, se espera un poco más por si sigue
                val silencio = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                if (silencio && !parandoVoz && textoVoz().isNotEmpty() && System.currentTimeMillis() - inicioVoz < TOPE_VOZ) { otroTramo(r); return }
                cerrarEscucha(textoVoz())
            }
            override fun onResults(results: Bundle?) {
                if (reconocedor !== r) return
                val l = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                val seg = if (!l.isNullOrEmpty()) l[0] else parcialVoz
                acumuladoVoz = (acumuladoVoz + " " + seg).trim(); parcialVoz = ""
                emitirVoz("parcial", acumuladoVoz)
                if (parandoVoz || System.currentTimeMillis() - inicioVoz >= TOPE_VOZ) { cerrarEscucha(acumuladoVoz); return }
                otroTramo(r)
            }
            override fun onPartialResults(partialResults: Bundle?) {
                val l = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                if (!l.isNullOrEmpty() && l[0].isNotEmpty()) {
                    webView.removeCallbacks(pausaVoz)
                    parcialVoz = l[0]; emitirVoz("parcial", textoVoz())
                }
            }
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
        intentVoz = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-AR")
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            // Algunos teléfonos respetan estos tiempos; en los que no, se suman los tramos
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
            putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
        }
        try { r.startListening(intentVoz) } catch (e: Exception) { cerrarEscucha("") ; return }
        webView.removeCallbacks(topeVoz)
        webView.postDelayed(topeVoz, TOPE_VOZ + 2000L)
    }

    /** Sigue escuchando después de un tramo; si no vuelve a hablar en la pausa, entrega todo. */
    private fun otroTramo(r: SpeechRecognizer) {
        webView.removeCallbacks(pausaVoz)
        webView.postDelayed(pausaVoz, esperaPausa())
        try { r.cancel(); r.startListening(intentVoz) } catch (e: Exception) { cerrarEscucha(textoVoz()) }
    }

    /** Cierra la escucha; si texto no es null, se lo entrega al Hub. */
    private fun cerrarEscucha(texto: String?) {
        webView.removeCallbacks(topeVoz)
        webView.removeCallbacks(pausaVoz)
        val r = reconocedor
        reconocedor = null
        if (r != null) { try { r.cancel(); r.destroy() } catch (_: Exception) {} }
        if (texto != null && r != null) emitirVoz("fin", texto.trim())
    }

    private fun hablarVoz(texto: String) {
        val t = tts
        if (t != null && ttsListo) { decir(t, texto); return }
        tts = TextToSpeech(this) { st ->
            ttsListo = st == TextToSpeech.SUCCESS
            val tt = tts
            if (ttsListo && tt != null) {
                tt.language = Locale("es", "AR")
                tt.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                    override fun onStart(utteranceId: String?) {}
                    override fun onDone(utteranceId: String?) { emitirVoz("hablado", "") }
                    @Deprecated("Deprecated in Java")
                    override fun onError(utteranceId: String?) { emitirVoz("hablado", "") }
                })
                decir(tt, texto)
            } else emitirVoz("hablado", "")
        }
    }
    private fun decir(t: TextToSpeech, texto: String) {
        t.setSpeechRate(1.05f)
        t.speak(texto, TextToSpeech.QUEUE_FLUSH, null, "hubbie")
    }

    inner class VozBridge {
        @JavascriptInterface
        fun escuchar() {
            runOnUiThread {
                tts?.stop()
                if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) abrirEscucha()
                else askMic.launch(Manifest.permission.RECORD_AUDIO)
            }
        }
        @JavascriptInterface
        fun parar() { runOnUiThread { parandoVoz = true; webView.removeCallbacks(pausaVoz); reconocedor?.stopListening(); webView.removeCallbacks(topeVoz); webView.postDelayed(topeVoz, 1200) } }
        @JavascriptInterface
        fun hablar(texto: String) { runOnUiThread { hablarVoz(texto) } }
        @JavascriptInterface
        fun callar() { runOnUiThread { tts?.stop(); emitirVoz("hablado", "") } }
    }

}
