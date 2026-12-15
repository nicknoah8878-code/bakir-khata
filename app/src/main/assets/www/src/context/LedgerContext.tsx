import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  AuditLogItem,
  AuthAccount,
  Customer,
  DashboardMetrics,
  DueEntry,
  LedgerTransaction,
  PaymentAllocation,
  PaymentMethod,
  ShortcutId,
  Tombstone,
} from '../types/ledger';
import { currentDhakaEpochDay, currentDhakaTimeHHmm } from '../utils/dhaka';
import { generateId } from '../utils/numbers';

export const ALL_BUILTIN_SHORTCUTS: ShortcutId[] = [
  'ADD_DUE',
  'RECEIVE_PAYMENT',
  'DAILY_INCOME_EXPENSE',
  'CUSTOMER_LIST',
  'NEW_CUSTOMER',
  'PDF_RECEIPT',
  'ALL_DUES',
  'OVERDUE',
  'HISTORY',
  'REPORTS',
  'CALCULATOR',
  'BACKUP',
  'TRASH',
  'SETTINGS',
];

const DEFAULT_SHORTCUTS: ShortcutId[] = [
  'ADD_DUE',
  'RECEIVE_PAYMENT',
  'DAILY_INCOME_EXPENSE',
  'CUSTOMER_LIST',
  'NEW_CUSTOMER',
  'PDF_RECEIPT',
  'ALL_DUES',
  'OVERDUE',
];

const DEFAULT_SETTINGS: AppSettings = {
  language: 'bn',
  theme: 'light',
  pinLockEnabled: false,
  notificationsEnabled: true,
  reminderHour: 9,
  reminderMinute: 0,
  shortcutOrder: DEFAULT_SHORTCUTS,
  customShortcuts: [],
  lastBackupMillis: 0,
  lastSyncedMillis: 0,
  syncMessageTemplate:
    'আসসালামু আলাইকুম {name}, {business}-এ আপনার মোট বকেয়া {due} টাকা। অনুগ্রহ করে সুবিধামতো পরিশোধ করুন। ধন্যবাদ।',
};

interface LedgerDataState {
  customers: Customer[];
  dueEntries: DueEntry[];
  transactions: LedgerTransaction[];
  allocations: PaymentAllocation[];
  auditHistory: AuditLogItem[];
  tombstones: Tombstone[];
  settings: AppSettings;
  settingsUpdatedAtMillis: number;
}

const EMPTY_DATA: LedgerDataState = {
  customers: [],
  dueEntries: [],
  transactions: [],
  allocations: [],
  auditHistory: [],
  tombstones: [],
  settings: DEFAULT_SETTINGS,
  settingsUpdatedAtMillis: 0,
};

interface RegisterInput {
  name: string;
  businessName: string;
  phone: string;
  authMode?: 'PIN' | 'CODE_ONLY';
  pin?: string;
  confirmPin?: string;
}

interface ActionResult {
  ok: boolean;
  error?: string;
}

