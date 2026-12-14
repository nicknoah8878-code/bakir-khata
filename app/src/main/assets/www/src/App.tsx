import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellRing,
  Check,
  Copy,
  HardDrive,
  History,
  Home,
  KeyRound,
  Lock,
  Receipt,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { LedgerProvider, useLedger } from './context/LedgerContext';
import { CustomerFilter, LedgerTransaction, ReminderCategory } from './types/ledger';
import { AuthScreen } from './components/AuthScreen';
import { CalculatorModal } from './components/CalculatorModal';
import { CashbookScreen } from './components/CashbookScreen';
import { CustomerProfileScreen } from './components/CustomerProfileScreen';
import { CustomersScreen } from './components/CustomersScreen';
import { DownloadApkWidget } from './components/DownloadApkWidget';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryAndReportsScreen } from './components/HistoryAndReportsScreen';
import { AppRoute, HomeScreen } from './components/HomeScreen';
import { LedgerFormModal, LedgerFormState } from './components/LedgerFormModal';
import { ReceiptModal } from './components/ReceiptModal';
import { RemindersScreen } from './components/RemindersScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { TrashAndBackupScreen } from './components/TrashAndBackupScreen';
import { currentDhakaTimeHHmm } from './utils/dhaka';
import { getNotificationPermission, showAppNotification } from './utils/notifications';
import { enToBnDigits } from './utils/numbers';

function UnlockPinGate() {
  const { account, unlockWithPin, unlockWithCode, logout } = useLedger();
  const [mode, setMode] = useState<'pin' | 'code'>(account?.hasPin === false ? 'code' : 'pin');
  const [pin, setPin] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    const res = mode === 'code' ? await unlockWithCode(code.trim().toUpperCase()) : await unlockWithPin(pin);
    setBusy(false);
    if (!res.ok) setErr(res.error ?? 'তথ্য সঠিক নয়! আবার চেষ্টা করুন');
  };

  return (
    <div className="min-h-screen bg-[#EEF3F8] dark:bg-[#0B1114] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 text-center space-y-4 shadow-md">
        <div className="w-14 h-14 rounded-2xl bg-sky-50 dark:bg-sky-950/40 text-[#164273] dark:text-sky-300 flex items-center justify-center mx-auto">
          {mode === 'code' ? <KeyRound className="w-7 h-7 text-emerald-600" /> : <Lock className="w-7 h-7" />}
        </div>
        <div>
          <h2 className="text-lg font-bold">বাকির খাতা আনলক করুন</h2>
          <p className="text-xs text-slate-500 mt-1">{account?.businessName}</p>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => { setMode('pin'); setErr(''); }}
            className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
              mode === 'pin' ? 'bg-white dark:bg-slate-900 text-[#164273] dark:text-sky-300 shadow-xs' : 'text-slate-500'
            }`}
          >
            পিন দিয়ে
          </button>
          <button
            type="button"
            onClick={() => { setMode('code'); setErr(''); }}
            className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
              mode === 'code' ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs' : 'text-slate-500'
            }`}
          >
            কোড দিয়ে
          </button>
        </div>

        {err && <p className="text-xs text-red-600 font-medium">{err}</p>}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {mode === 'code' ? (
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="BK-XXXX-XXXX"
              className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center font-mono-num text-base uppercase tracking-wider"
              required
            />
          ) : (
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="৪ ডিজিটের পিন লিখুন"
              className="w-full min-h-[46px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center font-mono-num text-lg tracking-widest"
              required
            />
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] rounded-xl bg-[#164273] hover:bg-[#1B4E8A] text-white text-sm font-semibold"
          >
            {busy ? 'যাচাই হচ্ছে...' : 'আনলক করুন'}
          </button>
        </form>
        <button
          type="button"
          onClick={() => void logout()}
          className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
        >
          অন্য অ্যাকাউন্টে লগইন করুন
        </button>
      </div>
    </div>
  );
}

