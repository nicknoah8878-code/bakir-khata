import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Trash2, Wallet } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { dateInputToEpochDay, epochDayToDateInput, formatDateReadable, formatTimeDisplay } from '../utils/dhaka';
import { bnToEnDigits, formatTaka } from '../utils/numbers';

export function CashbookScreen() {
  const { activeTransactions, dashboardMetrics, settings, todayEpochDay, addCashbookEntry, softDeleteTransaction } =
    useLedger();

  const [type, setType] = useState<'CASH_IN' | 'EXPENSE'>('CASH_IN');
  const [amount, setAmount] = useState('');
  const [dateStr, setDateStr] = useState(epochDayToDateInput(todayEpochDay));
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  const cashbookTxs = activeTransactions.filter((t) => t.type === 'CASH_IN' || t.type === 'EXPENSE');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const num = Number(bnToEnDigits(amount).trim());
    if (!Number.isFinite(num) || num <= 0) {
      setErr('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }
    addCashbookEntry({
      type,
      amount: num,
      entryDateEpochDay: dateInputToEpochDay(dateStr),
      note,
    });
    setAmount('');
    setNote('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Wallet className="w-5 h-5 text-teal-600" />
          <span>দৈনিক ক্যাশবুক (আয় ও ব্যয়)</span>
        </h2>
        <p className="text-xs text-slate-500">দোকানের প্রতিদিনের নগদ আয় ও খরচের হিসাব</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 rounded-2xl p-4">
          <div className="text-xs text-emerald-700 dark:text-emerald-300">আজকের নগদ আয়</div>
          <div className="text-lg font-bold font-mono-num text-emerald-900 dark:text-emerald-100 mt-1">
            {formatTaka(dashboardMetrics.todayCashIn, settings.language)}
          </div>
        </div>
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-2xl p-4">
          <div className="text-xs text-rose-700 dark:text-rose-300">আজকের খরচ</div>
          <div className="text-lg font-bold font-mono-num text-rose-900 dark:text-rose-100 mt-1">
            {formatTaka(dashboardMetrics.todayExpense, settings.language)}
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3.5"
      >
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setType('CASH_IN')}
            className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
              type === 'CASH_IN' ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span>নগদ আয়</span>
          </button>
          <button
            type="button"
            onClick={() => setType('EXPENSE')}
            className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
              type === 'EXPENSE' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>ব্যয় / খরচ</span>
          </button>
        </div>

        {err && <p className="text-xs text-rose-600">{err}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="টাকার পরিমাণ (৳)"
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num text-sm"
            required
          />
          <input
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num text-xs"
          />
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="বিবরণ (যেমন: নগদ বিক্রি বা দোকান ভাড়া)"
          className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
        />

        <button
          type="submit"
          className={`w-full min-h-[44px] rounded-xl text-white text-xs font-bold ${
            type === 'CASH_IN' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
          }`}
        >
          হিসাব যোগ করুন
        </button>
      </form>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-2.5">
        <h3 className="text-sm font-bold">ক্যাশবুক তালিকা</h3>
        {cashbookTxs.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-4">কোনো আয় বা ব্যয় এখনো যোগ করা হয়নি।</p>
        ) : (
          cashbookTxs.map((tx) => (
            <div
              key={tx.id}
              className="rounded-2xl border border-slate-100 dark:border-slate-800 p-3 flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs sm:text-sm font-semibold">{tx.note}</div>
                <div className="text-[11px] text-slate-500 font-mono-num">
                  {formatDateReadable(tx.entryDateEpochDay, settings.language)} ·{' '}
                  {formatTimeDisplay(tx.entryTimeHHmm, settings.language)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-sm font-bold font-mono-num ${
                    tx.type === 'CASH_IN' ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {tx.type === 'CASH_IN' ? '+' : '-'} {formatTaka(tx.amount, settings.language)}
                </span>
                <button
                  type="button"
                  onClick={() => softDeleteTransaction(tx.id)}
                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
