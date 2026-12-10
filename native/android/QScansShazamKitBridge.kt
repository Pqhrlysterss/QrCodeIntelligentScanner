package com.qscans.shazam

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.ContextCompat
import com.shazam.shazamkit.AudioSampleRateInHz
import com.shazam.shazamkit.DeveloperTokenProvider
import com.shazam.shazamkit.Error
import com.shazam.shazamkit.Failure
import com.shazam.shazamkit.Match
import com.shazam.shazamkit.NoMatch
import com.shazam.shazamkit.ShazamKit
import com.shazam.shazamkit.Success
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject

/**
 * WebView bridge for QScans Sound Detector.
 *
 * The host app must request RECORD_AUDIO permission before exposing this bridge
 * and inject a DeveloperTokenProvider backed by a short-lived token endpoint.
 * Never embed the Apple Media ID private key or signing secret in the APK.
 */
class QScansShazamKitBridge(
    private val context: Context,
    private val webView: WebView,
    private val developerTokenProvider: DeveloperTokenProvider
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var recognitionJob: Job? = null
    private var audioRecord: AudioRecord? = null
    @Volatile private var running = false

    @JavascriptInterface
    fun startRecognition() {
        if (recognitionJob?.isActive == true) return
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED) {
            emit(JSONObject().put("error", "Microphone permission is required."))
            return
        }
        recognitionJob = scope.launch {
            try {
                recognizeLiveAudio()
            } catch (error: Exception) {
                emit(JSONObject().put("error", error.message ?: "ShazamKit could not start."))
                stopRecognition()
            }
        }
    }

    @JavascriptInterface
    fun stopRecognition() {
        running = false
        recognitionJob?.cancel()
        recognitionJob = null
        try { audioRecord?.stop() } catch (_: Exception) { }
        audioRecord?.release()
        audioRecord = null
    }

    private suspend fun recognizeLiveAudio() {
        val sampleRate = 48_000
        val minBuffer = AudioRecord.getMinBufferSize(
            sampleRate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        )
        require(minBuffer > 0) { "This device does not support the required microphone audio format." }

        val catalog = ShazamKit.createShazamCatalog(developerTokenProvider)
        val streamResult = ShazamKit.createStreamingSession(
            catalog,
            AudioSampleRateInHz.SAMPLE_RATE_48000,
            minBuffer
        )
        val stream = when (streamResult) {
            is Success -> streamResult.data
            is Failure -> error("ShazamKit session error: ${streamResult.reason}")
        }

        val recorder = AudioRecord(
            MediaRecorder.AudioSource.MIC,
            sampleRate,
            AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT,
            minBuffer * 2
        )
        require(recorder.state == AudioRecord.STATE_INITIALIZED) { "Unable to initialise microphone recording." }
        audioRecord = recorder
        recorder.startRecording()
        running = true
        emit(JSONObject().put("status", "listening"))

        val resultJob = launch {
            stream.recognitionResults().collect { result ->
                when (result) {
                    is Match -> {
                        val item = result.matchedMediaItems.firstOrNull()
                        if (item != null) {
                            val payload = JSONObject()
                                .put("title", item.title ?: "Unknown title")
                                .put("artist", item.artist ?: "Unknown artist")
                            item.appleMusicURL?.let { payload.put("appleMusicURL", it.toString()) }
                            emit(payload)
                            stopRecognition()
                        }
                    }
                    is NoMatch -> Unit
                    is Error -> emit(JSONObject().put("error", "ShazamKit matching error: ${result}"))
                }
            }
        }

        val buffer = ByteArray(minBuffer)
        try {
            while (running) {
                val count = recorder.read(buffer, 0, buffer.size)
                if (count > 0) stream.matchStream(buffer, count, System.currentTimeMillis())
            }
        } finally {
            resultJob.cancel()
            try { recorder.stop() } catch (_: Exception) { }
            recorder.release()
            if (audioRecord === recorder) audioRecord = null
            running = false
        }
    }

    private fun emit(payload: JSONObject) {
        val json = payload.toString()
        webView.post {
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('qscans:shazam-result', {detail: $json}));",
                null
            )
        }
    }

    fun dispose() {
        stopRecognition()
        scope.cancel()
    }
}
