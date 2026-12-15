import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { LedgerTransaction, PaymentMethod } from '../types/ledger';
import { currentDhakaEpochDay, dateInputToEpochDay, epochDayToDateInput } from '../utils/dhaka';
import { bnToEnDigits, formatTaka } from '../utils/numbers';

export type LedgerFormState =
  | { mode: 'ADD_DUE'; customerId?: string }
  | { mode: 'RECEIVE_PAYMENT'; customerId?: string }
  | { mode: 'EDIT_TRANSACTION'; transaction: LedgerTransaction };

interface LedgerFormModalProps {
  form: LedgerFormState | null;
  onClose: () => void;
  onPaymentSaved?: (tx: LedgerTransaction) => void;
}

export function LedgerFormModal({ form, onClose, onPaymentSaved }: LedgerFormModalProps) {
  const {
    activeCustomers,
    customerBalances,
    settings,
    addDueEntry,
    receivePayment,
    editTransaction,
  } = useLedger();

  const [customerId, setCustomerId] = useState('');
  const [amount, setAmount] = useState('');
  const [entryDate, setEntryDate] = useState(epochDayToDateInput(currentDhakaEpochDay()));
  const [repayDate, setRepayDate] = useState(epochDayToDateInput(currentDhakaEpochDay() + 7));
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!form) return;
    setError('');
    if (form.mode === 'EDIT_TRANSACTION') {
      setCustomerId(form.transaction.customerId || '');
      setAmount(String(form.transaction.amount));
      setEntryDate(epochDayToDateInput(form.transaction.entryDateEpochDay));
      setNote(form.transaction.note || '');
      return;
    }
    setCustomerId(form.customerId || activeCustomers[0]?.id || '');
    setAmount('');
    const today = currentDhakaEpochDay();
    setEntryDate(epochDayToDateInput(today));
    setRepayDate(epochDayToDateInput(today + 7));
    setReminderEnabled(true);
    setPaymentMethod('CASH');
    setNote('');
  }, [form, activeCustomers]);

  if (!form) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(bnToEnDigits(amount).trim());
    if (!Number.isFinite(num) || num <= 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন');
      return;
    }

    if (form.mode === 'EDIT_TRANSACTION') {
      editTransaction(form.transaction.id, {
        amount: num,
        note: note.trim(),
        entryDateEpochDay: dateInputToEpochDay(entryDate),
      });
      onClose();
      return;
    }

    if (!customerId) {
      setError('কাস্টমার নির্বাচন করুন');
      return;
    }

    if (form.mode === 'ADD_DUE') {
      const res = addDueEntry({
        customerId,
        amount: num,
        entryDateEpochDay: dateInputToEpochDay(entryDate),
        repaymentDateEpochDay: dateInputToEpochDay(repayDate),
        reminderEnabled,
        note,
      });
      if (!res.ok) {
        setError(res.error || 'বাকি যোগ করা যায়নি');
        return;
      }
      onClose();
    } else {
      const res = receivePayment({
        customerId,
        amount: num,
        paymentMethod,
        entryDateEpochDay: dateInputToEpochDay(entryDate),
        note,
      });
      if (!res.ok) {
        setError(res.error || 'টাকা গ্রহণ করা যায়নি');
        return;
      }
      onClose();
      if (res.transaction && onPaymentSaved) {
        onPaymentSaved(res.transaction);
      }
    }
  };

  const title =
    form.mode === 'ADD_DUE'
      ? 'নতুন বাকি যোগ করুন'
      : form.mode === 'RECEIVE_PAYMENT'
      ? 'টাকা গ্রহণ (জমা)'
      : 'লেনদেন সম্পাদনা';

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
        <div
          className={`px-5 py-4 text-white flex items-center justify-between ${
            form.mode === 'ADD_DUE'
              ? 'bg-rose-600'
              : form.mode === 'RECEIVE_PAYMENT'
              ? 'bg-emerald-600'
              : 'bg-[#164273]'
          }`}
        >
          <h3 className="text-base font-bold">{title}</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {form.mode !== 'EDIT_TRANSACTION' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                কাস্টমার নির্বাচন করুন *
              </label>
              {activeCustomers.length === 0 ? (
                <p className="text-xs text-rose-600">প্রথমে কাস্টমার তালিকা থেকে একজন কাস্টমার যোগ করুন।</p>
              ) : (
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  required
                >
                  {activeCustomers.map((c) => {
                    const due = customerBalances.get(c.id) ?? 0;
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} ({formatTaka(due, settings.language)})
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              টাকার পরিমাণ (৳) *
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="যেমন: 500"
              className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num text-base font-bold"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                তারিখ
              </label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-num"
              />
            </div>

            {form.mode === 'ADD_DUE' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  পরিশোধের সম্ভাব্য তারিখ
                </label>
                <input
                  type="date"
                  value={repayDate}
                  onChange={(e) => setRepayDate(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono-num"
                />
              </div>
            )}

            {form.mode === 'RECEIVE_PAYMENT' && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  পেমেন্ট মাধ্যম
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="CASH">নগদ (Cash)</option>
                  <option value="BKASH">বিকাশ (bKash)</option>
                  <option value="NAGAD">নগদ অ্যাপ (Nagad)</option>
                  <option value="ROCKET">রকেট</option>
                  <option value="BANK">ব্যাংক</option>
                </select>
              </div>
            )}
          </div>

          {form.mode === 'ADD_DUE' && (
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="w-4 h-4 rounded accent-[#164273]"
              />
              <span>নির্ধারিত তারিখে রিমাইন্ডার চালু রাখুন</span>
            </label>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              বিবরণ / নোট
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="যেমন: চাল, ডাল বা নগদ পরিশোধ"
              className="w-full min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={form.mode !== 'EDIT_TRANSACTION' && activeCustomers.length === 0}
              className={`flex-1 min-h-[44px] rounded-xl text-white text-xs font-bold disabled:opacity-50 ${
                form.mode === 'ADD_DUE'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : form.mode === 'RECEIVE_PAYMENT'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-[#164273] hover:bg-[#1B4E8A]'
              }`}
            >
              সংরক্ষণ করুন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