interface LedgerContextValue {
  account: AuthAccount | null;
  sessionReady: boolean;
  isLocked: boolean;
  justRegisteredCodes: string[] | null;
  justRegisteredLoginCode: string | null;
  dismissJustRegisteredCodes: () => void;
  registerAccount: (input: RegisterInput) => Promise<ActionResult>;
  loginAccount: (input: { phone: string; pin: string }) => Promise<ActionResult>;
  loginWithCode: (input: { phone?: string; code: string }) => Promise<ActionResult>;
  recoverPin: (input: {
    phone: string;
    recoveryCode: string;
    newPin: string;
    confirmPin: string;
  }) => Promise<ActionResult>;
  unlockWithPin: (pin: string) => Promise<ActionResult>;
  unlockWithCode: (code: string) => Promise<ActionResult>;
  lockNow: () => void;
  logout: () => Promise<void>;
  changePin: (input: { currentPin: string; newPin: string; confirmPin: string }) => Promise<ActionResult>;
  regenerateLoginCode: () => Promise<{ ok: boolean; loginCode?: string; error?: string }>;
  regenerateRecoveryCodes: () => Promise<{ ok: boolean; codes?: string[]; error?: string }>;
  updateProfile: (input: { name: string; businessName: string; shopPhotoUrl?: string }) => Promise<ActionResult>;
  customers: Customer[];
  activeCustomers: Customer[];
  dueEntries: DueEntry[];
  activeDueEntries: DueEntry[];
  transactions: LedgerTransaction[];
  activeTransactions: LedgerTransaction[];
  allocations: PaymentAllocation[];
  auditHistory: AuditLogItem[];
  settings: AppSettings;
  todayEpochDay: number;
  dashboardMetrics: DashboardMetrics;
  customerBalances: Map<string, number>;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline';
  pendingOfflineSync: boolean;
  syncNow: () => Promise<boolean>;
  updateSettings: (patch: Partial<AppSettings>) => void;
  addCustomer: (input: { name: string; phone: string; address?: string; note?: string }) => { ok: boolean; customer?: Customer; error?: string };
  updateCustomer: (id: string, patch: Partial<Pick<Customer, 'name' | 'phone' | 'address' | 'note'>>) => void;
  softDeleteCustomer: (id: string) => void;
  restoreCustomer: (id: string) => void;
  permanentlyDeleteCustomer: (id: string) => void;
  addDueEntry: (input: {
    customerId: string;
    amount: number;
    entryDateEpochDay: number;
    repaymentDateEpochDay: number;
    reminderEnabled: boolean;
    note?: string;
  }) => { ok: boolean; transaction?: LedgerTransaction; error?: string };
  receivePayment: (input: {
    customerId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    entryDateEpochDay: number;
    note?: string;
  }) => { ok: boolean; transaction?: LedgerTransaction; error?: string };
  addCashbookEntry: (input: {
    type: 'CASH_IN' | 'EXPENSE';
    amount: number;
    entryDateEpochDay: number;
    note?: string;
  }) => { ok: boolean; transaction?: LedgerTransaction; error?: string };
  editTransaction: (id: string, patch: { amount?: number; note?: string; entryDateEpochDay?: number }) => void;
  softDeleteTransaction: (id: string) => void;
  restoreTransaction: (id: string) => void;
  permanentlyDeleteTransaction: (id: string) => void;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => ActionResult;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

const TOKEN_STORAGE_KEY = 'bk_auth_token';
const ACCOUNT_STORAGE_KEY = 'bk_cached_account';

function ledgerStorageKey(accountId: string) {
  return `bk_ledger_v2_${accountId}`;
}

function normalizeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  const merged = { ...DEFAULT_SETTINGS, ...(raw || {}) };
  return {
    ...merged,
    reminderHour: Number.isFinite(merged.reminderHour) ? merged.reminderHour : 9,
    reminderMinute: Number.isFinite(merged.reminderMinute) ? merged.reminderMinute : 0,
    shortcutOrder: Array.isArray(merged.shortcutOrder) && merged.shortcutOrder.length > 0
      ? merged.shortcutOrder
      : DEFAULT_SHORTCUTS,
    customShortcuts: Array.isArray(merged.customShortcuts) ? merged.customShortcuts : [],
  };
}

function loadCachedLedger(accountId: string): LedgerDataState {
  try {
    const raw = localStorage.getItem(ledgerStorageKey(accountId));
    if (!raw) return { ...EMPTY_DATA };
    const parsed = JSON.parse(raw) as Partial<LedgerDataState>;
    return {
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      dueEntries: Array.isArray(parsed.dueEntries) ? parsed.dueEntries : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      allocations: Array.isArray(parsed.allocations) ? parsed.allocations : [],
      auditHistory: Array.isArray(parsed.auditHistory) ? parsed.auditHistory : [],
      tombstones: Array.isArray(parsed.tombstones) ? parsed.tombstones : [],
      settings: normalizeSettings(parsed.settings),
      settingsUpdatedAtMillis: Number(parsed.settingsUpdatedAtMillis ?? 0),
    };
  } catch {
    return { ...EMPTY_DATA };
  }
}

