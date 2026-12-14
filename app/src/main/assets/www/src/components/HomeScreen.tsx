import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  Calculator,
  Clock,
  Cloud,
  CloudOff,
  HardDrive,
  History,
  Plus,
  PlusCircle,
  Receipt,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { ALL_BUILTIN_SHORTCUTS, useLedger } from '../context/LedgerContext';
import {
  CustomShortcut,
  CustomShortcutAction,
  LedgerTransaction,
  ShortcutColorTheme,
  ShortcutId,
} from '../types/ledger';
import {
  currentDhakaTimeHHmm,
  formatDateReadable,
  formatTimeDisplay,
  formatWeekdayDateSlash,
} from '../utils/dhaka';
import { enToBnDigits, formatTaka, generateId } from '../utils/numbers';
import { DownloadApkWidget } from './DownloadApkWidget';

export type AppRoute =
  | 'home'
  | 'customers'
  | 'customer_profile'
  | 'cashbook'
  | 'reminders'
  | 'history'
  | 'reports'
  | 'receipts'
  | 'backup'
  | 'trash'
  | 'settings';

interface HomeScreenProps {
  onNavigate: (
    route: AppRoute,
    options?: {
      customerId?: string;
      customerFilter?: 'ALL' | 'HAS_DUE' | 'PAID';
      reminderTab?: 'ALL' | 'OVERDUE';
    }
  ) => void;
  onOpenCalculator: () => void;
  onOpenDueForm: (customerId?: string) => void;
  onOpenPaymentForm: (customerId?: string) => void;
  onOpenNewCustomer: () => void;
  onOpenReceipt: (tx: LedgerTransaction) => void;
}

const PETAL_THEME_CLASSES: Record<
  ShortcutColorTheme,
  { card: string; petal: string; core: string; ring: string; label: string }
> = {
  rose: {
    card: 'bg-gradient-to-b from-rose-50 to-red-50/80 dark:from-rose-950/35 dark:to-slate-900 border-rose-200/80 dark:border-rose-900/60',
    petal: 'bg-rose-200/80 dark:bg-rose-900/50 border-rose-300/70 dark:border-rose-700/60',
    core: 'bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-rose-500/20',
    ring: 'ring-rose-200 dark:ring-rose-800/60',
    label: 'text-rose-950 dark:text-rose-100',
  },
  emerald: {
    card: 'bg-gradient-to-b from-emerald-50 to-green-50/80 dark:from-emerald-950/35 dark:to-slate-900 border-emerald-200/80 dark:border-emerald-900/60',
    petal: 'bg-emerald-200/80 dark:bg-emerald-900/50 border-emerald-300/70 dark:border-emerald-700/60',
    core: 'bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-emerald-500/20',
    ring: 'ring-emerald-200 dark:ring-emerald-800/60',
    label: 'text-emerald-950 dark:text-emerald-100',
  },
  teal: {
    card: 'bg-gradient-to-b from-teal-50 to-cyan-50/80 dark:from-teal-950/35 dark:to-slate-900 border-teal-200/80 dark:border-teal-900/60',
    petal: 'bg-teal-200/80 dark:bg-teal-900/50 border-teal-300/70 dark:border-teal-700/60',
    core: 'bg-gradient-to-br from-teal-500 to-cyan-700 text-white shadow-teal-500/20',
    ring: 'ring-teal-200 dark:ring-teal-800/60',
    label: 'text-teal-950 dark:text-teal-100',
  },
  amber: {
    card: 'bg-gradient-to-b from-amber-50 to-orange-50/80 dark:from-amber-950/35 dark:to-slate-900 border-amber-200/80 dark:border-amber-900/60',
    petal: 'bg-amber-200/80 dark:bg-amber-900/50 border-amber-300/70 dark:border-amber-700/60',
    core: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/20',
    ring: 'ring-amber-200 dark:ring-amber-800/60',
    label: 'text-amber-950 dark:text-amber-100',
  },
  violet: {
    card: 'bg-gradient-to-b from-violet-50 to-purple-50/80 dark:from-violet-950/35 dark:to-slate-900 border-violet-200/80 dark:border-violet-900/60',
    petal: 'bg-violet-200/80 dark:bg-violet-900/50 border-violet-300/70 dark:border-violet-700/60',
    core: 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-violet-500/20',
    ring: 'ring-violet-200 dark:ring-violet-800/60',
    label: 'text-violet-950 dark:text-violet-100',
  },
  sky: {
    card: 'bg-gradient-to-b from-sky-50 to-blue-50/80 dark:from-sky-950/35 dark:to-slate-900 border-sky-200/80 dark:border-sky-900/60',
    petal: 'bg-sky-200/80 dark:bg-sky-900/50 border-sky-300/70 dark:border-sky-700/60',
    core: 'bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-sky-500/20',
    ring: 'ring-sky-200 dark:ring-sky-800/60',
    label: 'text-sky-950 dark:text-sky-100',
  },
};

