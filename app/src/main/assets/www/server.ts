import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const LEDGERS_DIR = path.resolve(DATA_DIR, 'ledgers');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');
const ANDROID_PROJECT_DIR = path.resolve(ROOT_DIR, 'android-project');
const APK_OUTPUT_PATH = path.resolve(ANDROID_PROJECT_DIR, 'app/build/outputs/apk/debug/app-debug.apk');
const APK_DATA_DIR = path.resolve(DATA_DIR, 'apk');
const APK_PERSISTED_PATH = path.resolve(APK_DATA_DIR, 'baki-khata.apk');
const APK_BUILD_LOG_PATH = path.resolve(ROOT_DIR, '.build_logs/setup_and_build.log');
const APK_BUILD_DONE_PATH = path.resolve(ROOT_DIR, '.build_logs/apk_build.done');
const APK_BUILD_FAILED_PATH = path.resolve(ROOT_DIR, '.build_logs/apk_build.failed');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const SECRETS_FILE = path.resolve(DATA_DIR, 'server-secrets.json');

interface ServerSecrets {
  sessionSecret: string;
  recoveryCipherKey: string;
}

function loadOrCreateSecrets(): ServerSecrets {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  let stored: Partial<ServerSecrets> = {};
  if (fs.existsSync(SECRETS_FILE)) {
    try {
      stored = JSON.parse(fs.readFileSync(SECRETS_FILE, 'utf-8')) as Partial<ServerSecrets>;
    } catch {
      stored = {};
    }
  }
  const envSession = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : undefined;
  const sessionSecret = envSession || (typeof stored.sessionSecret === 'string' && stored.sessionSecret.length >= 32
    ? stored.sessionSecret
    : crypto.randomBytes(32).toString('hex'));

  const envCipher = process.env.RECOVERY_CIPHER_KEY && process.env.RECOVERY_CIPHER_KEY.length >= 64
    ? process.env.RECOVERY_CIPHER_KEY
    : undefined;
  const recoveryCipherKey = envCipher || (typeof stored.recoveryCipherKey === 'string' && stored.recoveryCipherKey.length === 64
    ? stored.recoveryCipherKey
    : crypto.randomBytes(32).toString('hex'));

  if (!envSession && (!stored.sessionSecret || !stored.recoveryCipherKey)) {
    const tmp = path.resolve(DATA_DIR, `secrets.${crypto.randomBytes(6).toString('hex')}.tmp`);
    if (tmp.startsWith(DATA_DIR + path.sep)) {
      fs.writeFileSync(tmp, JSON.stringify({ sessionSecret, recoveryCipherKey }, null, 2), 'utf-8');
      fs.renameSync(tmp, SECRETS_FILE);
    }
  }
  return { sessionSecret, recoveryCipherKey };
}

const SERVER_SECRETS = loadOrCreateSecrets();
const SESSION_SECRET = SERVER_SECRETS.sessionSecret;
const RECOVERY_CIPHER_KEY_BUF = Buffer.from(SERVER_SECRETS.recoveryCipherKey.slice(0, 64), 'hex');

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface RecoveryCodeRecord {
  id: string;
  salt: string;
  hash: string;
  encryptedCode?: string;
  used: boolean;
}

interface AccountRecord {
  accountId: string;
  name: string;
  phone: string;
  businessName: string;
  shopPhotoUrl: string;
  pinSalt: string;
  pinHash: string;
  hasPin?: boolean;
  loginCodeSalt?: string;
  loginCodeHash?: string;
  encryptedLoginCode?: string;
  recoveryCodes: RecoveryCodeRecord[];
  failedAttempts: number;
  lockedUntilMillis: number;
  firebaseUid: string | null;
  createdAtMillis: number;
  updatedAtMillis: number;
}

interface AccountsStore {
  accounts: Record<string, AccountRecord>;
}

const BN_TO_EN: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

function normalizeDigits(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .trim()
    .split('')
    .map((ch) => BN_TO_EN[ch] ?? ch)
    .join('')
    .replace(/[\s\-()]/g, '');
}

function validateBangladeshPhone(raw: unknown): { ok: true; phone: string } | { ok: false; error: string } {
  const digits = normalizeDigits(raw);
  if (!digits) {
    return { ok: false, error: 'মোবাইল নম্বর দেওয়া আবশ্যক' };
  }
  if (!/^\d+$/.test(digits)) {
    return { ok: false, error: 'মোবাইল নম্বরে শুধুমাত্র সংখ্যা লিখুন' };
  }
  if (digits.length < 11) {
    return { ok: false, error: 'মোবাইল নম্বর ১১ সংখ্যার কম হতে পারবে না' };
  }
  if (digits.length > 11) {
    return { ok: false, error: 'মোবাইল নম্বর ১১ সংখ্যার বেশি হতে পারবে না' };
  }
  if (!digits.startsWith('01')) {
    return { ok: false, error: 'বাংলাদেশি মোবাইল নম্বর অবশ্যই ০১ দিয়ে শুরু হতে হবে' };
  }
  return { ok: true, phone: digits };
}

function validatePin(raw: unknown): { ok: true; pin: string } | { ok: false; error: string } {
  const digits = normalizeDigits(raw);
  if (!/^\d{4}$/.test(digits)) {
    return { ok: false, error: 'পিন অবশ্যই ৪ ডিজিটের (৪টি সংখ্যা) হতে হবে' };
  }
  return { ok: true, pin: digits };
}

function hashSecret(secret: string, salt?: string): { salt: string; hash: string } {
  const useSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, useSalt, 64).toString('hex');
  return { salt: useSalt, hash: derived };
}

