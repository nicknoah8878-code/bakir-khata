import React from 'react';
import { ArrowDownLeft, ArrowLeft, Edit3, Phone, PlusCircle, Receipt, Trash2 } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { LedgerTransaction } from '../types/ledger';
import { formatDateReadable, formatTimeDisplay } from '../utils/dhaka';
import { formatTaka } from '../utils/numbers';

interface CustomerProfileScreenProps {
  customerId: string;
  onBack: () => void;
  onAddDue: (customerId: string) => void;
  onReceivePayment: (customerId: string) => void;
  onEditTransaction: (tx: LedgerTransaction) => void;
  onOpenReceipt: (tx: LedgerTransaction) => void;
}

export function CustomerProfileScreen({
  customerId,
  onBack,
  onAddDue,
  onReceivePayment,
  onEditTransaction,
  onOpenReceipt,
}: CustomerProfileScreenProps) {
  const {
    activeCustomers,
    activeTransactions,
    customerBalances,
    settings,
    softDeleteCustomer,
    softDeleteTransaction,
  } = useLedger();

  const customer = activeCustomers.find((c) => c.id === customerId);
  if (!customer) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm font-semibold">কাস্টমার পাওয়া যায়নি।</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-[#164273] text-white text-xs font-semibold"
        >
          ফিরে যান
        </button>
      </div>
    );
  }

  const balance = customerBalances.get(customer.id) ?? 0;
  const txs = activeTransactions.filter((t) => t.customerId === customer.id);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>তালিকা</span>
        </button>

        <button
          type="button"
          onClick={() => {
            softDeleteCustomer(customer.id);
            onBack();
          }}
          className="min-h-[38px] px-3 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>ট্র্যাশে পাঠান</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{customer.name}</h2>
            <p className="text-xs text-slate-500 font-mono-num flex items-center gap-1 mt-0.5">
              <Phone className="w-3.5 h-3.5" />
              <span>{customer.phone || 'নম্বর নেই'}</span>
              {customer.address ? ` · ${customer.address}` : ''}
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">মোট অবশিষ্ট বকেয়া</div>
            <div
              className={`text-2xl font-bold font-mono-num ${
                balance > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {formatTaka(Math.max(0, balance), settings.language)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onAddDue(customer.id)}
            className="min-h-[44px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            <span>বাকি যোগ</span>
          </button>
          <button
            type="button"
            onClick={() => onReceivePayment(customer.id)}
            className="min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5"
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span>টাকা গ্রহণ</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
        <h3 className="text-sm font-bold">লেনদেনের হিস্ট্রি</h3>
        {txs.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">এখনো কোনো লেনদেন নেই।</p>
        ) : (
          <div className="space-y-2.5">
            {txs.map((tx) => (
              <div
                key={tx.id}
                className="rounded-2xl border border-slate-100 dark:border-slate-800 p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {tx.note}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono-num">
                    {formatDateReadable(tx.entryDateEpochDay, settings.language)} ·{' '}
                    {formatTimeDisplay(tx.entryTimeHHmm, settings.language)}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-sm font-bold font-mono-num ${
                      tx.type === 'DUE_ADDED'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {tx.type === 'DUE_ADDED' ? '+' : '-'} {formatTaka(tx.amount, settings.language)}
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
