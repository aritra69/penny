package com.penny.mobile.capture

import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.OutOfQuotaPolicy
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.facebook.react.ReactApplication
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.facebook.react.jstasks.HeadlessJsTaskEventListener
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Sends queued messages to the API by running the JavaScript task `PennyCaptureSync`
 * (`lib/capture/sync.ts`), starting React Native without a screen when the app is closed.
 *
 * It runs as a WorkManager job rather than a background service: Android and Samsung's app
 * freezer can stop a background service at any time, but let a scheduled job run, wait for a
 * network before starting it, and start it again with backoff while messages are left in the
 * queue (offline, server down, signed out). Messages wait in the encrypted queue until then.
 */
class CaptureSyncWorker(context: Context, params: WorkerParameters) :
  CoroutineWorker(context, params) {

  override suspend fun doWork(): Result {
    val queue = CaptureQueue(applicationContext)
    if (queue.size() == 0) return Result.success()
    withTimeoutOrNull(TIMEOUT_MS + 5_000) { runHeadlessTask(applicationContext) }
    return if (queue.size() == 0) Result.success() else Result.retry()
  }

  companion object {
    const val TASK = "PennyCaptureSync"
    private const val NAME = "penny-capture-sync"
    private const val TIMEOUT_MS = 60_000L

    /** Sends the queue soon, once there is a network. Called whenever a message is queued. */
    fun enqueue(context: Context) {
      val request =
        OneTimeWorkRequestBuilder<CaptureSyncWorker>()
          .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
          .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
          .apply {
            // Expedited jobs start at once even in Doze. Before Android 12 they'd need a
            // foreground notification, so older phones get a regular job instead.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
              setExpedited(OutOfQuotaPolicy.RUN_AS_NON_EXPEDITED_WORK_REQUEST)
            }
          }
          .build()
      // A run that's already going or waiting to retry sends the new message too.
      WorkManager.getInstance(context).enqueueUniqueWork(NAME, ExistingWorkPolicy.KEEP, request)
    }

    /** Runs `PennyCaptureSync` once and returns when it has finished. */
    private suspend fun runHeadlessTask(context: Context) =
      suspendCancellableCoroutine { done ->
        Handler(Looper.getMainLooper()).post {
          val host = (context.applicationContext as ReactApplication).reactHost
          if (host == null) {
            done.resume(Unit)
            return@post
          }
          val start = { reactContext: ReactContext ->
            val tasks = HeadlessJsTaskContext.getInstance(reactContext)
            var taskId = -1
            val listener =
              object : HeadlessJsTaskEventListener {
                override fun onHeadlessJsTaskStart(id: Int) = Unit

                override fun onHeadlessJsTaskFinish(id: Int) {
                  if (id != taskId) return
                  tasks.removeTaskEventListener(this)
                  if (done.isActive) done.resume(Unit)
                }
              }
            tasks.addTaskEventListener(listener)
            taskId =
              tasks.startTask(HeadlessJsTaskConfig(TASK, Arguments.createMap(), TIMEOUT_MS, true))
          }
          val current = host.currentReactContext
          if (current != null) {
            start(current)
          } else {
            host.addReactInstanceEventListener(
              object : ReactInstanceEventListener {
                override fun onReactContextInitialized(context: ReactContext) {
                  host.removeReactInstanceEventListener(this)
                  start(context)
                }
              }
            )
            host.start()
          }
        }
      }
  }
}