function verifySecret(secret: string, salt: string, expectedHash: string): boolean {
  const derivedBuf = crypto.scryptSync(secret, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

function encryptRecoveryCode(code: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', RECOVERY_CIPHER_KEY_BUF, iv);
  const encrypted = Buffer.concat([cipher.update(code, 'utf-8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function decryptRecoveryCode(payload: string | undefined): string | null {
  if (!payload) return null;
  const parts = payload.split('.');
  if (parts.length !== 3) return null;
  try {
    const iv = Buffer.from(parts[0], 'base64url');
    const tag = Buffer.from(parts[1], 'base64url');
    const encrypted = Buffer.from(parts[2], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', RECOVERY_CIPHER_KEY_BUF, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf-8');
  } catch {
    return null;
  }
}

function generateAlphanumericChunk(length: number): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const all = letters + digits;
  const chars: string[] = [
    letters[crypto.randomInt(letters.length)],
    digits[crypto.randomInt(digits.length)],
  ];
  while (chars.length < length) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

function generateRecoveryCodes(): { plaintext: string[]; hashed: RecoveryCodeRecord[] } {
  const plaintext: string[] = [];
  const hashed: RecoveryCodeRecord[] = [];
  for (let i = 0; i < 6; i++) {
    const partA = generateAlphanumericChunk(4);
    const partB = generateAlphanumericChunk(4);
    const code = `BK-${partA}-${partB}`;
    const { salt, hash } = hashSecret(code);
    plaintext.push(code);
    hashed.push({
      id: `rc_${i + 1}`,
      salt,
      hash,
      encryptedCode: encryptRecoveryCode(code),
      used: false,
    });
  }
  return { plaintext, hashed };
}

function generatePermanentLoginCode(): {
  plaintext: string;
  salt: string;
  hash: string;
  encryptedCode: string;
} {
  const partA = generateAlphanumericChunk(4);
  const partB = generateAlphanumericChunk(4);
  const plaintext = `BK-${partA}-${partB}`;
  const { salt, hash } = hashSecret(plaintext);
  return {
    plaintext,
    salt,
    hash,
    encryptedCode: encryptRecoveryCode(plaintext),
  };
}

function ensureRecoverableCodes(account: AccountRecord): boolean {
  let changed = false;
  const hasAnyDecryptable = account.recoveryCodes.some(
    (rc) => !rc.used && Boolean(decryptRecoveryCode(rc.encryptedCode))
  );
  if (!hasAnyDecryptable) {
    const { hashed } = generateRecoveryCodes();
    account.recoveryCodes = hashed;
    changed = true;
  }
  const existingLoginCode = decryptRecoveryCode(account.encryptedLoginCode);
  if (!existingLoginCode || !account.loginCodeSalt || !account.loginCodeHash) {
    const generated = generatePermanentLoginCode();
    account.loginCodeSalt = generated.salt;
    account.loginCodeHash = generated.hash;
    account.encryptedLoginCode = generated.encryptedCode;
    changed = true;
  }
  if (changed) {
    account.updatedAtMillis = Date.now();
  }
  return changed;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(LEDGERS_DIR)) {
    fs.mkdirSync(LEDGERS_DIR, { recursive: true });
  }
}

interface SyncEntityRecord {
  id: string;
  updatedAtMillis?: number;
  createdAtMillis?: number;
  requestToken?: string;
  [key: string]: unknown;
}

interface TombstoneRecord {
  id: string;
  deletedAtMillis: number;
}

interface LedgerSnapshotPayload {
  customers: SyncEntityRecord[];
  dueEntries: SyncEntityRecord[];
  transactions: SyncEntityRecord[];
  allocations: SyncEntityRecord[];
  auditHistory: SyncEntityRecord[];
  tombstones: TombstoneRecord[];
  settings: Record<string, unknown> | null;
  settingsUpdatedAtMillis: number;
  syncedAtMillis: number;
}

const EMPTY_LEDGER_SNAPSHOT: LedgerSnapshotPayload = {
  customers: [],
  dueEntries: [],
  transactions: [],
  allocations: [],
  auditHistory: [],
  tombstones: [],
  settings: null,
  settingsUpdatedAtMillis: 0,
  syncedAtMillis: 0,
};

function resolveLedgerFile(accountId: string): string {
  if (!/^acct_[a-zA-Z0-9_-]{4,64}$/.test(accountId)) {
    throw new Error('Invalid account identifier');
  }
  const target = path.resolve(LEDGERS_DIR, `${accountId}.json`);
  if (!target.startsWith(LEDGERS_DIR + path.sep)) {
    throw new Error('Invalid ledger storage path');
  }
  return target;
}

function loadLedgerSnapshot(accountId: string): LedgerSnapshotPayload {
  ensureDataDir();
  const filePath = resolveLedgerFile(accountId);
  if (!fs.existsSync(filePath)) {
    return { ...EMPTY_LEDGER_SNAPSHOT };
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LedgerSnapshotPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { ...EMPTY_LEDGER_SNAPSHOT };
    }
    return {
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      dueEntries: Array.isArray(parsed.dueEntries) ? parsed.dueEntries : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      allocations: Array.isArray(parsed.allocations) ? parsed.allocations : [],
      auditHistory: Array.isArray(parsed.auditHistory) ? parsed.auditHistory : [],
      tombstones: Array.isArray(parsed.tombstones) ? parsed.tombstones : [],
      settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : null,
      settingsUpdatedAtMillis: typeof parsed.settingsUpdatedAtMillis === 'number' ? parsed.settingsUpdatedAtMillis : 0,
      syncedAtMillis: typeof parsed.syncedAtMillis === 'number' ? parsed.syncedAtMillis : 0,
    };
  } catch {
    return { ...EMPTY_LEDGER_SNAPSHOT };
  }
}

function saveLedgerSnapshot(accountId: string, snapshot: LedgerSnapshotPayload): void {
  ensureDataDir();
  const targetFile = resolveLedgerFile(accountId);
  const tmpFile = path.resolve(LEDGERS_DIR, `${accountId}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tmpFile.startsWith(LEDGERS_DIR + path.sep)) {
    throw new Error('Invalid temporary ledger storage path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(snapshot), 'utf-8');
  fs.renameSync(tmpFile, targetFile);
}

function sanitizeEntityArray(raw: unknown, maxItems = 5000): SyncEntityRecord[] {
  if (!Array.isArray(raw)) return [];
  const valid: SyncEntityRecord[] = [];
  for (const item of raw) {
    if (valid.length >= maxItems) break;
    if (item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string') {
      const id = ((item as { id: string }).id).trim();
      if (id.length > 0 && id.length <= 160) {
        valid.push(item as SyncEntityRecord);
      }
    }
  }
  return valid;
}

function sanitizeTombstones(raw: unknown): TombstoneRecord[] {
  if (!Array.isArray(raw)) return [];
  const map = new Map<string, number>();
  for (const item of raw) {
    if (map.size >= 5000) break;
    if (item && typeof item === 'object') {
      const id = typeof (item as { id?: unknown }).id === 'string' ? (item as { id: string }).id.trim() : '';
      const ts = Number((item as { deletedAtMillis?: unknown }).deletedAtMillis ?? 0);
      if (id && id.length <= 160 && Number.isFinite(ts) && ts > 0) {
        map.set(id, Math.max(map.get(id) ?? 0, ts));
      }
    }
  }
  return Array.from(map.entries()).map(([id, deletedAtMillis]) => ({ id, deletedAtMillis }));
}

function mergeTombstones(a: TombstoneRecord[], b: TombstoneRecord[]): TombstoneRecord[] {
  const map = new Map<string, number>();
  for (const t of [...a, ...b]) {
    map.set(t.id, Math.max(map.get(t.id) ?? 0, t.deletedAtMillis));
  }
  return Array.from(map.entries())
    .map(([id, deletedAtMillis]) => ({ id, deletedAtMillis }))
    .slice(-5000);
}

function mergeRecordsLww(
  existingItems: SyncEntityRecord[],
  incomingItems: SyncEntityRecord[],
  tombstoneMap: Map<string, number>,
  dedupeByRequestToken = false
): SyncEntityRecord[] {
  const byId = new Map<string, SyncEntityRecord>();
  const byToken = new Map<string, string>();

  const consider = (item: SyncEntityRecord) => {
    const deletedAt = tombstoneMap.get(item.id);
    const updatedAt = Number(item.updatedAtMillis ?? item.createdAtMillis ?? 0);
    if (deletedAt && deletedAt >= updatedAt) {
      return;
    }
    if (dedupeByRequestToken && typeof item.requestToken === 'string' && item.requestToken) {
      const prevIdForToken = byToken.get(item.requestToken);
      if (prevIdForToken && prevIdForToken !== item.id) {
        const prevItem = byId.get(prevIdForToken);
        const prevUpdated = Number(prevItem?.updatedAtMillis ?? prevItem?.createdAtMillis ?? 0);
        if (prevItem && prevUpdated > updatedAt) {
          return;
        }
        byId.delete(prevIdForToken);
      }
      byToken.set(item.requestToken, item.id);
    }
    const current = byId.get(item.id);
    const currentUpdated = Number(current?.updatedAtMillis ?? current?.createdAtMillis ?? 0);
    if (!current || updatedAt >= currentUpdated) {
      byId.set(item.id, item);
    }
  };

  for (const item of existingItems) consider(item);
  for (const item of incomingItems) consider(item);

  return Array.from(byId.values());
}

function loadStore(): AccountsStore {
  ensureDataDir();
  if (!fs.existsSync(ACCOUNTS_FILE)) {
    return { accounts: {} };
  }
  try {
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as AccountsStore;
    if (!parsed || typeof parsed !== 'object' || !parsed.accounts) {
      return { accounts: {} };
    }
    return parsed;
  } catch {
    return { accounts: {} };
  }
}

function saveStore(store: AccountsStore): void {
  ensureDataDir();
  const tmpFile = path.resolve(DATA_DIR, `accounts.${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpFile, ACCOUNTS_FILE);
}

function signSessionToken(accountId: string, phone: string): string {
  const payload = {
    sub: accountId,
    phone,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): { sub: string; phone: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as {
      sub?: string;
      phone?: string;
      exp?: number;
    };
    if (!payload.sub || !payload.phone || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return { sub: payload.sub, phone: payload.phone };
  } catch {
    return null;
  }
}

function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return null;
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('bk_session', token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie('bk_session', {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/',
  });
}

function sanitizeAccount(acc: AccountRecord) {
  const savedRecoveryCodes = acc.recoveryCodes
    .filter((c) => !c.used)
    .map((c) => decryptRecoveryCode(c.encryptedCode))
    .filter((c): c is string => Boolean(c));
  const loginCode = decryptRecoveryCode(acc.encryptedLoginCode);

  return {
    accountId: acc.accountId,
    name: acc.name,
    phone: acc.phone,
    businessName: acc.businessName,
    shopPhotoUrl: acc.shopPhotoUrl,
    firebaseUid: acc.firebaseUid,
    hasPin: acc.hasPin !== false,
    loginCode,
    remainingRecoveryCodes: acc.recoveryCodes.filter((c) => !c.used).length,
    savedRecoveryCodes,
    createdAtMillis: acc.createdAtMillis,
    updatedAtMillis: acc.updatedAtMillis,
  };
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const header = req.headers.authorization;
  const bearerToken = header && header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : null;
  const cookieToken = parseCookie(req.headers.cookie, 'bk_session');
  const token = bearerToken || cookieToken;
  if (!token) {
    res.status(401).json({ error: 'অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে লগইন করুন।' });
    return;
  }
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'সেশনের মেয়াদ শেষ হয়েছে। আবার লগইন করুন।' });
    return;
  }
  (req as express.Request & { authUser: { sub: string; phone: string } }).authUser = verified;
  next();
}

function collectFilesRecursively(baseDir: string, currentDir: string, zip: JSZip): void {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'build' || entry.name === '.gradle' || entry.name === '.cxx') continue;
    const fullPath = path.resolve(currentDir, entry.name);
    if (!fullPath.startsWith(baseDir + path.sep)) continue;
    const relPath = path.relative(baseDir, fullPath).split(path.sep).join('/');
    if (entry.isDirectory()) {
      collectFilesRecursively(baseDir, fullPath, zip);
    } else if (entry.isFile()) {
      zip.file(relPath, fs.readFileSync(fullPath));
    }
  }
}

