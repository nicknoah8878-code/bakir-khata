// capacitor.config.json তৈরি করে। সার্ভারের ঠিকানা APP_URL এনভায়রনমেন্ট ভ্যারিয়েবল থেকে আসে।
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const raw = (process.env.APP_URL || '').trim().replace(/\/+$/, '');

if (raw && !/^https?:\/\//i.test(raw)) {
  console.error(`APP_URL ভুল: "${raw}" — https:// দিয়ে শুরু হতে হবে।`);
  process.exit(1);
}

const config = {
  appId: 'com.aistudio.bakikhata.web',
  appName: 'বাকির খাতা',
  webDir: 'www',
  server: raw
    ? { url: raw, cleartext: raw.startsWith('http://'), androidScheme: 'https' }
    : { androidScheme: 'https' },
  android: { allowMixedContent: false },
};

writeFileSync(path.resolve(here, '..', 'capacitor.config.json'), JSON.stringify(config, null, 2) + '\n');
console.log(raw ? `সার্ভার URL: ${raw}` : 'সতর্কতা: APP_URL দেওয়া হয়নি — অ্যাপ বান্ডেল করা ওয়েব ফাইল চালাবে, লগইন কাজ করবে না।');
