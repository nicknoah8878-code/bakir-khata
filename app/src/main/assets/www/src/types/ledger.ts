export type AppLanguage = 'bn' | 'en';
export type AppTheme = 'light' | 'dark' | 'system';

export type CustomerFilter = 'ALL' | 'HAS_DUE' | 'PAID';
export type ReminderCategory = 'ALL' | 'OVERDUE' | 'TODAY' | 'UPCOMING';

export type ShortcutId =
  | 'ADD_DUE'
  | 'RECEIVE_PAYMENT'
  | 'DAILY_INCOME_EXPENSE'
  | 'CUSTOMER_LIST'
  | 'NEW_CUSTOMER'
  | 'PDF_RECEIPT'
  | 'ALL_DUES'
  | 'OVERDUE'
  | 'HISTORY'
  | 'REPORTS'
  | 'CALCULATOR'
  | 'BACKUP'
  | 'TRASH'
  | 'SETTINGS';

export type CustomShortcutAction =
  | 'ADD_DUE'
  | 'RECEIVE_PAYMENT'
  | 'CASH_IN'
  | 'EXPENSE'
  | 'CUSTOMER_PROFILE'
  | 'HISTORY'
  | 'REPORTS'
  | 'REMINDERS'
  | 'CALCULATOR'
  | 'BACKUP';

export type ShortcutColorTheme = 'rose' | 'emerald' | 'teal' | 'amber' | 'violet' | 'sky';

export interface CustomShortcut {
  id: string;
  label: string;
  action: CustomShortcutAction;
  color: ShortcutColorTheme;
  customerId?: string;
}

export interface AuthAccount {
  accountId: string;
  name: string;
  phone: string;
  businessName: string;
  shopPhotoUrl: string;
  firebaseUid: string | null;
  hasPin: boolean;
  loginCode: string | null;
  remainingRecoveryCodes: number;
  savedRecoveryCodes: string[];
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  note: string;
  isDeleted: boolean;
  deletedAtMillis?: number;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface DueEntry {
  id: string;
  customerId: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  entryDateEpochDay: number;
  repaymentDateEpochDay: number;
  reminderEnabled: boolean;
  note: string;
  status: 'UNPAID' | 'PARTIAL' | 'PAID';
  isDeleted: boolean;
  deletedAtMillis?: number;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export type TransactionType = 'DUE_ADDED' | 'PAYMENT_RECEIVED' | 'CASH_IN' | 'EXPENSE';
export type PaymentMethod = 'CASH' | 'BKASH' | 'NAGAD' | 'ROCKET' | 'BANK';

export interface LedgerTransaction {
  id: string;
  customerId?: string;
  dueEntryId?: string;
  type: TransactionType;
  amount: number;
  paymentMethod?: PaymentMethod;
  note: string;
  entryDateEpochDay: number;
  entryTimeHHmm: string;
  receiptNo: string;
  requestToken?: string;
  isDeleted: boolean;
  deletedAtMillis?: number;
  createdAtMillis: number;
  updatedAtMillis: number;
}

export interface PaymentAllocation {
  id: string;
  transactionId: string;
  dueEntryId: string;
  amount: number;
  createdAtMillis: number;
}

export interface AuditLogItem {
  id: string;
  action: string;
  summary: string;
  createdAtMillis: number;
}

export interface Tombstone {
  id: string;
  deletedAtMillis: number;
}

export interface AppSettings {
  language: AppLanguage;
  theme: AppTheme;
  pinLockEnabled: boolean;
  notificationsEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  shortcutOrder: ShortcutId[];
  customShortcuts: CustomShortcut[];
  lastBackupMillis: number;
  lastSyncedMillis: number;
  syncMessageTemplate: string;
}

export interface DashboardMetrics {
  totalDue: number;
  totalCollected: number;
  todayDue: number;
  todayCollected: number;
  todayCashIn: number;
  todayExpense: number;
  overdueCount: number;
  dueTodayCount: number;
  upcomingCount: number;
  customerCount: number;
  dueCustomerCount: number;
}
