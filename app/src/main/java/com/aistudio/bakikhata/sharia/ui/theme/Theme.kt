package com.aistudio.bakikhata.sharia.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import com.aistudio.bakikhata.sharia.R

val HindSiliguriFamily = FontFamily(Font(R.font.hind_siliguri))

private val LightColors = lightColorScheme(
    primary = Color(0xFF133A63),
    onPrimary = Color.White,
    secondary = Color(0xFF16A34A),
    error = Color(0xFFE11D48),
    background = Color(0xFFEEF3F8),
    surface = Color.White,
    onBackground = Color(0xFF0F172A),
    onSurface = Color(0xFF0F172A)
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF2DD4BF),
    onPrimary = Color(0xFF042F2E),
    secondary = Color(0xFF4ADE80),
    error = Color(0xFFF87171),
    background = Color(0xFF0B1114),
    surface = Color(0xFF131C21),
    onBackground = Color(0xFFF1F5F9),
    onSurface = Color(0xFFF1F5F9)
)

@Composable
fun BakiKhataTheme(darkTheme: Boolean = false, content: @Composable () -> Unit) {
    val baseTypography = Typography()
    val typography = baseTypography.copy(
        headlineMedium = baseTypography.headlineMedium.copy(fontFamily = HindSiliguriFamily),
        titleLarge = baseTypography.titleLarge.copy(fontFamily = HindSiliguriFamily),
        bodyLarge = baseTypography.bodyLarge.copy(fontFamily = HindSiliguriFamily),
        bodyMedium = baseTypography.bodyMedium.copy(fontFamily = HindSiliguriFamily),
        labelLarge = baseTypography.labelLarge.copy(fontFamily = HindSiliguriFamily)
    )
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = typography,
        content = content
    )
}
