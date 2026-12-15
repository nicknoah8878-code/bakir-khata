import React from 'react';
import { jsPDF } from 'jspdf';
import { Download, Printer, X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { LedgerTransaction } from '../types/ledger';
import { formatDateReadable, formatTimeDisplay } from '../utils/dhaka';
import { formatTaka } from '../utils/numbers';

interface ReceiptModalProps {
  transaction: LedgerTransaction | null;
  onClose: () => void;
}

export function ReceiptModal({ transaction, onClose }: ReceiptModalProps) {
  const { account, activeCustomers, customerBalances, settings } = useLedger();
  if (!transaction) return null;

  const customer = activeCustomers.find((c) => c.id === transaction.customerId);
  const currentDue = customer ? customerBalances.get(customer.id) ?? 0 : 0;

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ unit: 'pt', format: 'a5' });
    doc.setFontSize(16);
    doc.text('Baki Khata - Payment Receipt', 36, 44);
    doc.setFontSize(11);
    doc.text(`Shop: ${account?.businessName || 'Baki Khata'}`, 36, 72);
    doc.text(`Receipt No: ${transaction.receiptNo}`, 36, 92);
    doc.text(`Date: ${formatDateReadable(transaction.entryDateEpochDay, 'en')} (${transaction.entryTimeHHmm})`, 36, 112);
    doc.text(`Customer: ${customer?.name || 'Walk-in'} (${customer?.phone || '-'})`, 36, 138);
    doc.text(`Type: ${transaction.type}`, 36, 160);
    doc.setFontSize(14);
    doc.text(`Amount: BDT ${transaction.amount.toLocaleString('en-IN')}`, 36, 190);
    doc.setFontSize(11);
    doc.text(`Remaining Due: BDT ${Math.max(0, currentDue).toLocaleString('en-IN')}`, 36, 214);
    if (transaction.note) {
      doc.text(`Note: ${transaction.note}`, 36, 236);
    }
    doc.save(`receipt-${transaction.receiptNo}.pdf`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
        <div className="bg-[#164273] text-white px-5 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">ডিজিটাল রসিদ</h3>
            <p className="text-[11px] text-sky-100 font-mono-num">{transaction.receiptNo}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs sm:text-sm">
          <div className="text-center pb-3 border-b border-dashed border-slate-200 dark:border-slate-700">
            <div className="font-bold text-base text-slate-900 dark:text-white">{account?.businessName}</div>
            <div className="text-xs text-slate-500">{account?.phone}</div>
          </div>

          <div className="flex justify-between">
            <span className="text-slate-500">কাস্টমার</span>
            <span className="font-semibold">{customer?.name || 'সাধারণ'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">তারিখ ও সময়</span>
            <span className="font-mono-num text-xs">
              {formatDateReadable(transaction.entryDateEpochDay, settings.language)} ·{' '}
              {formatTimeDisplay(transaction.entryTimeHHmm, settings.language)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">ধরন</span>
            <span className="font-semibold">
              {transaction.type === 'PAYMENT_RECEIVED' ? 'টাকা জমা' : 'বাকি যোগ'}
            </span>
          </div>
          <div className="flex justify-between items-center py-2 border-y border-dashed border-slate-200 dark:border-slate-700">
            <span className="font-bold">মোট টাকা</span>
            <span className="text-lg font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
              {formatTaka(transaction.amount, settings.language)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">বর্তমান অবশিষ্ট বকেয়া</span>
            <span className="font-bold font-mono-num text-rose-600 dark:text-rose-400">
              {formatTaka(Math.max(0, currentDue), settings.language)}
            </span>
          </div>
          {transaction.note && (
            <div className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-800 rounded-xl p-2.5">
              নোট: {transaction.note}
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex-1 min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>PDF রসিদ</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
