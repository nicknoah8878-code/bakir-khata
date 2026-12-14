# বাকির খাতা (Baki Khata) — Android Native Kotlin Project

Package ID: `com.aistudio.bakikhata.sharia`
Creator: `তৈরি করেছেন: শাহারিয়া`

## Included Architecture & Features
- **UI**: Jetpack Compose + Material 3 with Light Mode default and Dark Mode switch (`ui/theme/Theme.kt`).
- **Fonts & Branding**: `hind_siliguri.ttf`, `plus_jakarta_sans.ttf`, `jetbrains_mono.ttf`, `baki_khata_logo.png`, and `img_empty_ledger.jpg` extracted from your uploaded APK.
- **Security**: `PinHasher.kt` (`PBKDF2WithHmacSHA256`, 120k iterations, random salt, recovery codes) + 5-attempt lockout.
- **Time & Number Engine**: `DhakaDateTime.kt` (`Asia/Dhaka` timezone, Bengali/English numeral conversion, 11-digit `01XXXXXXXXX` BD mobile validation).
- **Local Offline-First Storage**: Room SQLite (`AppDatabase.kt`, `Entities.kt`, `LedgerRepository.kt`) with paisa-safe `Long` accounting and FIFO payment allocation.
- **Cloud Sync**: `FirestoreSyncManager.kt` + hardened `firestore.rules` (Firebase Spark Free Plan).
- **PDF & Notifications**: `PdfGenerator.kt` (`PdfDocument` + `StaticLayout` + Hind Siliguri Bengali font) and `ReminderScheduler.kt` (Android 13+ `POST_NOTIFICATIONS` + `BOOT_COMPLETED` reschedule).

## Building the Debug APK (`app-debug.apk`)
1. Download `google-services.json` from Firebase Console for project `gen-lang-client-0529109432` and place it in `android-project/app/google-services.json`.
2. Open `android-project/` in **Android Studio Ladybug+** (JDK 17 + Android SDK 35).
3. Run:
   ```bash
   ./gradlew assembleDebug
   ```
4. The installable APK will be generated at:
   `app/build/outputs/apk/debug/app-debug.apk`
