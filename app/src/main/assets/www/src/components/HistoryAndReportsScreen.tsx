import React, { useMemo, useState } from 'react';
import { BarChart3, Edit3, History, Receipt, Search, Trash2 } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { LedgerTransaction } from '../types/ledger';
import { formatDateReadable, formatTimeDisplay } from '../utils/dhaka';
import { formatTaka } from '../utils/numbers';

interface HistoryAndReportsScreenProps {
  mode: 'history' | 'reports' | 'receipts';
  onOpenReceipt: (tx: LedgerTransaction) => void;
  onEditTransaction: (tx: LedgerTransaction) => void;
  onSelectCustomer: (customerId: string) => void;
}

export function HistoryAndReportsScreen({
  mode,
  onOpenReceipt,
  onEditTransaction,
  onSelectCustomer,
}: HistoryAndReportsScreenProps) {
  const { activeTransactions, activeCustomers, dashboardMetrics, settings, softDeleteTransaction } = useLedger();
  const [query, setQuery] = useState('');

  const custMap = useMemo(() => new Map(activeCustomers.map((c) => [c.id, c])), [activeCustomers]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeTransactions.filter((tx) => {
      if (mode === 'receipts' && tx.type !== 'PAYMENT_RECEIVED' && tx.type !== 'DUE_ADDED') {
        return false;
      }
      if (!q) return true;
      const custName = tx.customerId ? custMap.get(tx.customerId)?.name.toLowerCase() ?? '' : '';
      return (
        custName.includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        tx.receiptNo.toLowerCase().includes(q)
      );
    });
  }, [activeTransactions, custMap, mode, query]);

  const title =
    mode === 'reports'
      ? 'রিপোর্ট ও সারসংক্ষেপ'
      : mode === 'receipts'
      ? 'পেমেন্ট ও বাকি রসিদ'
      : 'সম্পূর্ণ লেনদেন হিস্ট্রি';

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          {mode === 'reports' ? (
            <BarChart3 className="w-5 h-5 text-violet-600" />
          ) : mode === 'receipts' ? (
            <Receipt className="w-5 h-5 text-emerald-600" />
          ) : (
            <History className="w-5 h-5 text-[#164273] dark:text-sky-400" />
          )}
          <span>{title}</span>
        </h2>
      </div>

      {mode === 'reports' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-500">মোট বকেয়া</div>
            <div className="text-lg font-bold font-mono-num text-rose-600 mt-1">
              {formatTaka(dashboardMetrics.totalDue, settings.language)}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-500">মোট আদায়</div>
            <div className="text-lg font-bold font-mono-num text-emerald-600 mt-1">
              {formatTaka(dashboardMetrics.totalCollected, settings.language)}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-500">আজকের নগদ আয়</div>
            <div className="text-lg font-bold font-mono-num text-teal-600 mt-1">
              {formatTaka(dashboardMetrics.todayCashIn, settings.language)}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
            <div className="text-xs text-slate-500">আজকের খরচ</div>
            <div className="text-lg font-bold font-mono-num text-amber-600 mt-1">
              {formatTaka(dashboardMetrics.todayExpense, settings.language)}
            </div>
          </div>
        </div>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="নাম, বিবরণ বা রসিদ নম্বর দিয়ে খুঁজুন..."
          className="w-full min-h-[42px] pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
        />
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 space-y-2.5">
        {list.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">কোনো লেনদেন পাওয়া যায়নি।</p>
        ) : (
          list.map((tx) => {
            const cust = tx.customerId ? custMap.get(tx.customerId) : undefined;
            const isPositive = tx.type === 'PAYMENT_RECEIVED' || tx.type === 'CASH_IN';
            return (
              <div
                key={tx.id}
                className="rounded-2xl border border-slate-100 dark:border-slate-800 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {cust ? (
                      <button
                        type="button"
                        onClick={() => onSelectCustomer(cust.id)}
                        className="text-xs sm:text-sm font-bold hover:underline truncate"
                      >
                        {cust.name}
                      </button>
                    ) : (
                      <span className="text-xs sm:text-sm font-bold">{tx.note}</span>
                    )}
                    <span className="text-[10px] font-mono-num text-slate-400">{tx.receiptNo}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {tx.note} · {formatDateReadable(tx.entryDateEpochDay, settings.language)} ·{' '}
                    {formatTimeDisplay(tx.entryTimeHHmm, settings.language)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`text-sm font-bold font-mono-num ${
                      isPositive ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {isPositive ? '+' : '-'} {formatTaka(tx.amount, settings.language)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(tx)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                    title="রসিদ"
                  >
                    <Receipt className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                    title="সম্পাদনা"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => softDeleteTransaction(tx.id)}
                    className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500"
                    title="মুছুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