function BakiKhataShell() {
  const {
    account,
    sessionReady,
    isLocked,
    justRegisteredCodes,
    justRegisteredLoginCode,
    dismissJustRegisteredCodes,
    dashboardMetrics,
    settings,
    todayEpochDay,
  } = useLedger();

  const [route, setRoute] = useState<AppRoute>('home');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [customerFilter, setCustomerFilter] = useState<CustomerFilter>('ALL');
  const [reminderTab, setReminderTab] = useState<ReminderCategory>('ALL');

  const [showCalculator, setShowCalculator] = useState(false);
  const [showNewCustomerModal, setShowNewCustomerModal] = useState(false);
  const [ledgerForm, setLedgerForm] = useState<LedgerFormState | null>(null);
  const [activeReceiptTx, setActiveReceiptTx] = useState<LedgerTransaction | null>(null);
  const [copiedRegKey, setCopiedRegKey] = useState<string | null>(null);
  const [dismissedNotifDay, setDismissedNotifDay] = useState<number>(() => {
    try {
      return Number(localStorage.getItem('bk_dismissed_banner_day') ?? 0);
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (!account || isLocked || !settings.notificationsEnabled) return;
    const dueTotal = dashboardMetrics.overdueCount + dashboardMetrics.dueTodayCount;
    if (dueTotal <= 0) return;

    const checkAndFire = () => {
      if (getNotificationPermission() !== 'granted') return;
      const nowHHmm = currentDhakaTimeHHmm();
      const [h, m] = nowHHmm.split(':').map(Number);
      const nowMins = h * 60 + m;
      const remHour = Number.isFinite(settings.reminderHour) ? settings.reminderHour : 9;
      const remMin = Number.isFinite(settings.reminderMinute) ? settings.reminderMinute : 0;
      const targetMins = remHour * 60 + remMin;
      if (nowMins < targetMins) return;
      try {
        const lastDay = Number(localStorage.getItem('bk_last_notified_day') ?? 0);
        if (lastDay >= todayEpochDay) return;
        localStorage.setItem('bk_last_notified_day', String(todayEpochDay));
      } catch {
        // Ignore
      }
      void showAppNotification(
        'বাকির খাতা তাগাদা',
        `আজ ${enToBnDigits(dueTotal)}টি বকেয়া রিমাইন্ডার বাকি আছে।`
      );
    };

    checkAndFire();
    const id = window.setInterval(checkAndFire, 60000);
    return () => window.clearInterval(id);
  }, [account, isLocked, settings.notificationsEnabled, settings.reminderHour, settings.reminderMinute, dashboardMetrics.overdueCount, dashboardMetrics.dueTodayCount, todayEpochDay]);

  if (!sessionReady) {
    return (
      <div className="min-h-screen bg-[#EEF3F8] dark:bg-[#0B1114] flex items-center justify-center">
        <div className="text-center space-y-3">
          <img
            src="/images/baki_khata_logo.png"
            alt="বাকির খাতা"
            className="w-16 h-16 rounded-2xl mx-auto shadow-md"
          />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">বাকির খাতা লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (!account) {
    return <AuthScreen />;
  }

  if (isLocked) {
    return <UnlockPinGate />;
  }

  const handleNavigate = (
    next: AppRoute,
    options?: {
      customerId?: string;
      customerFilter?: CustomerFilter;
      reminderTab?: 'ALL' | 'OVERDUE';
    }
  ) => {
    if (options?.customerId) setSelectedCustomerId(options.customerId);
    if (options?.customerFilter) setCustomerFilter(options.customerFilter);
    if (options?.reminderTab) setReminderTab(options.reminderTab);
    setRoute(next);
  };

  const totalAlertCount = dashboardMetrics.overdueCount + dashboardMetrics.dueTodayCount;

  const navItems: Array<{ id: AppRoute; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'home', label: 'হোম', icon: <Home className="w-5 h-5" /> },
    { id: 'customers', label: 'কাস্টমার', icon: <Users className="w-5 h-5" /> },
    { id: 'cashbook', label: 'দৈনিক হিসাব', icon: <Wallet className="w-5 h-5" /> },
    { id: 'reminders', label: 'রিমাইন্ডার', icon: <Bell className="w-5 h-5" />, badge: totalAlertCount },
    { id: 'settings', label: 'সেটিংস', icon: <Settings className="w-5 h-5" /> },
  ];

  const desktopSecondaryNav: Array<{ id: AppRoute; label: string; icon: React.ReactNode }> = [
    { id: 'history', label: 'সম্পূর্ণ হিস্ট্রি', icon: <History className="w-4 h-4" /> },
    { id: 'receipts', label: 'পেমেন্ট রসিদ', icon: <Receipt className="w-4 h-4" /> },
    { id: 'reports', label: 'রিপোর্ট ও চার্ট', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'backup', label: 'ব্যাকআপ ও রিস্টোর', icon: <HardDrive className="w-4 h-4" /> },
    { id: 'trash', label: 'ট্র্যাশ ও অডিট', icon: <Trash2 className="w-4 h-4" /> },
  ];

  const showInAppAlertBanner =
    settings.notificationsEnabled &&
    totalAlertCount > 0 &&
    dismissedNotifDay !== todayEpochDay &&
    route !== 'reminders';

  return (
    <div className="min-h-screen bg-[#EEF3F8] dark:bg-[#0B1114] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-4 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <img
              src="/images/baki_khata_logo.png"
              alt="বাকির খাতা"
              className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
            />
            <div>
              <div className="text-base font-bold leading-tight text-[#164273] dark:text-white">বাকির খাতা</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Baki Khata</div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = route === item.id || (route === 'customer_profile' && item.id === 'customers');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#D6EEF2] dark:bg-sky-950/60 text-[#164273] dark:text-sky-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="text-xs font-mono-num font-bold text-red-600 dark:text-red-400">
                      {enToBnDigits(item.badge)}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1">
            <div className="px-3 pb-1 text-[11px] font-semibold text-slate-400">আরও টুলস</div>
            {desktopSecondaryNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full min-h-[40px] px-3.5 rounded-xl flex items-center gap-3 text-xs font-semibold transition-colors ${
                  route === item.id
                    ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <DownloadApkWidget variant="compact" />
          <div className="px-2 text-[11px] text-slate-500 dark:text-slate-400">
            তৈরি করেছেন: শাহারিয়া
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
          {showInAppAlertBanner && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200 min-w-0">
                <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">
                  আজকের তাগাদা: {enToBnDigits(dashboardMetrics.dueTodayCount)}টি আজ,{' '}
                  {enToBnDigits(dashboardMetrics.overdueCount)}টি মেয়াদোত্তীর্ণ।
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleNavigate('reminders')}
                  className="min-h-[34px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  রিমাইন্ডার দেখুন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDismissedNotifDay(todayEpochDay);
                    try {
                      localStorage.setItem('bk_dismissed_banner_day', String(todayEpochDay));
                    } catch {
                      // Ignore
                    }
                  }}
                  aria-label="বন্ধ করুন"
                  className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {route === 'home' && (
            <HomeScreen
              onNavigate={handleNavigate}
              onOpenCalculator={() => setShowCalculator(true)}
              onOpenDueForm={(cid) => setLedgerForm({ mode: 'ADD_DUE', customerId: cid })}
              onOpenPaymentForm={(cid) => setLedgerForm({ mode: 'RECEIVE_PAYMENT', customerId: cid })}
              onOpenNewCustomer={() => {
                setRoute('customers');
                setShowNewCustomerModal(true);
              }}
              onOpenReceipt={(tx) => setActiveReceiptTx(tx)}
            />
          )}

          {route === 'customers' && (
            <CustomersScreen
              initialFilter={customerFilter}
              onSelectCustomer={(id) => handleNavigate('customer_profile', { customerId: id })}
              showCreateModal={showNewCustomerModal}
              onCloseCreateModal={() => setShowNewCustomerModal(false)}
              onOpenCreateModal={() => setShowNewCustomerModal(true)}
            />
          )}

          {route === 'customer_profile' && (
            <CustomerProfileScreen
              customerId={selectedCustomerId}
              onBack={() => handleNavigate('customers')}
              onAddDue={(cid) => setLedgerForm({ mode: 'ADD_DUE', customerId: cid })}
              onReceivePayment={(cid) => setLedgerForm({ mode: 'RECEIVE_PAYMENT', customerId: cid })}
              onEditTransaction={(tx) => setLedgerForm({ mode: 'EDIT_TRANSACTION', transaction: tx })}
              onOpenReceipt={(tx) => setActiveReceiptTx(tx)}
            />
          )}

          {route === 'cashbook' && <CashbookScreen />}

          {route === 'reminders' && (
            <RemindersScreen
              initialCategory={reminderTab}
              onReceivePayment={(cid) => setLedgerForm({ mode: 'RECEIVE_PAYMENT', customerId: cid })}
              onSelectCustomer={(cid) => handleNavigate('customer_profile', { customerId: cid })}
            />
          )}

          {(route === 'history' || route === 'reports' || route === 'receipts') && (
            <HistoryAndReportsScreen
              mode={route}
              onOpenReceipt={(tx) => setActiveReceiptTx(tx)}
              onEditTransaction={(tx) => setLedgerForm({ mode: 'EDIT_TRANSACTION', transaction: tx })}
              onSelectCustomer={(cid) => handleNavigate('customer_profile', { customerId: cid })}
            />
          )}

          {(route === 'trash' || route === 'backup') && <TrashAndBackupScreen mode={route} />}

          {route === 'settings' && <SettingsScreen onNavigate={(r) => handleNavigate(r)} />}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800">
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {navItems.map((item) => {
            const active = route === item.id || (route === 'customer_profile' && item.id === 'customers');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`relative h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-[#164273] dark:text-sky-300' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span className={`px-3.5 py-1 rounded-full transition-colors ${active ? 'bg-[#D6EEF2] dark:bg-sky-950/70' : ''}`}>
                  {item.icon}
                </span>
                <span className="truncate max-w-[68px]">{item.label}</span>
                {item.badge ? (
                  <span className="absolute top-1 right-3 text-[10px] font-mono-num font-bold text-red-600 dark:text-red-400">
                    {enToBnDigits(item.badge)}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <CalculatorModal open={showCalculator} onClose={() => setShowCalculator(false)} />
      <LedgerFormModal
        form={ledgerForm}
        onClose={() => setLedgerForm(null)}
        onPaymentSaved={(tx) => setActiveReceiptTx(tx)}
      />
      <ReceiptModal transaction={activeReceiptTx} onClose={() => setActiveReceiptTx(null)} />

      {/* Welcome Modal */}
      {(justRegisteredLoginCode || (justRegisteredCodes && justRegisteredCodes.length > 0)) && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center gap-2.5 text-emerald-800 dark:text-emerald-300">
              <span className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-base font-bold">অ্যাকাউন্ট তৈরি সম্পন্ন!</h3>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">এই কোডগুলো সেটিংসেও স্থায়ীভাবে সংরক্ষিত থাকবে</p>
              </div>
            </div>

            {justRegisteredLoginCode && (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 p-4 space-y-2.5">
                <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  আপনার স্থায়ী লগইন কোড (পিনের বদলে ব্যবহারযোগ্য)
                </div>
                <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl px-3.5 py-2.5">
                  <span className="font-mono-num text-base font-bold tracking-wider text-emerald-950 dark:text-emerald-100">
                    {justRegisteredLoginCode}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(justRegisteredLoginCode);
                        setCopiedRegKey('LOGIN');
                      } catch {
                        // Ignore
                      }
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                  >
                    {copiedRegKey === 'LOGIN' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRegKey === 'LOGIN' ? 'কপি হয়েছে' : 'কপি'}</span>
                  </button>
                </div>
              </div>
            )}

            {justRegisteredCodes && justRegisteredCodes.length > 0 && (
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">অতিরিক্ত ব্যাকআপ রিকভারি কোড:</p>
                <div className="grid grid-cols-2 gap-2 font-mono-num text-xs">
                  {justRegisteredCodes.map((code) => (
                    <div key={code} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 text-center font-bold">
                      {code}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={dismissJustRegisteredCodes}
              className="w-full min-h-[44px] rounded-xl bg-[#164273] hover:bg-[#1B4E8A] text-white text-xs font-bold"
            >
              অ্যাপ শুরু করুন
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LedgerProvider>
        <BakiKhataShell />
      </LedgerProvider>
    </ErrorBoundary>
  );
}
