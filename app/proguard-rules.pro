# Release বিল্ডের জন্য ProGuard/R8 রুলস (Debug APK এ ব্যবহৃত হয় না)
-keepattributes Signature
-keepattributes *Annotation*
-keep class com.aistudio.bakikhata.sharia.data.local.** { *; }
-keep class com.google.gson.** { *; }
-dontwarn org.jetbrains.annotations.**