function PetalIcon({ icon, theme }: { icon: React.ReactNode; theme: ShortcutColorTheme }) {
  const palette = PETAL_THEME_CLASSES[theme];
  return (
    <div className="relative w-12 h-12 mx-auto flex items-center justify-center">
      <span className={`absolute w-5 h-5 rounded-full border top-0.5 left-1/2 -translate-x-1/2 ${palette.petal}`} />
      <span className={`absolute w-5 h-5 rounded-full border bottom-0.5 left-1/2 -translate-x-1/2 ${palette.petal}`} />
      <span className={`absolute w-5 h-5 rounded-full border left-0.5 top-1/2 -translate-y-1/2 ${palette.petal}`} />
      <span className={`absolute w-5 h-5 rounded-full border right-0.5 top-1/2 -translate-y-1/2 ${palette.petal}`} />
      <span className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-sm ring-2 ${palette.core} ${palette.ring}`}>
        {icon}
      </span>
    </div>
  );
}

export function HomeScreen({
  onNavigate,
  onOpenCalculator,
  onOpenDueForm,
  onOpenPaymentForm,
  onOpenNewCustomer,
  onOpenReceipt,
}: HomeScreenProps) {
  const {
    account,
    dashboardMetrics,
    activeCustomers,
    activeTransactions,
    settings,
    todayEpochDay,
    syncStatus,
    pendingOfflineSync,
    syncNow,
    updateSettings,
  } = useLedger();

  const lang = settings.language;
  const custMap = useMemo(() => new Map(activeCustomers.map((c) => [c.id, c])), [activeCustomers]);

  const [liveTimeHHmm, setLiveTimeHHmm] = useState(() => currentDhakaTimeHHmm());
  useEffect(() => {
    const id = window.setInterval(() => setLiveTimeHHmm(currentDhakaTimeHHmm()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const [showShortcutModal, setShowShortcutModal] = useState(false);
  const [modalTab, setModalTab] = useState<'create' | 'builtin'>('create');
  const [customLabel, setCustomLabel] = useState('');
  const [customAction, setCustomAction] = useState<CustomShortcutAction>('ADD_DUE');
  const [customColor, setCustomColor] = useState<ShortcutColorTheme>('rose');
  const [customCustomerId, setCustomCustomerId] = useState('');
  const [shortcutErr, setShortcutErr] = useState('');

  const customShortcuts = settings.customShortcuts ?? [];

  const shortcutMeta: Record<ShortcutId, { label: string; icon: React.ReactNode; theme: ShortcutColorTheme; action: () => void }> = {
    ADD_DUE: { label: 'বাকি যোগ', icon: <PlusCircle className="w-4 h-4" />, theme: 'rose', action: () => onOpenDueForm() },
    RECEIVE_PAYMENT: { label: 'টাকা গ্রহণ', icon: <ArrowDownLeft className="w-4 h-4" />, theme: 'emerald', action: () => onOpenPaymentForm() },
    DAILY_INCOME_EXPENSE: { label: 'দৈনিক আয় ও ব্যয়', icon: <Wallet className="w-4 h-4" />, theme: 'teal', action: () => onNavigate('cashbook') },
    CUSTOMER_LIST: { label: 'কাস্টমার তালিকা', icon: <Users className="w-4 h-4" />, theme: 'sky', action: () => onNavigate('customers', { customerFilter: 'ALL' }) },
    NEW_CUSTOMER: { label: 'নতুন কাস্টমার', icon: <UserPlus className="w-4 h-4" />, theme: 'violet', action: onOpenNewCustomer },
    PDF_RECEIPT: { label: 'PDF রসিদ', icon: <Receipt className="w-4 h-4" />, theme: 'emerald', action: () => onNavigate('receipts') },
    ALL_DUES: { label: 'সব বাকি', icon: <BookOpen className="w-4 h-4" />, theme: 'rose', action: () => onNavigate('customers', { customerFilter: 'HAS_DUE' }) },
    OVERDUE: { label: 'রিমাইন্ডার', icon: <Bell className="w-4 h-4" />, theme: 'amber', action: () => onNavigate('reminders', { reminderTab: 'OVERDUE' }) },
    HISTORY: { label: 'হিস্ট্রি', icon: <History className="w-4 h-4" />, theme: 'sky', action: () => onNavigate('history') },
    REPORTS: { label: 'রিপোর্ট', icon: <BarChart3 className="w-4 h-4" />, theme: 'violet', action: () => onNavigate('reports') },
    CALCULATOR: { label: 'ক্যালকুলেটর', icon: <Calculator className="w-4 h-4" />, theme: 'teal', action: onOpenCalculator },
    BACKUP: { label: 'ব্যাকআপ', icon: <HardDrive className="w-4 h-4" />, theme: 'sky', action: () => onNavigate('backup') },
    TRASH: { label: 'ট্র্যাশ', icon: <Trash2 className="w-4 h-4" />, theme: 'rose', action: () => onNavigate('trash') },
    SETTINGS: { label: 'সেটিংস', icon: <Settings className="w-4 h-4" />, theme: 'amber', action: () => onNavigate('settings') },
  };

  const getCustomShortcutIcon = (action: CustomShortcutAction) => {
    switch (action) {
      case 'ADD_DUE': return <PlusCircle className="w-4 h-4" />;
      case 'RECEIVE_PAYMENT': return <ArrowDownLeft className="w-4 h-4" />;
      case 'CASH_IN': return <Wallet className="w-4 h-4" />;
      case 'EXPENSE': return <ArrowUpRight className="w-4 h-4" />;
      case 'CUSTOMER_PROFILE': return <UserCheck className="w-4 h-4" />;
      case 'HISTORY': return <History className="w-4 h-4" />;
      case 'REPORTS': return <BarChart3 className="w-4 h-4" />;
      case 'REMINDERS': return <Bell className="w-4 h-4" />;
      case 'CALCULATOR': return <Calculator className="w-4 h-4" />;
      case 'BACKUP': return <HardDrive className="w-4 h-4" />;
      default: return <Sparkles className="w-4 h-4" />;
    }
  };

  const runCustomShortcut = (item: CustomShortcut) => {
    switch (item.action) {
      case 'ADD_DUE': onOpenDueForm(item.customerId || undefined); break;
      case 'RECEIVE_PAYMENT': onOpenPaymentForm(item.customerId || undefined); break;
      case 'CASH_IN':
      case 'EXPENSE': onNavigate('cashbook'); break;
      case 'CUSTOMER_PROFILE':
        if (item.customerId && custMap.has(item.customerId)) onNavigate('customer_profile', { customerId: item.customerId });
        else onNavigate('customers');
        break;
      case 'HISTORY': onNavigate('history'); break;
      case 'REPORTS': onNavigate('reports'); break;
      case 'REMINDERS': onNavigate('reminders'); break;
      case 'CALCULATOR': onOpenCalculator(); break;
      case 'BACKUP': onNavigate('backup'); break;
    }
  };

  const handleCreateCustomShortcut = (e: React.FormEvent) => {
    e.preventDefault();
    setShortcutErr('');
    const cleanLabel = customLabel.trim();
    if (!cleanLabel || cleanLabel.length > 24) {
      setShortcutErr('শর্টকাটের নাম লিখুন (সর্বোচ্চ ২৪ অক্ষর)');
      return;
    }
    if (customAction === 'CUSTOMER_PROFILE' && !customCustomerId) {
      setShortcutErr('নির্দিষ্ট কাস্টমার বেছে নিন');
      return;
    }
    const nextItem: CustomShortcut = {
      id: generateId('sc'),
      label: cleanLabel,
      action: customAction,
      color: customColor,
      customerId: customCustomerId || undefined,
    };
    updateSettings({ customShortcuts: [...customShortcuts, nextItem] });
    setCustomLabel('');
    setCustomCustomerId('');
    setShowShortcutModal(false);
  };

  const handleToggleBuiltinShortcut = (id: ShortcutId) => {
    const exists = settings.shortcutOrder.includes(id);
    if (exists && settings.shortcutOrder.length <= 2) return;
    const nextOrder = exists
      ? settings.shortcutOrder.filter((x) => x !== id)
      : [...settings.shortcutOrder, id];
    updateSettings({ shortcutOrder: nextOrder });
  };

  const recentTxs = activeTransactions.slice(0, 8);
  const daysSinceBackup = settings.lastBackupMillis
    ? Math.floor((Date.now() - settings.lastBackupMillis) / 86_400_000)
    : 999;

  return (
    <div className="space-y-5">
      {/* Royal Navy Blue Top Header Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-[#133A63] via-[#1B4E8A] to-[#2161A6] dark:from-[#0E243F] dark:via-[#14355C] dark:to-[#184476] text-white p-4 sm:p-5 shadow-md space-y-3.5">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={account?.shopPhotoUrl || '/images/baki_khata_logo.png'}
              alt={account?.businessName || 'দোকান'}
              className="w-12 h-12 rounded-2xl object-cover ring-2 ring-white/25 bg-white/10 shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold tracking-tight truncate">
                {account?.businessName || 'বাকির খাতা'}
              </h2>
              <p className="text-xs text-sky-100/90 truncate">
                বাকির খাতা · {account?.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <DownloadApkWidget variant="header" />

            <button
              type="button"
              onClick={onOpenCalculator}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
              aria-label="ক্যালকুলেটর"
              title="ক্যালকুলেটর"
            >
              <Calculator className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('reminders')}
              className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
              aria-label="রিমাইন্ডার"
              title="রিমাইন্ডার"
            >
              <Bell className="w-[18px] h-[18px]" />
              {dashboardMetrics.overdueCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold font-mono-num flex items-center justify-center shadow-xs">
                  {enToBnDigits(dashboardMetrics.overdueCount)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void syncNow()}
              className="h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-white/15 hover:bg-white/25 text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              title="সিঙ্ক অবস্থা"
            >
              {syncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : syncStatus === 'offline' ? (
                <CloudOff className="w-3.5 h-3.5 text-amber-200" />
              ) : (
                <Cloud className="w-3.5 h-3.5 text-emerald-300" />
              )}
              <span className="hidden md:inline">
                {syncStatus === 'syncing'
                  ? 'সিঙ্ক হচ্ছে...'
                  : syncStatus === 'offline'
                  ? pendingOfflineSync
                    ? 'অফলাইন'
                    : 'অফলাইন'
                  : 'সিঙ্কড'}
              </span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-white/15 border border-white/15 px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm font-medium text-sky-50">
          <span>{formatWeekdayDateSlash(todayEpochDay, lang)}</span>
          <span className="font-mono-num">{formatTimeDisplay(liveTimeHHmm, lang)}</span>
        </div>
      </section>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('customers', { customerFilter: 'HAS_DUE' })}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-rose-300 transition-colors"
        >
          <div className="text-xs text-slate-500">মোট বকেয়া পাওনা</div>
          <div className="text-lg font-bold font-mono-num text-rose-600 dark:text-rose-400 mt-1">
            {formatTaka(dashboardMetrics.totalDue, lang)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {enToBnDigits(dashboardMetrics.dueCustomerCount)} জন কাস্টমার
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-emerald-300 transition-colors"
        >
          <div className="text-xs text-slate-500">মোট আদায় হয়েছে</div>
          <div className="text-lg font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-1">
            {formatTaka(dashboardMetrics.totalCollected, lang)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            আজ: {formatTaka(dashboardMetrics.todayCollected, lang)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cashbook')}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-teal-300 transition-colors"
        >
          <div className="text-xs text-slate-500">আজকের নগদ আয়</div>
          <div className="text-lg font-bold font-mono-num text-teal-600 dark:text-teal-400 mt-1">
            {formatTaka(dashboardMetrics.todayCashIn, lang)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            খরচ: {formatTaka(dashboardMetrics.todayExpense, lang)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reminders', { reminderTab: 'OVERDUE' })}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 text-left hover:border-amber-300 transition-colors"
        >
          <div className="text-xs text-slate-500">বকেয়া তাগাদা</div>
          <div className="text-lg font-bold font-mono-num text-amber-600 dark:text-amber-400 mt-1 flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            <span>{enToBnDigits(dashboardMetrics.overdueCount + dashboardMetrics.dueTodayCount)}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            মেয়াদোত্তীর্ণ: {enToBnDigits(dashboardMetrics.overdueCount)}টি
          </div>
        </button>
      </div>

      {/* Backup reminder banner */}
      {daysSinceBackup >= 7 && activeTransactions.length > 0 && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>আপনার তথ্যের নিরাপত্তার জন্য মাঝে মাঝে JSON ব্যাকআপ সংরক্ষণ করুন।</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('backup')}
            className="text-xs font-semibold px-3.5 py-2 rounded-xl bg-amber-600 text-white hover:bg-amber-700 whitespace-nowrap"
          >
            ব্যাকআপ নিন
          </button>
        </div>
      )}

      {/* Shortcuts Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">দ্রুত শর্টকাট</h3>
          <button
            type="button"
            onClick={() => {
              setModalTab('create');
              setShowShortcutModal(true);
            }}
            className="min-h-[34px] px-3 rounded-full bg-[#164273] dark:bg-sky-700 hover:bg-[#1B4E8A] text-white text-xs font-semibold flex items-center gap-1 transition-colors shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>শর্টকাট</span>
          </button>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 sm:gap-2.5">
          {settings.shortcutOrder.map((id) => {
            const meta = shortcutMeta[id];
            if (!meta) return null;
            const palette = PETAL_THEME_CLASSES[meta.theme];
            return (
              <button
                key={id}
                type="button"
                onClick={meta.action}
                className={`group rounded-2xl border p-2.5 flex flex-col items-center justify-start text-center transition-all hover:shadow-xs active:scale-[0.97] ${palette.card}`}
              >
                <PetalIcon icon={meta.icon} theme={meta.theme} />
                <span className={`mt-1.5 text-[11px] font-semibold leading-tight line-clamp-2 ${palette.label}`}>
                  {meta.label}
                </span>
              </button>
            );
          })}

          {customShortcuts.map((cs) => {
            const palette = PETAL_THEME_CLASSES[cs.color] || PETAL_THEME_CLASSES.sky;
            return (
              <button
                key={cs.id}
                type="button"
                onClick={() => runCustomShortcut(cs)}
                className={`group rounded-2xl border p-2.5 flex flex-col items-center justify-start text-center transition-all hover:shadow-xs active:scale-[0.97] ${palette.card}`}
              >
                <PetalIcon icon={getCustomShortcutIcon(cs.action)} theme={cs.color} />
                <span className={`mt-1.5 text-[11px] font-semibold leading-tight line-clamp-2 ${palette.label}`}>
                  {cs.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">সাম্প্রতিক লেনদেন</h3>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-semibold text-[#164273] dark:text-sky-400 hover:underline"
          >
            সব দেখুন
          </button>
        </div>

        {recentTxs.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-5">
            এখনো কোনো লেনদেন নেই। কাস্টমার যোগ করে বাকি বা জমার হিসাব শুরু করুন।
          </p>
        ) : (
          <div className="space-y-2">
            {recentTxs.map((tx) => {
              const cust = tx.customerId ? custMap.get(tx.customerId) : undefined;
              const isIn = tx.type === 'PAYMENT_RECEIVED' || tx.type === 'CASH_IN';
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onOpenReceipt(tx)}
                  className="w-full rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 p-3 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      {cust?.name || tx.note}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-num">
                      {tx.note} · {formatDateReadable(tx.entryDateEpochDay, lang)}
                    </div>
                  </div>
                  <div
                    className={`text-sm font-bold font-mono-num shrink-0 ${
                      isIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isIn ? '+' : '-'} {formatTaka(tx.amount, lang)}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Shortcut Customization Modal */}
      {showShortcutModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
            <div className="bg-[#164273] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="text-sm font-bold">শর্টকাট কাস্টমাইজ করুন</h3>
              <button type="button" onClick={() => setShowShortcutModal(false)} className="p-1 rounded-lg hover:bg-white/15">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setModalTab('create')}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold ${
                    modalTab === 'create' ? 'bg-white dark:bg-slate-900 text-[#164273]' : 'text-slate-500'
                  }`}
                >
                  নতুন শর্টকাট
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('builtin')}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold ${
                    modalTab === 'builtin' ? 'bg-white dark:bg-slate-900 text-[#164273]' : 'text-slate-500'
                  }`}
                >
                  তালিকা পরিবর্তন
                </button>
              </div>

              {modalTab === 'create' ? (
                <form onSubmit={handleCreateCustomShortcut} className="space-y-3">
                  {shortcutErr && <p className="text-xs text-rose-600">{shortcutErr}</p>}
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="শর্টকাটের নাম (যেমন: রহিম ভাই বাকি)"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    required
                  />
                  <select
                    value={customAction}
                    onChange={(e) => setCustomAction(e.target.value as CustomShortcutAction)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    <option value="ADD_DUE">বাকি যোগ</option>
                    <option value="RECEIVE_PAYMENT">টাকা গ্রহণ</option>
                    <option value="CUSTOMER_PROFILE">কাস্টমার প্রোফাইল</option>
                    <option value="CASH_IN">ক্যাশবুক</option>
                    <option value="REPORTS">রিপোর্ট</option>
                  </select>
                  {customAction === 'CUSTOMER_PROFILE' && (
                    <select
                      value={customCustomerId}
                      onChange={(e) => setCustomCustomerId(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    >
                      <option value="">কাস্টমার বাছাই করুন</option>
                      {activeCustomers.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  )}
                  <select
                    value={customColor}
                    onChange={(e) => setCustomColor(e.target.value as ShortcutColorTheme)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    <option value="rose">লাল / গোলাপি</option>
                    <option value="emerald">সবুজ</option>
                    <option value="teal">টিল</option>
                    <option value="sky">নীল</option>
                    <option value="amber">হলুদ</option>
                    <option value="violet">বেগুনি</option>
                  </select>
                  <button
                    type="submit"
                    className="w-full min-h-[40px] rounded-xl bg-[#164273] text-white text-xs font-bold"
                  >
                    যোগ করুন
                  </button>
                </form>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {ALL_BUILTIN_SHORTCUTS.map((id) => {
                    const checked = settings.shortcutOrder.includes(id);
                    return (
                      <label key={id} className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-800 cursor-pointer">
                        <span>{shortcutMeta[id].label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleBuiltinShortcut(id)}
                          className="w-4 h-4 accent-[#164273]"
                        />
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
