package com.teacheryar.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.ViewGroup
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var pendingWebPermission: PermissionRequest? = null

    private val offlineUrl = "https://appassets.androidplatform.net/assets/www/index.html"
    private val prefsName = "teacheryar_prefs"
    private val keyServerUrl = "server_url"

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val callback = fileUploadCallback
        fileUploadCallback = null
        if (callback == null) return@registerForActivityResult
        if (result.resultCode == RESULT_OK && result.data != null) {
            val data = result.data!!
            val uris = data.data?.let { arrayOf(it) } ?: WebChromeClient.FileChooserParams.parseResult(
                result.resultCode,
                data
            )
            callback.onReceiveValue(uris)
        } else {
            callback.onReceiveValue(null)
        }
    }

    private val micPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val req = pendingWebPermission
        pendingWebPermission = null
        if (req != null) {
            if (granted) req.grant(req.resources) else req.deny()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = FrameLayout(this)
        webView = WebView(this)
        root.addView(
            webView,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        )

        // Small corner button to configure live PC/Server URL (for AI audio & Bale sync)
        val serverBtn = ImageButton(this).apply {
            setImageResource(android.R.drawable.ic_menu_manage)
            contentDescription = "Server Settings"
            alpha = 0.45f
            setBackgroundColor(0x00000000)
            setOnClickListener { showServerDialog() }
        }
        val btnParams = FrameLayout.LayoutParams(110, 110).apply {
            gravity = Gravity.BOTTOM or Gravity.END
            setMargins(16, 16, 16, 190)
        }
        root.addView(serverBtn, btnParams)
        setContentView(root)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = true
            mediaPlaybackRequiresUserGesture = false
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            cacheMode = WebSettings.LOAD_DEFAULT
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url.toString()
                if (url.startsWith("https://wa.me/") ||
                    url.startsWith("tel:") ||
                    url.startsWith("tg:") ||
                    url.startsWith("https://ble.ir/")
                ) {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    return true
                }
                return false
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                val wantsAudio = request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                if (wantsAudio && ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.RECORD_AUDIO
                    ) != PackageManager.PERMISSION_GRANTED
                ) {
                    pendingWebPermission = request
                    micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                } else {
                    request.grant(request.resources)
                }
            }

            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback
                return try {
                    fileChooserLauncher.launch(fileChooserParams.createIntent())
                    true
                } catch (_: Exception) {
                    fileUploadCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    if (webView.canGoBack()) webView.goBack() else finish()
                }
            }
        )

        loadConfiguredUrl()
    }

    private fun loadConfiguredUrl() {
        val prefs = getSharedPreferences(prefsName, MODE_PRIVATE)
        val saved = prefs.getString(keyServerUrl, "")?.trim().orEmpty()
        webView.loadUrl(if (saved.isNotEmpty()) saved else offlineUrl)
    }

    private fun showServerDialog() {
        val prefs = getSharedPreferences(prefsName, MODE_PRIVATE)
        val input = EditText(this).apply {
            hint = "http://192.168.1.10:8080"
            setText(prefs.getString(keyServerUrl, ""))
        }
        AlertDialog.Builder(this)
            .setTitle("آدرس سرور تیچریار (اختیاری)")
            .setMessage("برای استفاده از هوش مصنوعی ویس و بله، آدرس سرور (مثلاً http://192.168.1.10:8080) را وارد کنید یا برای حالت آفلاین خالی بگذارید:")
            .setView(input)
            .setPositiveButton("ذخیره") { _, _ ->
                prefs.edit().putString(keyServerUrl, input.text.toString().trim()).apply()
                loadConfiguredUrl()
            }
            .setNeutralButton("حالت آفلاین") { _, _ ->
                prefs.edit().remove(keyServerUrl).apply()
                loadConfiguredUrl()
            }
            .setNegativeButton("انصراف", null)
            .show()
    }
}