function saveCachedLedger(accountId: string, data: LedgerDataState) {
  try {
    localStorage.setItem(ledgerStorageKey(accountId), JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<AuthAccount | null>(() => {
    try {
      const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AuthAccount) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [sessionReady, setSessionReady] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [justRegisteredCodes, setJustRegisteredCodes] = useState<string[] | null>(null);
  const [justRegisteredLoginCode, setJustRegisteredLoginCode] = useState<string | null>(null);

  const [data, setData] = useState<LedgerDataState>(() => {
    if (account?.accountId) {
      return loadCachedLedger(account.accountId);
    }
    return { ...EMPTY_DATA };
  });

  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline'>('idle');
  const [pendingOfflineSync, setPendingOfflineSync] = useState(false);

  const todayEpochDay = currentDhakaEpochDay();

  // Apply theme to document root
  useEffect(() => {
    const root = document.documentElement;
    const isDark =
      data.settings.theme === 'dark' ||
      (data.settings.theme === 'system' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches);
    root.classList.toggle('dark', Boolean(isDark));
  }, [data.settings.theme]);

  const apiFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers || {});
      if (!headers.has('Content-Type') && init?.body) {
        headers.set('Content-Type', 'application/json');
      }
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      return fetch(url, { ...init, headers, credentials: 'include' });
    },
    [token]
  );

  const persistSession = useCallback((nextToken: string | null, nextAccount: AuthAccount | null) => {
    setToken(nextToken);
    setAccount(nextAccount);
    try {
      if (nextToken) localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      else localStorage.removeItem(TOKEN_STORAGE_KEY);
      if (nextAccount) localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(nextAccount));
      else localStorage.removeItem(ACCOUNT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const pullSnapshot = useCallback(
    async (acct: AuthAccount, authTok: string | null) => {
      try {
        const headers: Record<string, string> = {};
        if (authTok) headers.Authorization = `Bearer ${authTok}`;
        const res = await fetch('/api/ledger/snapshot', { headers, credentials: 'include' });
        if (!res.ok) return;
        const json = (await res.json()) as { snapshot?: Partial<LedgerDataState> };
        const snap = json.snapshot;
        if (!snap) return;

        const local = loadCachedLedger(acct.accountId);
        const merged: LedgerDataState = {
          customers: (snap.customers?.length ?? 0) > 0 || local.customers.length === 0
            ? (snap.customers as Customer[]) || []
            : local.customers,
          dueEntries: (snap.dueEntries?.length ?? 0) > 0 || local.dueEntries.length === 0
            ? (snap.dueEntries as DueEntry[]) || []
            : local.dueEntries,
          transactions: (snap.transactions?.length ?? 0) > 0 || local.transactions.length === 0
            ? (snap.transactions as LedgerTransaction[]) || []
            : local.transactions,
          allocations: (snap.allocations?.length ?? 0) > 0 || local.allocations.length === 0
            ? (snap.allocations as PaymentAllocation[]) || []
            : local.allocations,
          auditHistory: (snap.auditHistory?.length ?? 0) > 0 || local.auditHistory.length === 0
            ? (snap.auditHistory as AuditLogItem[]) || []
            : local.auditHistory,
          tombstones: snap.tombstones?.length ? snap.tombstones : local.tombstones,
          settings: normalizeSettings(snap.settings || local.settings),
          settingsUpdatedAtMillis: snap.settingsUpdatedAtMillis ?? local.settingsUpdatedAtMillis,
        };
        setData(merged);
        saveCachedLedger(acct.accountId, merged);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('offline');
      }
    },
    []
  );

  // Restore session on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch('/api/auth/me', { headers, credentials: 'include' });
        if (!active) return;
        if (res.ok) {
          const json = (await res.json()) as { token: string; account: AuthAccount };
          persistSession(json.token, json.account);
          const local = loadCachedLedger(json.account.accountId);
          setData(local);
          if (local.settings.pinLockEnabled) {
            setIsLocked(true);
          }
          await pullSnapshot(json.account, json.token);
        } else if (res.status === 401) {
          persistSession(null, null);
          setData({ ...EMPTY_DATA });
        }
      } catch {
        // Keep cached offline session if available
        if (account?.accountId) {
          const local = loadCachedLedger(account.accountId);
          setData(local);
          setSyncStatus('offline');
        }
      } finally {
        if (active) setSessionReady(true);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncNow = useCallback(async (): Promise<boolean> => {
    if (!account) return false;
    setSyncStatus('syncing');
    try {
      const res = await apiFetch('/api/ledger/sync', {
        method: 'POST',
        body: JSON.stringify({
          customers: data.customers,
          dueEntries: data.dueEntries,
          transactions: data.transactions,
          allocations: data.allocations,
          auditHistory: data.auditHistory,
          tombstones: data.tombstones,
          settings: data.settings,
          settingsUpdatedAtMillis: data.settingsUpdatedAtMillis,
        }),
      });
      if (!res.ok) {
        setSyncStatus('offline');
        setPendingOfflineSync(true);
        return false;
      }
      const json = (await res.json()) as { snapshot?: Partial<LedgerDataState> & { syncedAtMillis?: number } };
      if (json.snapshot) {
        const syncedAt = json.snapshot.syncedAtMillis || Date.now();
        const next: LedgerDataState = {
          customers: (json.snapshot.customers as Customer[]) ?? data.customers,
          dueEntries: (json.snapshot.dueEntries as DueEntry[]) ?? data.dueEntries,
          transactions: (json.snapshot.transactions as LedgerTransaction[]) ?? data.transactions,
          allocations: (json.snapshot.allocations as PaymentAllocation[]) ?? data.allocations,
          auditHistory: (json.snapshot.auditHistory as AuditLogItem[]) ?? data.auditHistory,
          tombstones: json.snapshot.tombstones ?? data.tombstones,
          settings: {
            ...normalizeSettings(json.snapshot.settings ?? data.settings),
            lastSyncedMillis: syncedAt,
          },
          settingsUpdatedAtMillis: json.snapshot.settingsUpdatedAtMillis ?? data.settingsUpdatedAtMillis,
        };
        setData(next);
        saveCachedLedger(account.accountId, next);
      }
      setPendingOfflineSync(false);
      setSyncStatus('synced');
      return true;
    } catch {
      setSyncStatus('offline');
      setPendingOfflineSync(true);
      return false;
    }
  }, [account, apiFetch, data]);

  // Debounced auto-sync when data changes
  useEffect(() => {
    if (!account || !sessionReady) return;
    saveCachedLedger(account.accountId, data);
    const timer = window.setTimeout(() => {
      void syncNow();
    }, 1200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, account?.accountId, sessionReady]);

  const mutateData = useCallback(
    (updater: (prev: LedgerDataState) => LedgerDataState) => {
      setData((prev) => {
        const next = updater(prev);
        if (account?.accountId) {
          saveCachedLedger(account.accountId, next);
        }
        return next;
      });
      setPendingOfflineSync(true);
    },
    [account?.accountId]
  );

  const registerAccount = useCallback(
    async (input: RegisterInput): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(input),
        });
        const json = (await res.json()) as {
          error?: string;
          token?: string;
          account?: AuthAccount;
          loginCode?: string;
          recoveryCodes?: string[];
        };
        if (!res.ok || !json.account || !json.token) {
          return { ok: false, error: json.error || 'অ্যাকাউন্ট তৈরি ব্যর্থ হয়েছে।' };
        }
        persistSession(json.token, json.account);
        setData({ ...EMPTY_DATA });
        saveCachedLedger(json.account.accountId, { ...EMPTY_DATA });
        setJustRegisteredLoginCode(json.loginCode || json.account.loginCode || null);
        setJustRegisteredCodes(json.recoveryCodes || null);
        setIsLocked(false);
        return { ok: true };
      } catch {
        return { ok: false, error: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
      }
    },
    [persistSession]
  );

  const loginAccount = useCallback(
    async (input: { phone: string; pin: string }): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(input),
        });
        const json = (await res.json()) as {
          error?: string;
          token?: string;
          account?: AuthAccount;
        };
        if (!res.ok || !json.account || !json.token) {
          return { ok: false, error: json.error || 'লগইন ব্যর্থ হয়েছে।' };
        }
        persistSession(json.token, json.account);
        setData(loadCachedLedger(json.account.accountId));
        setIsLocked(false);
        await pullSnapshot(json.account, json.token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
      }
    },
    [persistSession, pullSnapshot]
  );

  const loginWithCode = useCallback(
    async (input: { phone?: string; code: string }): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/login-with-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(input),
        });
        const json = (await res.json()) as {
          error?: string;
          token?: string;
          account?: AuthAccount;
        };
        if (!res.ok || !json.account || !json.token) {
          return { ok: false, error: json.error || 'কোড দিয়ে লগইন ব্যর্থ হয়েছে।' };
        }
        persistSession(json.token, json.account);
        setData(loadCachedLedger(json.account.accountId));
        setIsLocked(false);
        await pullSnapshot(json.account, json.token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
      }
    },
    [persistSession, pullSnapshot]
  );

  const recoverPin = useCallback(
    async (input: { phone: string; recoveryCode: string; newPin: string; confirmPin: string }): Promise<ActionResult> => {
      try {
        const res = await fetch('/api/auth/recover-pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(input),
        });
        const json = (await res.json()) as {
          error?: string;
          token?: string;
          account?: AuthAccount;
        };
        if (!res.ok || !json.account || !json.token) {
          return { ok: false, error: json.error || 'পিন রিসেট ব্যর্থ হয়েছে।' };
        }
        persistSession(json.token, json.account);
        setData(loadCachedLedger(json.account.accountId));
        setIsLocked(false);
        await pullSnapshot(json.account, json.token);
        return { ok: true };
      } catch {
        return { ok: false, error: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
      }
    },
    [persistSession, pullSnapshot]
  );

  const unlockWithPin = useCallback(
    async (pin: string): Promise<ActionResult> => {
      if (!account) return { ok: false, error: 'অ্যাকাউন্ট পাওয়া যায়নি।' };
      const res = await loginAccount({ phone: account.phone, pin });
      if (res.ok) setIsLocked(false);
      return res;
    },
    [account, loginAccount]
  );

  const unlockWithCode = useCallback(
    async (code: string): Promise<ActionResult> => {
      if (!account) return { ok: false, error: 'অ্যাকাউন্ট পাওয়া যায়নি।' };
      const res = await loginWithCode({ phone: account.phone, code });
      if (res.ok) setIsLocked(false);
      return res;
    },
    [account, loginWithCode]
  );

  const lockNow = useCallback(() => setIsLocked(true), []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    persistSession(null, null);
    setData({ ...EMPTY_DATA });
    setIsLocked(false);
    setJustRegisteredCodes(null);
    setJustRegisteredLoginCode(null);
  }, [apiFetch, persistSession]);

  const changePin = useCallback(
    async (input: { currentPin: string; newPin: string; confirmPin: string }): Promise<ActionResult> => {
      try {
        const res = await apiFetch('/api/auth/change-pin', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        const json = (await res.json()) as { error?: string; account?: AuthAccount };
        if (!res.ok) return { ok: false, error: json.error || 'পিন পরিবর্তন ব্যর্থ হয়েছে।' };
        if (json.account) persistSession(token, json.account);
        return { ok: true };
      } catch {
        return { ok: false, error: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
      }
    },
    [apiFetch, persistSession, token]
  );

  const regenerateLoginCode = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth/regenerate-login-code', { method: 'POST' });
      const json = (await res.json()) as { error?: string; loginCode?: string; account?: AuthAccount };
      if (!res.ok || !json.loginCode) {
        return { ok: false, error: json.error || 'নতুন লগইন কোড তৈরি ব্যর্থ হয়েছে।' };
      }
      if (json.account) persistSession(token, json.account);
      return { ok: true, loginCode: json.loginCode };
    } catch {
      return { ok: false, error: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
    }
  }, [apiFetch, persistSession, token]);

  const regenerateRecoveryCodes = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth/regenerate-recovery-codes', { method: 'POST' });
      const json = (await res.json()) as { error?: string; recoveryCodes?: string[]; account?: AuthAccount };
      if (!res.ok || !json.recoveryCodes) {
        return { ok: false, error: json.error || 'রিকভারি কোড তৈরি ব্যর্থ হয়েছে।' };
      }
      if (json.account) persistSession(token, json.account);
      return { ok: true, codes: json.recoveryCodes };
    } catch {
      return { ok: false, error: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
    }
  }, [apiFetch, persistSession, token]);

  const updateProfile = useCallback(
    async (input: { name: string; businessName: string; shopPhotoUrl?: string }): Promise<ActionResult> => {
      try {
        const res = await apiFetch('/api/auth/update-profile', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        const json = (await res.json()) as { error?: string; account?: AuthAccount };
        if (!res.ok || !json.account) {
          return { ok: false, error: json.error || 'প্রোফাইল আপডেট ব্যর্থ হয়েছে।' };
        }
        persistSession(token, json.account);
        return { ok: true };
      } catch {
        return { ok: false, error: 'সার্ভারের সাথে সংযোগ করা যায়নি।' };
      }
    },
    [apiFetch, persistSession, token]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      mutateData((prev) => ({
        ...prev,
        settings: normalizeSettings({ ...prev.settings, ...patch }),
        settingsUpdatedAtMillis: Date.now(),
      }));
    },
    [mutateData]
  );

  const addCustomer = useCallback(
    (input: { name: string; phone: string; address?: string; note?: string }) => {
      const name = input.name.trim();
      const phone = input.phone.trim();
      if (!name) return { ok: false, error: 'কাস্টমারের নাম দিন' };
      const now = Date.now();
      const customer: Customer = {
        id: generateId('cust'),
        name,
        phone,
        address: (input.address || '').trim(),
        note: (input.note || '').trim(),
        isDeleted: false,
        createdAtMillis: now,
        updatedAtMillis: now,
      };
      mutateData((prev) => ({
        ...prev,
        customers: [customer, ...prev.customers],
        auditHistory: [
          {
            id: generateId('audit'),
            action: 'CUSTOMER_ADDED',
            summary: `নতুন কাস্টমার যোগ: ${customer.name}`,
            createdAtMillis: now,
          },
          ...prev.auditHistory,
        ].slice(0, 200),
      }));
      return { ok: true, customer };
    },
    [mutateData]
  );

  const updateCustomer = useCallback(
    (id: string, patch: Partial<Pick<Customer, 'name' | 'phone' | 'address' | 'note'>>) => {
      const now = Date.now();
      mutateData((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAtMillis: now } : c
        ),
      }));
    },
    [mutateData]
  );

  const softDeleteCustomer = useCallback(
    (id: string) => {
      const now = Date.now();
      mutateData((prev) => {
        const cust = prev.customers.find((c) => c.id === id);
        return {
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === id ? { ...c, isDeleted: true, deletedAtMillis: now, updatedAtMillis: now } : c
          ),
          auditHistory: cust
            ? [
                {
                  id: generateId('audit'),
                  action: 'CUSTOMER_TRASHED',
                  summary: `কাস্টমার ট্র্যাশে পাঠানো হয়েছে: ${cust.name}`,
                  createdAtMillis: now,
                },
                ...prev.auditHistory,
              ].slice(0, 200)
            : prev.auditHistory,
        };
      });
    },
    [mutateData]
  );

  const restoreCustomer = useCallback(
    (id: string) => {
      const now = Date.now();
      mutateData((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === id ? { ...c, isDeleted: false, deletedAtMillis: undefined, updatedAtMillis: now } : c
        ),
      }));
    },
    [mutateData]
  );

  const permanentlyDeleteCustomer = useCallback(
    (id: string) => {
      const now = Date.now();
      mutateData((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== id),
        tombstones: [...prev.tombstones, { id, deletedAtMillis: now }],
      }));
    },
    [mutateData]
  );

  const addDueEntry = useCallback(
    (input: {
      customerId: string;
      amount: number;
      entryDateEpochDay: number;
      repaymentDateEpochDay: number;
      reminderEnabled: boolean;
      note?: string;
    }) => {
      const amount = Math.round(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { ok: false, error: 'সঠিক টাকার পরিমাণ লিখুন' };
      }
      const now = Date.now();
      const dueId = generateId('due');
      const txId = generateId('tx');
      const receiptNo = `BK-${String(now).slice(-6)}`;
      const entry: DueEntry = {
        id: dueId,
        customerId: input.customerId,
        totalAmount: amount,
        paidAmount: 0,
        remainingAmount: amount,
        entryDateEpochDay: input.entryDateEpochDay,
        repaymentDateEpochDay: input.repaymentDateEpochDay,
        reminderEnabled: input.reminderEnabled,
        note: (input.note || '').trim(),
        status: 'UNPAID',
        isDeleted: false,
        createdAtMillis: now,
        updatedAtMillis: now,
      };
      const tx: LedgerTransaction = {
        id: txId,
        customerId: input.customerId,
        dueEntryId: dueId,
        type: 'DUE_ADDED',
        amount,
        note: (input.note || '').trim() || 'বাকি বিক্রয় / ধার',
        entryDateEpochDay: input.entryDateEpochDay,
        entryTimeHHmm: currentDhakaTimeHHmm(),
        receiptNo,
        requestToken: generateId('req'),
        isDeleted: false,
        createdAtMillis: now,
        updatedAtMillis: now,
      };
      mutateData((prev) => {
        const custName = prev.customers.find((c) => c.id === input.customerId)?.name || 'কাস্টমার';
        return {
          ...prev,
          dueEntries: [entry, ...prev.dueEntries],
          transactions: [tx, ...prev.transactions],
          auditHistory: [
            {
              id: generateId('audit'),
              action: 'DUE_ADDED',
              summary: `${custName}-এর নামে ${amount} টাকা বাকি যোগ`,
              createdAtMillis: now,
            },
            ...prev.auditHistory,
          ].slice(0, 200),
        };
      });
      return { ok: true, transaction: tx };
    },
    [mutateData]
  );

  const receivePayment = useCallback(
    (input: {
      customerId: string;
      amount: number;
      paymentMethod: PaymentMethod;
      entryDateEpochDay: number;
      note?: string;
    }) => {
      const amount = Math.round(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { ok: false, error: 'সঠিক টাকার পরিমাণ লিখুন' };
      }
      const now = Date.now();
      const txId = generateId('tx');
      const receiptNo = `RC-${String(now).slice(-6)}`;
      const tx: LedgerTransaction = {
        id: txId,
        customerId: input.customerId,
        type: 'PAYMENT_RECEIVED',
        amount,
        paymentMethod: input.paymentMethod,
        note: (input.note || '').trim() || 'বাকি আদায়',
        entryDateEpochDay: input.entryDateEpochDay,
        entryTimeHHmm: currentDhakaTimeHHmm(),
        receiptNo,
        requestToken: generateId('req'),
        isDeleted: false,
        createdAtMillis: now,
        updatedAtMillis: now,
      };
      mutateData((prev) => {
        let remainingToAllocate = amount;
        const newAllocs: PaymentAllocation[] = [];
        const sortedDues = [...prev.dueEntries]
          .filter((d) => !d.isDeleted && d.customerId === input.customerId && d.remainingAmount > 0)
          .sort((a, b) => a.entryDateEpochDay - b.entryDateEpochDay || a.createdAtMillis - b.createdAtMillis);

        const updatedDueMap = new Map<string, DueEntry>();
        for (const d of sortedDues) {
          if (remainingToAllocate <= 0) break;
          const take = Math.min(remainingToAllocate, d.remainingAmount);
          remainingToAllocate -= take;
          const nextPaid = d.paidAmount + take;
          const nextRem = Math.max(0, d.totalAmount - nextPaid);
          updatedDueMap.set(d.id, {
            ...d,
            paidAmount: nextPaid,
            remainingAmount: nextRem,
            status: nextRem === 0 ? 'PAID' : 'PARTIAL',
            updatedAtMillis: now,
          });
          newAllocs.push({
            id: generateId('alloc'),
            transactionId: txId,
            dueEntryId: d.id,
            amount: take,
            createdAtMillis: now,
          });
        }

        const custName = prev.customers.find((c) => c.id === input.customerId)?.name || 'কাস্টমার';
        return {
          ...prev,
          dueEntries: prev.dueEntries.map((d) => updatedDueMap.get(d.id) ?? d),
          transactions: [tx, ...prev.transactions],
          allocations: [...newAllocs, ...prev.allocations],
          auditHistory: [
            {
              id: generateId('audit'),
              action: 'PAYMENT_RECEIVED',
              summary: `${custName} থেকে ${amount} টাকা আদায় (${receiptNo})`,
              createdAtMillis: now,
            },
            ...prev.auditHistory,
          ].slice(0, 200),
        };
      });
      return { ok: true, transaction: tx };
    },
    [mutateData]
  );

  const addCashbookEntry = useCallback(
    (input: { type: 'CASH_IN' | 'EXPENSE'; amount: number; entryDateEpochDay: number; note?: string }) => {
      const amount = Math.round(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { ok: false, error: 'সঠিক টাকার পরিমাণ লিখুন' };
      }
      const now = Date.now();
      const tx: LedgerTransaction = {
        id: generateId('tx'),
        type: input.type,
        amount,
        note: (input.note || '').trim() || (input.type === 'CASH_IN' ? 'দৈনিক আয়' : 'দৈনিক খরচ'),
        entryDateEpochDay: input.entryDateEpochDay,
        entryTimeHHmm: currentDhakaTimeHHmm(),
        receiptNo: `CB-${String(now).slice(-6)}`,
        requestToken: generateId('req'),
        isDeleted: false,
        createdAtMillis: now,
        updatedAtMillis: now,
      };
      mutateData((prev) => ({
        ...prev,
        transactions: [tx, ...prev.transactions],
      }));
      return { ok: true, transaction: tx };
    },
    [mutateData]
  );

  const editTransaction = useCallback(
    (id: string, patch: { amount?: number; note?: string; entryDateEpochDay?: number }) => {
      const now = Date.now();
      mutateData((prev) => {
        const target = prev.transactions.find((t) => t.id === id);
        if (!target) return prev;
        const nextAmount = patch.amount !== undefined ? Math.max(1, Math.round(patch.amount)) : target.amount;
        const nextDues =
          target.type === 'DUE_ADDED' && target.dueEntryId
            ? prev.dueEntries.map((d) => {
                if (d.id !== target.dueEntryId) return d;
                const rem = Math.max(0, nextAmount - d.paidAmount);
                return {
                  ...d,
                  totalAmount: nextAmount,
                  remainingAmount: rem,
                  status: (rem === 0 ? 'PAID' : d.paidAmount > 0 ? 'PARTIAL' : 'UNPAID') as DueEntry['status'],
                  entryDateEpochDay: patch.entryDateEpochDay ?? d.entryDateEpochDay,
                  note: patch.note ?? d.note,
                  updatedAtMillis: now,
                };
              })
            : prev.dueEntries;

        return {
          ...prev,
          dueEntries: nextDues,
          transactions: prev.transactions.map((t) =>
            t.id === id
              ? {
                  ...t,
                  amount: nextAmount,
                  note: patch.note ?? t.note,
                  entryDateEpochDay: patch.entryDateEpochDay ?? t.entryDateEpochDay,
                  updatedAtMillis: now,
                }
              : t
          ),
        };
      });
    },
    [mutateData]
  );

  const softDeleteTransaction = useCallback(
    (id: string) => {
      const now = Date.now();
      mutateData((prev) => {
        const tx = prev.transactions.find((t) => t.id === id);
        if (!tx) return prev;
        let nextDues = prev.dueEntries;
        if (tx.type === 'DUE_ADDED' && tx.dueEntryId) {
          nextDues = nextDues.map((d) =>
            d.id === tx.dueEntryId ? { ...d, isDeleted: true, deletedAtMillis: now, updatedAtMillis: now } : d
          );
        }
        return {
          ...prev,
          dueEntries: nextDues,
          transactions: prev.transactions.map((t) =>
            t.id === id ? { ...t, isDeleted: true, deletedAtMillis: now, updatedAtMillis: now } : t
          ),
        };
      });
    },
    [mutateData]
  );

  const restoreTransaction = useCallback(
    (id: string) => {
      const now = Date.now();
      mutateData((prev) => {
        const tx = prev.transactions.find((t) => t.id === id);
        if (!tx) return prev;
        let nextDues = prev.dueEntries;
        if (tx.type === 'DUE_ADDED' && tx.dueEntryId) {
          nextDues = nextDues.map((d) =>
            d.id === tx.dueEntryId ? { ...d, isDeleted: false, deletedAtMillis: undefined, updatedAtMillis: now } : d
          );
        }
        return {
          ...prev,
          dueEntries: nextDues,
          transactions: prev.transactions.map((t) =>
            t.id === id ? { ...t, isDeleted: false, deletedAtMillis: undefined, updatedAtMillis: now } : t
          ),
        };
      });
    },
    [mutateData]
  );

  const permanentlyDeleteTransaction = useCallback(
    (id: string) => {
      const now = Date.now();
      mutateData((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
        tombstones: [...prev.tombstones, { id, deletedAtMillis: now }],
      }));
    },
    [mutateData]
  );

  const exportBackupJson = useCallback(() => {
    const now = Date.now();
    updateSettings({ lastBackupMillis: now });
    return JSON.stringify(
      {
        app: 'Baki Khata',
        version: '2.0.0',
        exportedAtMillis: now,
        accountPhone: account?.phone,
        data,
      },
      null,
      2
    );
  }, [account?.phone, data, updateSettings]);

  const importBackupJson = useCallback(
    (rawJson: string): ActionResult => {
      try {
        const parsed = JSON.parse(rawJson) as { data?: Partial<LedgerDataState> } & Partial<LedgerDataState>;
        const payload = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
        if (!Array.isArray(payload.customers) || !Array.isArray(payload.transactions)) {
          return { ok: false, error: 'সঠিক বাকির খাতা ব্যাকআপ ফাইল নয়।' };
        }
        mutateData((prev) => ({
          ...prev,
          customers: payload.customers || prev.customers,
          dueEntries: Array.isArray(payload.dueEntries) ? payload.dueEntries : prev.dueEntries,
          transactions: payload.transactions || prev.transactions,
          allocations: Array.isArray(payload.allocations) ? payload.allocations : prev.allocations,
          auditHistory: Array.isArray(payload.auditHistory) ? payload.auditHistory : prev.auditHistory,
          settings: payload.settings ? normalizeSettings(payload.settings) : prev.settings,
          settingsUpdatedAtMillis: Date.now(),
        }));
        return { ok: true };
      } catch {
        return { ok: false, error: 'JSON ফাইল পড়া যায়নি।' };
      }
    },
    [mutateData]
  );

  const activeCustomers = useMemo(() => data.customers.filter((c) => !c.isDeleted), [data.customers]);
  const activeDueEntries = useMemo(() => data.dueEntries.filter((d) => !d.isDeleted), [data.dueEntries]);
  const activeTransactions = useMemo(
    () =>
      [...data.transactions]
        .filter((t) => !t.isDeleted)
        .sort((a, b) => b.createdAtMillis - a.createdAtMillis),
    [data.transactions]
  );

  const customerBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of activeCustomers) {
      map.set(c.id, 0);
    }
    for (const t of activeTransactions) {
      if (!t.customerId) continue;
      if (t.type === 'DUE_ADDED') {
        map.set(t.customerId, (map.get(t.customerId) ?? 0) + t.amount);
      } else if (t.type === 'PAYMENT_RECEIVED') {
        map.set(t.customerId, (map.get(t.customerId) ?? 0) - t.amount);
      }
    }
    return map;
  }, [activeCustomers, activeTransactions]);

  const dashboardMetrics = useMemo<DashboardMetrics>(() => {
    let totalDue = 0;
    let dueCustomerCount = 0;
    for (const bal of customerBalances.values()) {
      if (bal > 0) {
        totalDue += bal;
        dueCustomerCount += 1;
      }
    }

    let totalCollected = 0;
    let todayDue = 0;
    let todayCollected = 0;
    let todayCashIn = 0;
    let todayExpense = 0;

    for (const t of activeTransactions) {
      if (t.type === 'PAYMENT_RECEIVED') {
        totalCollected += t.amount;
        if (t.entryDateEpochDay === todayEpochDay) todayCollected += t.amount;
      } else if (t.type === 'DUE_ADDED' && t.entryDateEpochDay === todayEpochDay) {
        todayDue += t.amount;
      } else if (t.type === 'CASH_IN' && t.entryDateEpochDay === todayEpochDay) {
        todayCashIn += t.amount;
      } else if (t.type === 'EXPENSE' && t.entryDateEpochDay === todayEpochDay) {
        todayExpense += t.amount;
      }
    }

    let overdueCount = 0;
    let dueTodayCount = 0;
    let upcomingCount = 0;
    for (const d of activeDueEntries) {
      if (d.remainingAmount <= 0 || !d.reminderEnabled) continue;
      if (d.repaymentDateEpochDay < todayEpochDay) overdueCount += 1;
      else if (d.repaymentDateEpochDay === todayEpochDay) dueTodayCount += 1;
      else upcomingCount += 1;
    }

    return {
      totalDue,
      totalCollected,
      todayDue,
      todayCollected,
      todayCashIn,
      todayExpense,
      overdueCount,
      dueTodayCount,
      upcomingCount,
      customerCount: activeCustomers.length,
      dueCustomerCount,
    };
  }, [activeCustomers.length, activeDueEntries, activeTransactions, customerBalances, todayEpochDay]);

  const value: LedgerContextValue = {
    account,
    sessionReady,
    isLocked,
    justRegisteredCodes,
    justRegisteredLoginCode,
    dismissJustRegisteredCodes: () => {
      setJustRegisteredCodes(null);
      setJustRegisteredLoginCode(null);
    },
    registerAccount,
    loginAccount,
    loginWithCode,
    recoverPin,
    unlockWithPin,
    unlockWithCode,
    lockNow,
    logout,
    changePin,
    regenerateLoginCode,
    regenerateRecoveryCodes,
    updateProfile,
    customers: data.customers,
    activeCustomers,
    dueEntries: data.dueEntries,
    activeDueEntries,
    transactions: data.transactions,
    activeTransactions,
    allocations: data.allocations,
    auditHistory: data.auditHistory,
    settings: data.settings,
    todayEpochDay,
    dashboardMetrics,
    customerBalances,
    syncStatus,
    pendingOfflineSync,
    syncNow,
    updateSettings,
    addCustomer,
    updateCustomer,
    softDeleteCustomer,
    restoreCustomer,
    permanentlyDeleteCustomer,
    addDueEntry,
    receivePayment,
    addCashbookEntry,
    editTransaction,
    softDeleteTransaction,
    restoreTransaction,
    permanentlyDeleteTransaction,
    exportBackupJson,
    importBackupJson,
  };

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

export function useLedger(): LedgerContextValue {
  const ctx = useContext(LedgerContext);
  if (!ctx) throw new Error('useLedger must be used inside LedgerProvider');
  return ctx;
}
