package com.segmiq.solarcare.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.segmiq.solarcare.BuildConfig
import com.segmiq.solarcare.R
import com.segmiq.solarcare.ui.components.*
import com.segmiq.solarcare.ui.theme.*

@Composable fun SplashScreen() {
    Box(Modifier.fillMaxSize().background(CanvasBlack).safeDrawingPadding(), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
            BrandLockup(Modifier.width(280.dp)); CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 2.dp)
        }
    }
}
/** The official lockup artwork, shown unmodified. */
@Composable fun BrandLockup(modifier: Modifier = Modifier.width(220.dp)) {
    Image(painterResource(R.drawable.segmiq_solar_care_lockup), "SegmiQ Solar Care", modifier.aspectRatio(1024f / 480f), contentScale = ContentScale.Fit)
}
@Composable fun OnboardingScreen(onContinue: () -> Unit) {
    var page by rememberSaveable { mutableIntStateOf(0) }
    val titles = listOf("Your sunshine.\nYour peace of mind.", "Understand your\nenergy, beautifully.", "Your installer,\nalways within reach.")
    val bodies = listOf("A clear view of your solar system, with support from the company that installed it.",
        "Follow generation, battery charge and home consumption in one simple place.",
        "Keep your installation, documents and care requests together. Explore with clearly labelled demo data.")
    AuthLayout {
        BrandLockup()
        Spacer(Modifier.height(8.dp))
        Text(titles[page], style = MaterialTheme.typography.headlineLarge)
        Text(bodies[page], color = Muted, style = MaterialTheme.typography.bodyLarge)
        CareCard {
            Eyebrow("BUILT AROUND YOUR HOME")
            Text(listOf("Solar • Battery • Home", "Power in kW. Energy in kWh.", "Deye & Growatt system profiles")[page], style = MaterialTheme.typography.titleLarge)
            Text("A customer experience for Zimbabwe's solar homes.", color = Muted)
        }
        Text("${page + 1} / 3", color = Muted)
        Button(onClick = { if (page < 2) page++ else onContinue() }, modifier = Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) {
            Text(if (page == 2) "Get started" else "Continue")
        }
        if (page < 2) TextButton(onClick = onContinue) { Text("Skip introduction") }
    }
}
@Composable fun LoginScreen(onDemo: () -> Unit, onSignIn: (String, String) -> Unit) {
    var email by rememberSaveable { mutableStateOf("") }
    // Password intentionally remains in memory only and is not saved across process recreation.
    var password by remember { mutableStateOf("") }
    var attempted by rememberSaveable { mutableStateOf(false) }
    val validEmail = android.util.Patterns.EMAIL_ADDRESS.matcher(email.trim()).matches()
    AuthLayout {
        BrandLockup()
        Eyebrow("WELCOME", Lime)
        Text("Good energy\nstarts here.", style = MaterialTheme.typography.headlineLarge)
        Text("Your home. Your solar. Your installer.", color = Muted)
        OutlinedTextField(email, { email = it }, label = { Text("Email address") }, singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email), modifier = Modifier.fillMaxWidth(),
            isError = attempted && !validEmail)
        OutlinedTextField(password, { password = it }, label = { Text("Password") }, singleLine = true,
            visualTransformation = PasswordVisualTransformation(), keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
            modifier = Modifier.fillMaxWidth(), isError = attempted && password.isBlank())
        if (attempted && (!validEmail || password.isBlank())) Text("Enter a valid email address and password.", color = MaterialTheme.colorScheme.error)
        Button(onClick = { attempted = true; if (validEmail && password.isNotBlank()) { onSignIn(email.trim(), password); password = "" } },
            modifier = Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("Sign in") }
        Text("Secure sign-in will be enabled when your installer connects to SegmiQ. Please do not enter real credentials in this preview.",
            color = Muted, style = MaterialTheme.typography.bodySmall)
        if (BuildConfig.IS_DEMO) {
            HorizontalDivider()
            OutlinedButton(onClick = onDemo, modifier = Modifier.fillMaxWidth().heightIn(min = Spacing.touch)) { Text("Explore demo") }
            Text("No account needed. All readings and companies are illustrative.", color = Muted, style = MaterialTheme.typography.bodySmall)
        }
    }
}
@Composable private fun AuthLayout(content: @Composable ColumnScope.() -> Unit) {
    Scaffold(containerColor = CanvasBlack, contentWindowInsets = WindowInsets.safeDrawing) { padding ->
        Column(Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding).verticalScroll(rememberScrollState()).padding(Spacing.page),
            horizontalAlignment = Alignment.CenterHorizontally) {
            Column(Modifier.widthIn(max = 460.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(18.dp), content = content)
        }
    }
}
