package expo.modules.trackerintake

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.changes.DeletionChange
import androidx.health.connect.client.changes.UpsertionChange
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.MealType
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.request.ChangesTokenRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.time.Instant
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Read-only bridge to the food another tracker wrote to Health Connect.
 * One NutritionRecord is one sample. Nothing is ever written.
 *
 * A nutrient the record does not carry is returned as null, never zero, and
 * an empty read means "nothing received", never "nothing eaten". The
 * JavaScript side holds that rule.
 */
class TrackerIntakeModule : Module() {
  private val readPermission = HealthPermission.getReadPermission(NutritionRecord::class)
  private val backgroundPermission = HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND

  override fun definition() = ModuleDefinition {
    Name("TrackerIntake")

    Events(CHANGE_EVENT)

    AsyncFunction("getStatus") Coroutine { ->
      status()
    }

    AsyncFunction("requestAccess") Coroutine { ->
      requestAccess()
    }

    AsyncFunction("openHealthSettings") Coroutine { ->
      openHealthSettings()
    }

    AsyncFunction("setBackgroundEnabled") Coroutine { _: Boolean ->
      // Android reads in the app's own periodic background task; there is
      // nothing to register here. Reports whether background reads are allowed.
      status()["backgroundAccess"] == true
    }

    AsyncFunction("readChanges") Coroutine { cursor: String?, sinceMs: Double ->
      readChanges(cursor, sinceMs)
    }
  }

  private fun unavailable(reason: String): Map<String, Any?> = mapOf(
    "available" to false,
    "reason" to reason,
    "hasAccess" to false,
    "backgroundAccess" to false
  )

  private fun sdkReason(context: Context): String? = when (HealthConnectClient.getSdkStatus(context)) {
    HealthConnectClient.SDK_AVAILABLE -> null
    HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "needs_install"
    else -> "unsupported"
  }

  private suspend fun status(): Map<String, Any?> {
    val context = appContext.reactContext ?: return unavailable("unsupported")
    val reason = sdkReason(context)
    if (reason != null) return unavailable(reason)
    val granted = HealthConnectClient.getOrCreate(context).permissionController.getGrantedPermissions()
    return mapOf(
      "available" to true,
      "reason" to null,
      "hasAccess" to granted.contains(readPermission),
      "backgroundAccess" to granted.contains(backgroundPermission)
    )
  }

  private suspend fun requestAccess(): Boolean {
    val context = appContext.reactContext ?: return false
    if (sdkReason(context) != null) return false
    val activity = appContext.currentActivity ?: return false
    val client = HealthConnectClient.getOrCreate(context)
    val wanted = mutableSetOf(readPermission)
    val background = client.features.getFeatureStatus(
      HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND
    )
    if (background == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE) {
      wanted.add(backgroundPermission)
    }
    return withContext(Dispatchers.Main) {
      try {
        // The answer is read back through getStatus when the app returns to
        // the front, on both routes.
        if (Build.VERSION.SDK_INT >= 34) {
          // Android 14 and later: these are ordinary runtime permissions. The
          // contract's intent only works through a ComponentActivity registry.
          activity.requestPermissions(wanted.toTypedArray(), REQUEST_CODE)
        } else {
          // Started for a result because Health Connect's permission screen
          // needs to know which app is asking.
          val intent = PermissionController.createRequestPermissionResultContract()
            .createIntent(activity, wanted)
          activity.startActivityForResult(intent, REQUEST_CODE)
        }
        true
      } catch (_: Exception) {
        false
      }
    }
  }

  private suspend fun openHealthSettings(): Boolean {
    val context = appContext.reactContext ?: return false
    val activity = appContext.currentActivity ?: return false
    val intent = if (sdkReason(context) == "needs_install") {
      Intent(Intent.ACTION_VIEW, Uri.parse(INSTALL_URI)).setPackage("com.android.vending")
    } else {
      Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
    }
    return withContext(Dispatchers.Main) {
      try {
        activity.startActivity(intent)
        true
      } catch (_: Exception) {
        false
      }
    }
  }

  private suspend fun readChanges(cursor: String?, sinceMs: Double): Map<String, Any?> {
    val context = appContext.reactContext
      ?: throw IllegalStateException("Health Connect is not available")
    if (sdkReason(context) != null) throw IllegalStateException("Health Connect is not available")
    val client = HealthConnectClient.getOrCreate(context)

    requireReadable(client)

    if (!cursor.isNullOrEmpty()) {
      val incremental = readSince(client, cursor)
      if (incremental != null) return incremental
    }
    return readAll(client, sinceMs)
  }

