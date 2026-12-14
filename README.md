# বাকির খাতা (Baki Khata) — Android অ্যাপ

Kotlin + Jetpack Compose + Room (অফলাইন-ফার্স্ট)। Package ID: `com.aistudio.bakikhata.sharia`

## ⚙️ স্বয়ংক্রিয় APK বিল্ড (GitHub Actions)

`.github/workflows/build.yml` থাকায় GitHub-এ `main`/`master` ব্রাঞ্চে কোড push করলেই APK তৈরি হয়।

APK পাবেন দুই জায়গায়:
1. **Actions** ট্যাব → সর্বশেষ রান → নিচে **Artifacts** → `baki-khata-apk`
2. **Releases** (রিপোজিটরির ডান পাশে) → সর্বশেষ রিলিজ → `.apk` ফাইল

হাতে চালাতে: **Actions** → **Build Baki Khata APK** → **Run workflow**।
ফোনে ইনস্টলের সময় "অজানা উৎস থেকে ইনস্টল" অনুমতি দিতে হতে পারে।

## 🚀 GitHub-এ আপলোড

```bash
git init
git add .
git commit -m "প্রথম আপলোড"
git branch -M main
git remote add origin https://github.com/<ইউজারনেম>/<রিপোজিটরি>.git
git push -u origin main
```
ওয়েবসাইট দিয়ে আপলোড করলে লুকানো `.github` ফোল্ডারটি আপলোড হয়েছে কিনা দেখুন। না হলে **Add file → Create new file** দিয়ে `.github/workflows/build.yml` নামে ফাইল বানিয়ে লেখা পেস্ট করুন।

## 💻 নিজের কম্পিউটারে বিল্ড
JDK 17 + Android SDK 35 থাকলে:
```bash
./gradlew assembleDebug
# ফলাফল: app/build/outputs/apk/debug/app-debug.apk
```

## নোট
- বিল্ডের জন্য `google-services.json` লাগে না (Firebase সিঙ্ক কোডটি এখন অ্যাপে ব্যবহৃত হয় না)।
- APK টি debug-সাইনড; Play Store-এর জন্য আলাদা signed release বিল্ড লাগবে।
- `firestore.rules` শুধু Firebase সিঙ্ক চালু করলে কাজে লাগবে।