const APP_ZIP_SKIP_NAMES = new Set([
  'node_modules',
  'dist',
  'build',
  '.gradle',
  '.cxx',
  '.git',
  '.data',
  '.build_logs',
  '.aistudio',
]);

function collectAppSourceRecursively(baseDir: string, currentDir: string, zip: JSZip): void {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (APP_ZIP_SKIP_NAMES.has(entry.name)) continue;
    if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;
    if (entry.isFile() && entry.name.endsWith('.zip')) continue;
    const fullPath = path.resolve(currentDir, entry.name);
    if (!fullPath.startsWith(baseDir + path.sep)) continue;
    const relPath = path.relative(baseDir, fullPath).split(path.sep).join('/');
    if (entry.isDirectory()) {
      collectAppSourceRecursively(baseDir, fullPath, zip);
    } else if (entry.isFile()) {
      zip.file(relPath, fs.readFileSync(fullPath));
    }
  }
}

interface VerifiedApkCacheEntry {
  key: string;
  valid: boolean;
  reason?: string;
}

let verifiedApkCache: VerifiedApkCacheEntry | null = null;

async function inspectRealApkFile(filePath: string): Promise<{ valid: boolean; reason?: string; sizeBytes: number; mtimeMs: number }> {
  const stat = fs.statSync(filePath);
  if (!stat.isFile() || stat.size < 100 * 1024) {
    return {
      valid: false,
      reason: 'Generated APK file is incomplete or too small.',
      sizeBytes: stat.size,
      mtimeMs: stat.mtimeMs,
    };
  }
  const cacheKey = `${filePath}:${stat.mtimeMs}:${stat.size}`;
  if (verifiedApkCache && verifiedApkCache.key === cacheKey) {
    return {
      valid: verifiedApkCache.valid,
      reason: verifiedApkCache.reason,
      sizeBytes: stat.size,
      mtimeMs: stat.mtimeMs,
    };
  }
  try {
    const buf = fs.readFileSync(filePath);
    if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) {
      verifiedApkCache = { key: cacheKey, valid: false, reason: 'APK file header is invalid (not a valid Android package).' };
      return { valid: false, reason: verifiedApkCache.reason, sizeBytes: stat.size, mtimeMs: stat.mtimeMs };
    }
    const zip = await JSZip.loadAsync(buf);
    const hasManifest = Boolean(zip.file('AndroidManifest.xml'));
    const hasDex = Object.keys(zip.files).some((name) => /^classes\d*\.dex$/.test(name));
    if (!hasManifest || !hasDex) {
      verifiedApkCache = {
        key: cacheKey,
        valid: false,
        reason: 'APK archive is missing AndroidManifest.xml or compiled classes.dex.',
      };
      return { valid: false, reason: verifiedApkCache.reason, sizeBytes: stat.size, mtimeMs: stat.mtimeMs };
    }
    verifiedApkCache = { key: cacheKey, valid: true };
    return { valid: true, sizeBytes: stat.size, mtimeMs: stat.mtimeMs };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Failed to verify APK package integrity.';
    verifiedApkCache = { key: cacheKey, valid: false, reason };
    return { valid: false, reason, sizeBytes: stat.size, mtimeMs: stat.mtimeMs };
  }
}

