# বাকির খাতা (Baki Khata) — ওয়েব অ্যাপ

React + Vite (ফ্রন্টএন্ড) এবং Express (`server.ts`, লগইন ও হিসাব সার্ভার)।
`.github/workflows/build.yml` GitHub-এ push করলেই ওয়েব বিল্ড করে এবং তা থেকে **Android APK** বানায়।

## কীভাবে কাজ করে
এই ওয়েব অ্যাপে লগইন ও হিসাব সার্ভারে জমা হয়। তাই APK টি আসলে একটি অ্যাপ-মোড়ক (Capacitor), যা আপনার **সার্ভারের ঠিকানা** খুলে দেখায়। অর্থাৎ APK চালাতে হলে সার্ভার অনলাইনে চালু থাকতে হবে।

## ধাপ ১ — সার্ভার অনলাইনে চালু করুন
`Dockerfile` দেওয়া আছে। যেকোনো Docker-সাপোর্টেড হোস্টিংয়ে (Render, Railway, Fly.io, VPS) এই রিপোজিটরি যুক্ত করলেই চলবে।

⚠️ **ডেটা রক্ষা:** অ্যাকাউন্ট ও হিসাব `/app/.data` ফোল্ডারে জমা হয়। হোস্টিংয়ে এই পাথে **স্থায়ী ডিস্ক (persistent disk / volume)** না লাগালে প্রতিবার ডিপ্লয়ে ডেটা মুছে যাবে।

সার্ভার চালু হলে একটি `https://...` ঠিকানা পাবেন। `/api/health` খুললে `{"ok":true,...}` দেখা গেলে ঠিক আছে।

## ধাপ ২ — GitHub-এ সার্ভারের ঠিকানা দিন
রিপোজিটরি → **Settings → Secrets and variables → Actions → Variables → New repository variable**
- Name: `APP_URL`
- Value: `https://আপনার-সার্ভারের-ঠিকানা`

## ধাপ ৩ — আপলোড করুন, APK পেয়ে যান
```bash
git init
git add .
git commit -m "প্রথম আপলোড"
git branch -M main
git remote add origin https://github.com/<ইউজারনেম>/<রিপোজিটরি>.git
git push -u origin main
```
ওয়েবসাইট দিয়ে আপলোড করলে লুকানো `.github` ফোল্ডারটি আপলোড হয়েছে কিনা দেখুন; না হলে **Add file → Create new file** দিয়ে `.github/workflows/build.yml` নামে ফাইল বানিয়ে লেখা পেস্ট করুন।

APK পাবেন:
- **Actions** ট্যাব → সর্বশেষ রান → **Artifacts** → `baki-khata-web-apk`
- অথবা **Releases** পেজে (main/master এ push হলে)

`APP_URL` পরে বদলালে বা দিলে: **Actions → Build Baki Khata Web + APK → Run workflow** (ঠিকানা সরাসরিও লিখে দেওয়া যায়)।

## নিজের কম্পিউটারে চালানো
```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # dist/ তৈরি হবে
```

## নিরাপত্তা নোট
- `.data/` ও `.env*` কখনো GitHub-এ যাবে না (`.gitignore`-এ দেওয়া)।
- `/api/app-source.zip` এখন `.env*` ফাইল বাদ দিয়ে প্যাক করে। তবু সার্ভার প্রকাশ্যে চালালে এই রুটটি বন্ধ রাখা ভালো।
- `firebase-applet-config.json`-এ Firebase ওয়েব কী আছে (গোপন নয়, তবু রিপোজিটরি **Private** রাখুন)।
- সেটিংসের "Download APK" বোতামটি AI Studio-র আগের ব্যবস্থার জন্য ছিল; এখানে সেটি কাজ করবে না। APK নিন GitHub Releases থেকে।
