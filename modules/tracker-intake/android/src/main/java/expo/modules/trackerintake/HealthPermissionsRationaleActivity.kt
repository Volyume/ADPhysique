package expo.modules.trackerintake

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle

/**
 * The screen Health Connect opens when a person asks why Volyume reads their
 * food data. It shows the privacy policy and closes, so nothing of the app
 * itself is started from outside.
 */
class HealthPermissionsRationaleActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    try {
      startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(PRIVACY_POLICY_URL)))
    } catch (_: Exception) {
      // No browser to show it in: close quietly.
    }
    finish()
  }

  companion object {
    const val PRIVACY_POLICY_URL = "https://volyume.app/privacy"
  }
}