function readActualApkBuildError(): { building: boolean; error: string } {
  const hasFailedMarker = fs.existsSync(APK_BUILD_FAILED_PATH);
  const hasDoneMarker = fs.existsSync(APK_BUILD_DONE_PATH);
  let logText = '';
  if (fs.existsSync(APK_BUILD_LOG_PATH)) {
    try {
      logText = fs.readFileSync(APK_BUILD_LOG_PATH, 'utf-8');
    } catch {
      logText = '';
    }
  }
  if (!hasFailedMarker && !hasDoneMarker && logText && !logText.includes('BUILD FAILED') && !logText.includes('FAILURE:')) {
    return {
      building: true,
      error: 'Gradle APK build is currently in progress. Please wait a moment and refresh.',
    };
  }
  if (logText) {
    const failureIdx = logText.lastIndexOf('FAILURE:');
    if (failureIdx !== -1) {
      const snippet = logText.slice(failureIdx).split('\n').slice(0, 14).join('\n').trim();
      return { building: false, error: snippet };
    }
    const lines = logText
      .split('\n')
      .map((l) => l.trimEnd())
      .filter((l) => l.trim().length > 0 && !l.includes('\r'));
    const tail = lines.slice(-15).join('\n').trim();
    if (tail) {
      return { building: false, error: tail };
    }
  }
  return {
    building: false,
    error: 'Real Android APK has not been generated yet (app-debug.apk missing).',
  };
}

