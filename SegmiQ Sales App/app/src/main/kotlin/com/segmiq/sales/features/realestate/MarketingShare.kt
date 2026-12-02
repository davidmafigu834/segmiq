package com.segmiq.sales.features.realestate

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import com.segmiq.sales.core.estate.SharePayload
import com.segmiq.sales.core.estate.acceptedPublicListingUrl

fun Context.copyPropertyLink(url: String): Boolean {
    val clipboard = getSystemService(ClipboardManager::class.java) ?: return false
    clipboard.setPrimaryClip(ClipData.newPlainText("Property link", url))
    return true
}

fun Context.sharePropertyLink(payload: SharePayload) {
    val send = Intent(Intent.ACTION_SEND)
        .setType("text/plain")
        .putExtra(Intent.EXTRA_TEXT, payload.text)
    val chooser = Intent.createChooser(send, "Share property link").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    startActivity(chooser)
}

fun Context.sharePropertyLinkToWhatsApp(payload: SharePayload): Boolean {
    val send = Intent(Intent.ACTION_SEND)
        .setType("text/plain")
        .setPackage("com.whatsapp")
        .putExtra(Intent.EXTRA_TEXT, payload.text)
    if (send.resolveActivity(packageManager) == null) return false
    return runCatching { startActivity(send) }.isSuccess
}

/** Opens the public https page in the system browser. No Authorization header is attached. */
fun Context.openPublicListing(url: String, apiHost: String): Boolean {
    val safe = acceptedPublicListingUrl(url, apiHost) ?: return false
    val view = Intent(Intent.ACTION_VIEW, Uri.parse(safe)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return runCatching { startActivity(view) }.isSuccess
}