  /**
   * Without the background permission, a read made in the background returns
   * nothing (or throws) although there is food there. Fail instead, so an
   * empty answer is never mistaken for an empty store.
   */
  private suspend fun requireReadable(client: HealthConnectClient) {
    val process = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(process)
    if (process.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND) return
    if (client.permissionController.getGrantedPermissions().contains(backgroundPermission)) return
    throw IllegalStateException("Health Connect cannot be read in the background")
  }

  /** Changes since the token, or null when the token can no longer be used. */
  private suspend fun readSince(client: HealthConnectClient, cursor: String): Map<String, Any?>? {
    val upserts = ArrayList<Map<String, Any?>>()
    val deleted = ArrayList<String>()
    var token = cursor
    var pages = 0
    while (true) {
      val response = try {
        client.getChanges(token)
      } catch (_: IllegalArgumentException) {
        return null
      }
      if (response.changesTokenExpired) return null
      for (change in response.changes) {
        when (change) {
          is UpsertionChange -> {
            val record = change.record
            if (record is NutritionRecord) upserts.add(sample(record))
          }
          is DeletionChange -> deleted.add(change.recordId)
        }
      }
      token = response.nextChangesToken
      pages += 1
      if (!response.hasMore || pages >= MAX_PAGES) break
    }
    return mapOf(
      "cursor" to token,
      "reset" to false,
      "upserts" to upserts,
      "deletedIds" to deleted
    )
  }

  /** A full snapshot from sinceMs. The token is taken first, so a record
   *  written while the pages are read is reported again next time rather
   *  than lost. */
  private suspend fun readAll(client: HealthConnectClient, sinceMs: Double): Map<String, Any?> {
    val token = client.getChangesToken(ChangesTokenRequest(setOf(NutritionRecord::class)))
    val upserts = ArrayList<Map<String, Any?>>()
    val range = TimeRangeFilter.after(Instant.ofEpochMilli(sinceMs.toLong()))
    var pageToken: String? = null
    var pages = 0
    do {
      val response = client.readRecords(
        ReadRecordsRequest(
          recordType = NutritionRecord::class,
          timeRangeFilter = range,
          pageSize = PAGE_SIZE,
          pageToken = pageToken
        )
      )
      for (record in response.records) upserts.add(sample(record))
      pageToken = response.pageToken
      pages += 1
    } while (pageToken != null && pages < MAX_PAGES)
    // The app may have left the front part-way: discard such a snapshot.
    requireReadable(client)
    return mapOf(
      "cursor" to token,
      "reset" to true,
      "upserts" to upserts,
      "deletedIds" to emptyList<String>()
    )
  }

  private fun sample(record: NutritionRecord): Map<String, Any?> = mapOf(
    "id" to record.metadata.id,
    "sourceId" to record.metadata.dataOrigin.packageName,
    "sourceName" to null,
    "startMs" to record.startTime.toEpochMilli().toDouble(),
    "endMs" to record.endTime.toEpochMilli().toDouble(),
    "offsetMin" to record.startZoneOffset?.let { it.totalSeconds / 60 },
    "kcal" to record.energy?.inKilocalories,
    "proteinG" to record.protein?.inGrams,
    "carbsG" to record.totalCarbohydrate?.inGrams,
    "fatG" to record.totalFat?.inGrams,
    "mealType" to mealName(record.mealType),
    "name" to record.name
  )

  private fun mealName(mealType: Int): String? = when (mealType) {
    MealType.MEAL_TYPE_BREAKFAST -> "breakfast"
    MealType.MEAL_TYPE_LUNCH -> "lunch"
    MealType.MEAL_TYPE_DINNER -> "dinner"
    MealType.MEAL_TYPE_SNACK -> "snack"
    else -> null
  }

  companion object {
    private const val CHANGE_EVENT = "onIntakeChanged"
    private const val REQUEST_CODE = 48213
    private const val PAGE_SIZE = 1000
    private const val MAX_PAGES = 50
    private const val INSTALL_URI =
      "market://details?id=com.google.android.apps.healthdata&url=healthconnect%3A%2F%2Fonboarding"
  }
}