async function getApkStatusPayload(): Promise<{
  available: boolean;
  building?: boolean;
  fileName?: string;
  sizeBytes?: number;
  builtAtMillis?: number;
  versionName?: string;
  error?: string;
  filePath?: string;
}> {
  const candidates = [APK_OUTPUT_PATH, APK_PERSISTED_PATH];
  for (const candidate of candidates) {
    if (!fs.existsSync(candidate)) continue;
    const inspection = await inspectRealApkFile(candidate);
    if (inspection.valid) {
      if (candidate === APK_OUTPUT_PATH) {
        try {
          if (!fs.existsSync(APK_DATA_DIR)) {
            fs.mkdirSync(APK_DATA_DIR, { recursive: true });
          }
          const persistedExists = fs.existsSync(APK_PERSISTED_PATH);
          const persistedStat = persistedExists ? fs.statSync(APK_PERSISTED_PATH) : null;
          if (!persistedStat || persistedStat.mtimeMs < inspection.mtimeMs || persistedStat.size !== inspection.sizeBytes) {
            fs.copyFileSync(APK_OUTPUT_PATH, APK_PERSISTED_PATH);
          }
        } catch {
          // Serve from APK_OUTPUT_PATH directly
        }
      }
      return {
        available: true,
        fileName: 'baki-khata.apk',
        sizeBytes: inspection.sizeBytes,
        builtAtMillis: Math.round(inspection.mtimeMs),
        versionName: '2.0.0',
        filePath: candidate,
      };
    }
    return {
      available: false,
      building: false,
      error: inspection.reason || 'Generated APK failed package verification.',
    };
  }

  const buildInfo = readActualApkBuildError();
  return {
    available: false,
    building: buildInfo.building,
    error: buildInfo.error,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.use((req, res, next) => {
    if (req.path === '/sw.js' || req.path === '/' || req.path.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timezone: 'Asia/Dhaka' });
  });

  app.post('/api/auth/register', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const businessNameInput = typeof body?.businessName === 'string' ? body.businessName.trim() : '';
    const shopPhotoUrl = typeof body?.shopPhotoUrl === 'string' ? body.shopPhotoUrl.trim().slice(0, 2000) : '';
    const authMode = body?.authMode === 'CODE_ONLY' ? 'CODE_ONLY' : 'PIN';

    if (!name || name.length > 100) {
      res.status(400).json({ error: 'নাম দেওয়া আবশ্যক (সর্বোচ্চ ১০০ অক্ষর)' });
      return;
    }

    const phoneCheck = validateBangladeshPhone(body?.phone);
    if (!phoneCheck.ok) {
      res.status(400).json({ error: phoneCheck.error });
      return;
    }

    let pinSecret: string;
    let hasPin = true;
    if (authMode === 'CODE_ONLY') {
      pinSecret = crypto.randomBytes(16).toString('hex');
      hasPin = false;
    } else {
      const pinCheck = validatePin(body?.pin);
      if (!pinCheck.ok) {
        res.status(400).json({ error: pinCheck.error });
        return;
      }

      const confirmPin = normalizeDigits(body?.confirmPin);
      if (pinCheck.pin !== confirmPin) {
        res.status(400).json({ error: 'দুটি পিন একরকম হয়নি! আবার যাচাই করুন।' });
        return;
      }
      pinSecret = pinCheck.pin;
    }

    const store = loadStore();
    if (store.accounts[phoneCheck.phone]) {
      res.status(409).json({ error: 'এই মোবাইল নম্বর দিয়ে আগেই একটি অ্যাকাউন্ট খোলা হয়েছে। লগইন করুন।' });
      return;
    }

    const now = Date.now();
    const { salt, hash } = hashSecret(pinSecret);
    const { plaintext, hashed } = generateRecoveryCodes();
    const permanentCode = generatePermanentLoginCode();
    const accountId = `acct_${crypto.randomBytes(10).toString('hex')}`;

    const account: AccountRecord = {
      accountId,
      name,
      phone: phoneCheck.phone,
      businessName: businessNameInput || `${name}-এর দোকান`,
      shopPhotoUrl,
      pinSalt: salt,
      pinHash: hash,
      hasPin,
      loginCodeSalt: permanentCode.salt,
      loginCodeHash: permanentCode.hash,
      encryptedLoginCode: permanentCode.encryptedCode,
      recoveryCodes: hashed,
      failedAttempts: 0,
      lockedUntilMillis: 0,
      firebaseUid: null,
      createdAtMillis: now,
      updatedAtMillis: now,
    };

    store.accounts[phoneCheck.phone] = account;
    saveStore(store);

    const token = signSessionToken(account.accountId, account.phone);
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      account: sanitizeAccount(account),
      loginCode: permanentCode.plaintext,
      recoveryCodes: plaintext,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const phoneCheck = validateBangladeshPhone(body?.phone);
    if (!phoneCheck.ok) {
      res.status(400).json({ error: phoneCheck.error });
      return;
    }

    const pinCheck = validatePin(body?.pin);
    if (!pinCheck.ok) {
      res.status(400).json({ error: pinCheck.error });
      return;
    }

    const store = loadStore();
    const account = store.accounts[phoneCheck.phone];
    if (!account) {
      res.status(401).json({ error: 'ভুল মোবাইল নম্বর অথবা ৪ ডিজিটের পিন!' });
      return;
    }

    const now = Date.now();
    if (account.lockedUntilMillis > now) {
      const waitSec = Math.ceil((account.lockedUntilMillis - now) / 1000);
      const waitMin = Math.ceil(waitSec / 60);
      res.status(429).json({
        error: `একাধিকবার ভুল পিন দেওয়ায় অ্যাকাউন্ট সাময়িকভাবে লক করা হয়েছে। অনুগ্রহ করে ${waitMin} মিনিট পর চেষ্টা করুন।`,
        lockedUntilMillis: account.lockedUntilMillis,
      });
      return;
    }

    const valid = verifySecret(pinCheck.pin, account.pinSalt, account.pinHash);
    if (!valid) {
      account.failedAttempts = (account.failedAttempts || 0) + 1;
      if (account.failedAttempts >= MAX_FAILED_ATTEMPTS) {
        account.lockedUntilMillis = now + LOCKOUT_MS;
        account.failedAttempts = 0;
        saveStore(store);
        res.status(429).json({
          error: '৫ বার ভুল পিন দেওয়ায় নিরাপত্তা লক চালু হয়েছে। ৫ মিনিট পর আবার চেষ্টা করুন।',
          lockedUntilMillis: account.lockedUntilMillis,
        });
        return;
      }
      saveStore(store);
      const left = MAX_FAILED_ATTEMPTS - account.failedAttempts;
      res.status(401).json({ error: `ভুল পিন! আর ${left} বার সুযোগ আছে।` });
      return;
    }

    ensureRecoverableCodes(account);
    account.failedAttempts = 0;
    account.lockedUntilMillis = 0;
    account.updatedAtMillis = now;
    saveStore(store);

    const token = signSessionToken(account.accountId, account.phone);
    setSessionCookie(req, res, token);
    res.json({ token, account: sanitizeAccount(account) });
  });

  app.post('/api/auth/login-with-code', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const rawCode = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!rawCode) {
      res.status(400).json({ error: 'লগইন কোড দিন (যেমন: BK-XXXX-XXXX)' });
      return;
    }

    const store = loadStore();
    const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    let candidateAccounts: AccountRecord[] = [];

    if (rawPhone) {
      const phoneCheck = validateBangladeshPhone(rawPhone);
      if (!phoneCheck.ok) {
        res.status(400).json({ error: phoneCheck.error });
        return;
      }
      const acct = store.accounts[phoneCheck.phone];
      if (!acct) {
        res.status(401).json({ error: 'এই মোবাইল নম্বরে কোনো অ্যাকাউন্ট পাওয়া যায়নি।' });
        return;
      }
      candidateAccounts = [acct];
    } else {
      candidateAccounts = Object.values(store.accounts);
    }

    const now = Date.now();
    let matchedAccount: AccountRecord | null = null;

    for (const acc of candidateAccounts) {
      ensureRecoverableCodes(acc);
      if (acc.lockedUntilMillis > now) {
        if (rawPhone) {
          const waitMin = Math.ceil(Math.ceil((acc.lockedUntilMillis - now) / 1000) / 60);
          res.status(429).json({
            error: `একাধিকবার ভুল চেষ্টার কারণে অ্যাকাউন্ট সাময়িকভাবে লক আছে। ${waitMin} মিনিট পর চেষ্টা করুন।`,
            lockedUntilMillis: acc.lockedUntilMillis,
          });
          return;
        }
        continue;
      }

      const matchesLoginCode = Boolean(
        acc.loginCodeSalt &&
          acc.loginCodeHash &&
          verifySecret(rawCode, acc.loginCodeSalt, acc.loginCodeHash)
      );
      const matchesRecovery = acc.recoveryCodes.some(
        (rc) => !rc.used && verifySecret(rawCode, rc.salt, rc.hash)
      );

      if (matchesLoginCode || matchesRecovery) {
        matchedAccount = acc;
        break;
      }
    }

    if (!matchedAccount) {
      if (rawPhone && candidateAccounts[0]) {
        const acc = candidateAccounts[0];
        acc.failedAttempts = (acc.failedAttempts || 0) + 1;
        if (acc.failedAttempts >= MAX_FAILED_ATTEMPTS) {
          acc.lockedUntilMillis = now + LOCKOUT_MS;
          acc.failedAttempts = 0;
          saveStore(store);
          res.status(429).json({
            error: '৫ বার ভুল কোড দেওয়ায় নিরাপত্তা লক চালু হয়েছে। ৫ মিনিট পর আবার চেষ্টা করুন।',
            lockedUntilMillis: acc.lockedUntilMillis,
          });
          return;
        }
        saveStore(store);
        const left = MAX_FAILED_ATTEMPTS - acc.failedAttempts;
        res.status(401).json({ error: `ভুল লগইন কোড! আর ${left} বার সুযোগ আছে।` });
        return;
      }
      res.status(401).json({ error: 'সঠিক লগইন কোড পাওয়া যায়নি! কোডটি যাচাই করে আবার দিন।' });
      return;
    }

    ensureRecoverableCodes(matchedAccount);
    matchedAccount.failedAttempts = 0;
    matchedAccount.lockedUntilMillis = 0;
    matchedAccount.updatedAtMillis = now;
    saveStore(store);

    const token = signSessionToken(matchedAccount.accountId, matchedAccount.phone);
    setSessionCookie(req, res, token);
    res.json({ token, account: sanitizeAccount(matchedAccount) });
  });

  app.post('/api/auth/recover-pin', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const phoneCheck = validateBangladeshPhone(body?.phone);
    if (!phoneCheck.ok) {
      res.status(400).json({ error: phoneCheck.error });
      return;
    }
    const codeInput = typeof body?.recoveryCode === 'string' ? body.recoveryCode.trim().toUpperCase() : '';
    if (!codeInput) {
      res.status(400).json({ error: 'রিকভারি কোড দিন' });
      return;
    }
    const pinCheck = validatePin(body?.newPin);
    if (!pinCheck.ok) {
      res.status(400).json({ error: pinCheck.error });
      return;
    }
    const confirmPin = normalizeDigits(body?.confirmPin);
    if (pinCheck.pin !== confirmPin) {
      res.status(400).json({ error: 'নতুন পিন ও নিশ্চিত পিন একরকম নয়!' });
      return;
    }

    const store = loadStore();
    const account = store.accounts[phoneCheck.phone];
    if (!account) {
      res.status(404).json({ error: 'এই মোবাইল নম্বরে কোনো অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }

    const matchedCode = account.recoveryCodes.find(
      (rc) => !rc.used && verifySecret(codeInput, rc.salt, rc.hash)
    );
    if (!matchedCode) {
      res.status(401).json({ error: 'রিকভারি কোডটি সঠিক নয় বা আগেই ব্যবহৃত হয়েছে।' });
      return;
    }

    matchedCode.used = true;
    const { salt, hash } = hashSecret(pinCheck.pin);
    account.pinSalt = salt;
    account.pinHash = hash;
    account.hasPin = true;
    account.failedAttempts = 0;
    account.lockedUntilMillis = 0;
    account.updatedAtMillis = Date.now();
    saveStore(store);

    const token = signSessionToken(account.accountId, account.phone);
    setSessionCookie(req, res, token);
    res.json({
      token,
      account: sanitizeAccount(account),
      message: 'পিন সফলভাবে পুনরুদ্ধার করা হয়েছে!',
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser: { sub: string; phone: string } }).authUser;
    const store = loadStore();
    const account = store.accounts[authUser.phone];
    if (!account || account.accountId !== authUser.sub) {
      clearSessionCookie(req, res);
      res.status(401).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }
    if (ensureRecoverableCodes(account)) {
      saveStore(store);
    }
    const refreshedToken = signSessionToken(account.accountId, account.phone);
    setSessionCookie(req, res, refreshedToken);
    res.json({ token: refreshedToken, account: sanitizeAccount(account) });
  });

  app.post('/api/auth/change-pin', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser: { sub: string; phone: string } }).authUser;
    const body = req.body as Record<string, unknown>;
    const newCheck = validatePin(body?.newPin);
    if (!newCheck.ok) {
      res.status(400).json({ error: newCheck.error });
      return;
    }
    const confirmPin = normalizeDigits(body?.confirmPin);
    if (newCheck.pin !== confirmPin) {
      res.status(400).json({ error: 'নতুন পিন ও নিশ্চিত পিন একরকম নয়!' });
      return;
    }

    const store = loadStore();
    const account = store.accounts[authUser.phone];
    if (!account || account.accountId !== authUser.sub) {
      res.status(404).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }

    if (account.hasPin !== false) {
      const currentCheck = validatePin(body?.currentPin);
      if (!currentCheck.ok) {
        res.status(400).json({ error: 'বর্তমান পিন ৪ ডিজিটের হতে হবে।' });
        return;
      }
      if (!verifySecret(currentCheck.pin, account.pinSalt, account.pinHash)) {
        res.status(401).json({ error: 'বর্তমান পিন সঠিক নয়!' });
        return;
      }
    }

    const { salt, hash } = hashSecret(newCheck.pin);
    account.pinSalt = salt;
    account.pinHash = hash;
    account.hasPin = true;
    account.updatedAtMillis = Date.now();
    saveStore(store);
    res.json({ ok: true, account: sanitizeAccount(account), message: 'পিন সফলভাবে সেট/পরিবর্তন হয়েছে।' });
  });

  app.post('/api/auth/regenerate-login-code', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser: { sub: string; phone: string } }).authUser;
    const store = loadStore();
    const account = store.accounts[authUser.phone];
    if (!account || account.accountId !== authUser.sub) {
      res.status(404).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }
    const generated = generatePermanentLoginCode();
    account.loginCodeSalt = generated.salt;
    account.loginCodeHash = generated.hash;
    account.encryptedLoginCode = generated.encryptedCode;
    account.updatedAtMillis = Date.now();
    saveStore(store);
    res.json({ loginCode: generated.plaintext, account: sanitizeAccount(account) });
  });

  app.post('/api/auth/regenerate-recovery-codes', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser: { sub: string; phone: string } }).authUser;
    const store = loadStore();
    const account = store.accounts[authUser.phone];
    if (!account || account.accountId !== authUser.sub) {
      res.status(404).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }
    const { plaintext, hashed } = generateRecoveryCodes();
    account.recoveryCodes = hashed;
    account.updatedAtMillis = Date.now();
    saveStore(store);
    res.json({ recoveryCodes: plaintext, account: sanitizeAccount(account) });
  });

  app.post('/api/auth/update-profile', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser: { sub: string; phone: string } }).authUser;
    const body = req.body as Record<string, unknown>;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const businessName = typeof body?.businessName === 'string' ? body.businessName.trim() : '';
    const shopPhotoUrl = typeof body?.shopPhotoUrl === 'string' ? body.shopPhotoUrl.trim().slice(0, 2000) : undefined;

    if (!name || name.length > 100 || !businessName || businessName.length > 120) {
      res.status(400).json({ error: 'সঠিক নাম এবং দোকানের নাম দিন।' });
      return;
    }

    const store = loadStore();
    const account = store.accounts[authUser.phone];
    if (!account || account.accountId !== authUser.sub) {
      res.status(404).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }
    account.name = name;
    account.businessName = businessName;
    if (shopPhotoUrl !== undefined) account.shopPhotoUrl = shopPhotoUrl;
    account.updatedAtMillis = Date.now();
    saveStore(store);
    res.json({ account: sanitizeAccount(account) });
  });

  app.get('/api/ledger/snapshot', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser: { sub: string; phone: string } }).authUser;
    const store = loadStore();
    const account = store.accounts[authUser.phone];
    if (!account || account.accountId !== authUser.sub) {
      res.status(404).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }
    try {
      const snapshot = loadLedgerSnapshot(account.accountId);
      res.json({ snapshot });
    } catch {
      res.status(500).json({ error: 'তথ্য লোড করা যায়নি।' });
    }
  });

  app.post('/api/ledger/sync', requireAuth, (req, res) => {
    const authUser = (req as express.Request & { authUser: { sub: string; phone: string } }).authUser;
    const store = loadStore();
    const account = store.accounts[authUser.phone];
    if (!account || account.accountId !== authUser.sub) {
      res.status(404).json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি।' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'সঠিক ডেটা পাওয়া যায়নি।' });
      return;
    }

    try {
      const existing = loadLedgerSnapshot(account.accountId);
      const incomingTombstones = sanitizeTombstones(body.tombstones);
      const mergedTombstones = mergeTombstones(existing.tombstones, incomingTombstones);
      const tombstoneMap = new Map(mergedTombstones.map((t) => [t.id, t.deletedAtMillis]));

      const incomingCustomers = sanitizeEntityArray(body.customers);
      const incomingDues = sanitizeEntityArray(body.dueEntries);
      const incomingTransactions = sanitizeEntityArray(body.transactions);
      const incomingAllocations = sanitizeEntityArray(body.allocations);
      const incomingAudit = sanitizeEntityArray(body.auditHistory, 400);

      const mergedCustomers = mergeRecordsLww(existing.customers, incomingCustomers, tombstoneMap, false);
      const mergedDues = mergeRecordsLww(existing.dueEntries, incomingDues, tombstoneMap, false);
      const mergedTxs = mergeRecordsLww(existing.transactions, incomingTransactions, tombstoneMap, true);

      const allocMap = new Map<string, SyncEntityRecord>();
      for (const a of existing.allocations) allocMap.set(a.id, a);
      for (const a of incomingAllocations) allocMap.set(a.id, a);

      const auditMap = new Map<string, SyncEntityRecord>();
      for (const item of [...existing.auditHistory, ...incomingAudit]) {
        auditMap.set(item.id, item);
      }
      const mergedAudit = Array.from(auditMap.values())
        .sort((a, b) => Number(b.createdAtMillis ?? 0) - Number(a.createdAtMillis ?? 0))
        .slice(0, 200);

      const incomingSettings = body.settings && typeof body.settings === 'object'
        ? (body.settings as Record<string, unknown>)
        : null;
      const incomingSettingsUpdatedAt = Number(body.settingsUpdatedAtMillis ?? 0);
      let nextSettings = existing.settings;
      let nextSettingsUpdatedAt = existing.settingsUpdatedAtMillis;
      if (incomingSettings && (!existing.settings || incomingSettingsUpdatedAt >= existing.settingsUpdatedAtMillis)) {
        nextSettings = incomingSettings;
        nextSettingsUpdatedAt = Number.isFinite(incomingSettingsUpdatedAt) && incomingSettingsUpdatedAt > 0
          ? incomingSettingsUpdatedAt
          : Date.now();
      }

      const now = Date.now();
      const mergedSnapshot: LedgerSnapshotPayload = {
        customers: mergedCustomers,
        dueEntries: mergedDues,
        transactions: mergedTxs,
        allocations: Array.from(allocMap.values()),
        auditHistory: mergedAudit,
        tombstones: mergedTombstones,
        settings: nextSettings,
        settingsUpdatedAtMillis: nextSettingsUpdatedAt,
        syncedAtMillis: now,
      };

      saveLedgerSnapshot(account.accountId, mergedSnapshot);
      res.json({ snapshot: mergedSnapshot });
    } catch {
      res.status(500).json({ error: 'তথ্য সিঙ্ক করা যায়নি।' });
    }
  });

  app.get('/api/apk-status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const status = await getApkStatusPayload();
    if (!status.available) {
      res.json({
        available: false,
        building: Boolean(status.building),
        error: status.error,
      });
      return;
    }
    res.json({
      available: true,
      fileName: status.fileName,
      sizeBytes: status.sizeBytes,
      builtAtMillis: status.builtAtMillis,
      versionName: status.versionName,
    });
  });

  app.get('/api/download-apk', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const status = await getApkStatusPayload();
    if (!status.available || !status.filePath) {
      res.status(status.building ? 503 : 404).json({
        error: status.error || 'Real Android APK is not available.',
      });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="baki-khata.apk"');
    if (status.sizeBytes) {
      res.setHeader('Content-Length', String(status.sizeBytes));
    }
    res.sendFile(status.filePath);
  });

  app.get('/api/app-source.zip', async (_req, res) => {
    try {
      const zip = new JSZip();
      collectAppSourceRecursively(ROOT_DIR, ROOT_DIR, zip);
      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="baki-khata-app.zip"');
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Failed to package full application ZIP.' });
    }
  });

  app.get('/api/android-project.zip', async (_req, res) => {
    if (!fs.existsSync(ANDROID_PROJECT_DIR)) {
      res.status(404).json({ error: 'Android project source directory not found.' });
      return;
    }
    try {
      const zip = new JSZip();
      collectFilesRecursively(ANDROID_PROJECT_DIR, ANDROID_PROJECT_DIR, zip);
      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="baki-khata-android-project.zip"');
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Failed to package Android project ZIP.' });
    }
  });

  if (process.env.NODE_ENV === 'production' && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Baki Khata server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
