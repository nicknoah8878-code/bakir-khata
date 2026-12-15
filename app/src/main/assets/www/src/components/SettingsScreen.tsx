import React, { useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  Cloud,
  Copy,
  Download,
  FolderArchive,
  HardDrive,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  getNotificationPermission,
  requestNotificationPermission,
  showAppNotification,
} from '../utils/notifications';
import { enToBnDigits } from '../utils/numbers';
import { AppRoute } from './HomeScreen';
import { DownloadApkWidget } from './DownloadApkWidget';

interface SettingsScreenProps {
  onNavigate: (route: AppRoute) => void;
}

type SettingsTab = 'account' | 'app' | 'notifications' | 'data';

export function SettingsScreen({ onNavigate }: SettingsScreenProps) {
  const {
    account,
    settings,
    syncStatus,
    updateProfile,
    changePin,
    regenerateLoginCode,
    regenerateRecoveryCodes,
    updateSettings,
    syncNow,
    lockNow,
    logout,
  } = useLedger();

  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<SettingsTab>('account');

  const [name, setName] = useState(account?.name || '');
  const [businessName, setBusinessName] = useState(account?.businessName || '');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinErr, setPinErr] = useState('');

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);

  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());
  const [notifTestMsg, setNotifTestMsg] = useState('');

  const [syncMessage, setSyncMessage] = useState('');
  const [installMsg, setInstallMsg] = useState('');

  const reminderHour = Number.isFinite(settings.reminderHour) ? settings.reminderHour : 9;
  const reminderMinute = Number.isFinite(settings.reminderMinute) ? settings.reminderMinute : 0;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    const res = await updateProfile({ name, businessName });
    if (res.ok) setProfileMsg('প্রোফাইল তথ্য সংরক্ষিত হয়েছে!');
    else setProfileErr(res.error || 'আপডেট ব্যর্থ হয়েছে');
  };

  const handleChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg('');
    setPinErr('');
    const res = await changePin({ currentPin, newPin, confirmPin });
    if (res.ok) {
      setPinMsg('পিন সফলভাবে পরিবর্তন/সেট হয়েছে!');
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
    } else {
      setPinErr(res.error || 'পিন পরিবর্তন ব্যর্থ হয়েছে');
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore
    }
  };

  const handleRequestNotif = async () => {
    const res = await requestNotificationPermission();
    setNotifPerm(res);
    if (res === 'granted') {
      updateSettings({ notificationsEnabled: true });
      await showAppNotification('বাকির খাতা', 'নোটিফিকেশন সফলভাবে চালু হয়েছে!');
      setNotifTestMsg('নোটিফিকেশন অনুমতি পাওয়া গেছে।');
    } else {
      setNotifTestMsg('ব্রাউজার থেকে নোটিফিকেশন অনুমতি ব্লক করা আছে।');
    }
  };

  const handleTestNotification = async () => {
    const ok = await showAppNotification(
      'বাকির খাতা · পরীক্ষামূলক নোটিফিকেশন',
      'আপনার বকেয়া ও দৈনিক রিমাইন্ডার সঠিকভাবে কাজ করছে!'
    );
    setNotifTestMsg(
      ok
        ? 'টেস্ট নোটিফিকেশন পাঠানো হয়েছে!'
        : 'নোটিফিকেশন পাঠাতে প্রথমে অনুমতি দিন।'
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#164273] dark:text-sky-400" />
            <span>সেটিংস</span>
          </h2>
          <p className="text-xs text-slate-500">অ্যাকাউন্ট, লগইন কোড, নোটিফিকেশন ও অ্যাপ নিয়ন্ত্রণ</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={lockNow}
            className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>লক</span>
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-[38px] px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>লগআউট</span>
          </button>
        </div>
      </div>

      {/* Organized 4-Tab Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
        {[
          { id: 'account', label: 'প্রোফাইল ও নিরাপত্তা' },
          { id: 'app', label: 'অ্যাপ ও থিম' },
          { id: 'notifications', label: 'নোটিফিকেশন' },
          { id: 'data', label: 'সিঙ্ক ও ডেটা' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as SettingsTab)}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition-colors ${
              activeTab === t.id
                ? 'bg-[#164273] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'account' && (
        <div className="space-y-4">
          {/* Permanent Login Code Card */}
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200 font-bold text-sm">
                <KeyRound className="w-4 h-4" />
                <span>স্থায়ী লগইন কোড (পিনের বদলে ব্যবহারযোগ্য)</span>
              </div>
              <button
                type="button"
                disabled={codeBusy}
                onClick={async () => {
                  setCodeBusy(true);
                  await regenerateLoginCode();
                  setCodeBusy(false);
                }}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${codeBusy ? 'animate-spin' : ''}`} />
                <span>নতুন কোড</span>
              </button>
            </div>
            <p className="text-xs text-emerald-800 dark:text-emerald-300">
              পিন ছাড়াই যেকোনো সময় এই কোড দিয়ে লগইন করলে আপনার সব হিসাব ও কাস্টমার তথ্য অক্ষুণ্ণ থাকবে।
            </p>
            <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl px-4 py-3">
              <span className="font-mono-num text-base font-bold tracking-wider">
                {account?.loginCode || 'BK-XXXX-XXXX'}
              </span>
              {account?.loginCode && (
                <button
                  type="button"
                  onClick={() => void handleCopy(account.loginCode!, 'LOGIN_CODE')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                >
                  {copiedKey === 'LOGIN_CODE' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'LOGIN_CODE' ? 'কপি হয়েছে' : 'কপি'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Profile Form */}
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3.5"
          >
            <h3 className="text-sm font-bold flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-[#164273]" />
              <span>প্রোফাইল তথ্য</span>
            </h3>
            {profileMsg && <p className="text-xs text-emerald-600 font-medium">{profileMsg}</p>}
            {profileErr && <p className="text-xs text-rose-600 font-medium">{profileErr}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">নাম</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">দোকানের নাম</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-[#164273] hover:bg-[#1B4E8A] text-white text-xs font-bold"
            >
              প্রোফাইল সংরক্ষণ
            </button>
          </form>

          {/* PIN Setup / Change */}
          <form
            onSubmit={(e) => void handleChangePin(e)}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3.5"
          >
            <h3 className="text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#164273]" />
              <span>{account?.hasPin === false ? 'নতুন ৪ ডিজিটের পিন সেট করুন' : 'পিন পরিবর্তন করুন'}</span>
            </h3>
            {pinMsg && <p className="text-xs text-emerald-600 font-medium">{pinMsg}</p>}
            {pinErr && <p className="text-xs text-rose-600 font-medium">{pinErr}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {account?.hasPin !== false && (
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                  placeholder="বর্তমান পিন"
                  className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num text-sm"
                  required
                />
              )}
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="নতুন ৪ ডিজিট পিন"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num text-sm"
                required
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="পিন নিশ্চিত করুন"
                className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num text-sm"
                required
              />
            </div>
            <button
              type="submit"
              className="min-h-[42px] px-5 rounded-xl bg-slate-900 dark:bg-sky-700 text-white text-xs font-bold"
            >
              পিন সংরক্ষণ করুন
            </button>
          </form>

          {/* Saved Recovery Codes */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">সংরক্ষিত রিকভারি কোড ({enToBnDigits(account?.savedRecoveryCodes?.length || 0)})</h3>
              <button
                type="button"
                onClick={() => void regenerateRecoveryCodes()}
                className="text-xs font-semibold text-[#164273] dark:text-sky-400 hover:underline"
              >
                নতুন সেট তৈরি করুন
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono-num text-xs">
              {(account?.savedRecoveryCodes || []).map((rc) => (
                <button
                  key={rc}
                  type="button"
                  onClick={() => void handleCopy(rc, rc)}
                  className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 flex items-center justify-between"
                >
                  <span>{rc}</span>
                  {copiedKey === rc ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'app' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4">
            <h3 className="text-sm font-bold">থিম ও ভাষা</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'light' })}
                className={`min-h-[44px] rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                  settings.theme === 'light'
                    ? 'border-[#164273] bg-sky-50 text-[#164273]'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>হালকা মোড</span>
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'dark' })}
                className={`min-h-[44px] rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                  settings.theme === 'dark'
                    ? 'border-sky-500 bg-sky-950/40 text-sky-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>ডার্ক মোড</span>
              </button>
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer">
              <div>
                <div className="text-xs font-bold">অ্যাপ খোলার সময় লক চালু রাখুন</div>
                <div className="text-[11px] text-slate-500">পিন বা স্থায়ী কোড ছাড়া প্রবেশ করা যাবে না</div>
              </div>
              <input
                type="checkbox"
                checked={settings.pinLockEnabled}
                onChange={(e) => updateSettings({ pinLockEnabled: e.target.checked })}
                className="w-5 h-5 accent-[#164273]"
              />
            </label>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-emerald-600" />
              <span>PWA ইনস্টল</span>
            </h3>
            {isInstalled ? (
              <p className="text-xs text-emerald-600 font-medium">অ্যাপটি ইতোমধ্যে ইনস্টল করা হয়েছে।</p>
            ) : canInstall ? (
              <button
                type="button"
                onClick={async () => {
                  const res = await promptInstall();
                  setInstallMsg(res === 'accepted' ? 'ইনস্টল সম্পন্ন হয়েছে!' : 'ইনস্টল বাতিল হয়েছে');
                }}
                className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                হোম স্ক্রিনে ইনস্টল করুন
              </button>
            ) : (
              <p className="text-xs text-slate-500">ব্রাউজার মেনু থেকে "Add to Home Screen" ব্যবহার করেও ইনস্টল করতে পারবেন।</p>
            )}
            {installMsg && <p className="text-xs text-emerald-600">{installMsg}</p>}
          </div>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-amber-600" />
              <div>
                <h3 className="text-sm font-bold">দৈনিক রিমাইন্ডার নোটিফিকেশন</h3>
                <p className="text-[11px] text-slate-500">
                  বর্তমান অনুমতি: {notifPerm === 'granted' ? 'অনুমোদিত' : notifPerm === 'denied' ? 'ব্লক' : 'অপেক্ষমাণ'}
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.notificationsEnabled}
              onChange={(e) => updateSettings({ notificationsEnabled: e.target.checked })}
              className="w-5 h-5 accent-[#164273]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">দৈনিক রিমাইন্ডারের সময় (ঢাকা)</label>
              <input
                type="time"
                value={`${String(reminderHour).padStart(2, '0')}:${String(reminderMinute).padStart(2, '0')}`}
                onChange={(e) => {
                  const [hh, mm] = e.target.value.split(':').map(Number);
                  if (Number.isFinite(hh) && Number.isFinite(mm)) {
                    updateSettings({ reminderHour: hh, reminderMinute: mm });
                  }
                }}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {notifPerm !== 'granted' && (
              <button
                type="button"
                onClick={() => void handleRequestNotif()}
                className="min-h-[40px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <BellRing className="w-4 h-4" />
                <span>অনুমতি দিন</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleTestNotification()}
              className="min-h-[40px] px-4 rounded-xl bg-[#164273] hover:bg-[#1B4E8A] text-white text-xs font-bold"
            >
              টেস্ট নোটিফিকেশন পাঠান
            </button>
          </div>
          {notifTestMsg && <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">{notifTestMsg}</p>}
        </div>
      )}

      {activeTab === 'data' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Cloud className="w-5 h-5 text-[#164273] dark:text-sky-400" />
                <div>
                  <h3 className="text-sm font-bold">ক্লাউড সিঙ্ক ও সংরক্ষণ</h3>
                  <p className="text-[11px] text-slate-500">
                    অবস্থা: {syncStatus === 'syncing' ? 'সিঙ্ক হচ্ছে...' : syncStatus === 'offline' ? 'অফলাইন' : 'সংযুক্ত'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await syncNow();
                  setSyncMessage(ok ? 'সব তথ্য সফলভাবে সিঙ্ক হয়েছে!' : 'সিঙ্ক করতে ইন্টারনেট যাচাই করুন।');
                }}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#164273] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                <span>এখনই সিঙ্ক করুন</span>
              </button>
            </div>
            {syncMessage && (
              <p className="text-xs text-[#164273] dark:text-sky-300 font-medium">{syncMessage}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('backup')}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 rounded-2xl p-5 text-left transition-colors"
            >
              <HardDrive className="w-5 h-5 text-emerald-700 dark:text-emerald-400 mb-2" />
              <div className="text-sm font-bold text-slate-900 dark:text-white">ম্যানুয়াল ব্যাকআপ ও পুনরুদ্ধার</div>
              <div className="text-xs text-slate-500 mt-0.5">JSON ফাইল ডাউনলোড ও রিস্টোর করুন</div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('trash')}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-500 rounded-2xl p-5 text-left transition-colors"
            >
              <Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-400 mb-2" />
              <div className="text-sm font-bold text-slate-900 dark:text-white">ট্র্যাশ ও অডিট হিস্ট্রি</div>
              <div className="text-xs text-slate-500 mt-0.5">বাতিল করা লেনদেন বা কাস্টমার ফিরিয়ে আনুন</div>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <FolderArchive className="w-5 h-5 text-[#164273] dark:text-sky-400 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">অ্যাপ ও প্রজেক্ট ZIP ডাউনলোড</h3>
                <p className="text-[11px] text-slate-500">
                  সংশোধিত সম্পূর্ণ ওয়েব/সার্ভার অ্যাপ অথবা Android প্রজেক্টের ZIP ফাইল ডাউনলোড করুন
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href="/api/app-source.zip"
                download="baki-khata-app.zip"
                className="min-h-[40px] px-4 rounded-xl bg-[#164273] hover:bg-[#1B4E8A] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>সম্পূর্ণ অ্যাপ ZIP ডাউনলোড</span>
              </a>
              <a
                href="/api/android-project.zip"
                download="baki-khata-android-project.zip"
                className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#164273] text-slate-800 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Android প্রজেক্ট ZIP</span>
              </a>
            </div>
          </div>

          <DownloadApkWidget variant="card" />
        </div>
      )}
    </div>
  );
}
