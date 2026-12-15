import React, { useState } from 'react';
import { Download, HardDrive, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { formatDateReadable } from '../utils/dhaka';
import { formatTaka } from '../utils/numbers';

export function TrashAndBackupScreen({ mode }: { mode: 'trash' | 'backup' }) {
  const {
    customers,
    transactions,
    auditHistory,
    settings,
    restoreCustomer,
    permanentlyDeleteCustomer,
    restoreTransaction,
    permanentlyDeleteTransaction,
    exportBackupJson,
    importBackupJson,
  } = useLedger();

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const trashedCustomers = customers.filter((c) => c.isDeleted);
  const trashedTransactions = transactions.filter((t) => t.isDeleted);

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baki-khata-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg('ব্যাকআপ JSON ফাইল ডাউনলোড হয়েছে!');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg('');
    setErr('');
    const text = await file.text();
    const res = importBackupJson(text);
    if (res.ok) setMsg('ব্যাকআপ থেকে সফলভাবে তথ্য পুনরুদ্ধার হয়েছে!');
    else setErr(res.error || 'রিস্টোর ব্যর্থ হয়েছে');
  };

  if (mode === 'backup') {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <HardDrive className="w-5 h-5 text-emerald-600" />
            <span>ব্যাকআপ ও পুনরুদ্ধার</span>
          </h2>
          <p className="text-xs text-slate-500">আপনার সব কাস্টমার ও লেনদেন JSON ফাইলে সংরক্ষণ করুন</p>
        </div>

        {msg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            {err}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-bold">ব্যাকআপ ডাউনলোড (.json)</h3>
            <p className="text-xs text-slate-500">সব কাস্টমার, বকেয়া, পেমেন্ট ও সেটিংস একটি ফাইলে ডাউনলোড হবে।</p>
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>JSON ব্যাকআপ ডাউনলোড</span>
            </button>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-bold">ব্যাকআপ ফাইল রিস্টোর</h3>
            <p className="text-xs text-slate-500">আগের সংরক্ষিত JSON ব্যাকআপ ফাইল থেকে সব হিসাব ফিরিয়ে আনুন।</p>
            <label className="w-full min-h-[44px] rounded-xl bg-[#164273] hover:bg-[#1B4E8A] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>JSON ফাইল নির্বাচন করুন</span>
              <input type="file" accept=".json,application/json" onChange={(e) => void handleImportFile(e)} className="hidden" />
            </label>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Trash2 className="w-5 h-5 text-rose-600" />
          <span>ট্র্যাশ ও অডিট হিস্ট্রি</span>
        </h2>
        <p className="text-xs text-slate-500">মুছে ফেলা কাস্টমার বা লেনদেন পুনরুদ্ধার করুন</p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-3">
        <h3 className="text-sm font-bold">বাতিল কাস্টমার ও লেনদেন</h3>
        {trashedCustomers.length === 0 && trashedTransactions.length === 0 ? (
          <p className="text-xs text-slate-500">ট্র্যাশ খালি আছে।</p>
        ) : (
          <div className="space-y-2">
            {trashedCustomers.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold">{c.name} (কাস্টমার)</div>
                  <div className="text-[11px] text-slate-500 font-mono-num">{c.phone}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => restoreCustomer(c.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ফেরত আনুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => permanentlyDeleteCustomer(c.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                  >
                    স্থায়ীভাবে মুছুন
                  </button>
                </div>
              </div>
            ))}
            {trashedTransactions.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold">{t.note}</div>
                  <div className="text-[11px] text-slate-500 font-mono-num">
                    {formatTaka(t.amount, settings.language)} · {formatDateReadable(t.entryDateEpochDay, settings.language)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => restoreTransaction(t.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ফেরত আনুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => permanentlyDeleteTransaction(t.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold"
                  >
                    স্থায়ীভাবে মুছুন
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-2.5">
        <h3 className="text-sm font-bold">সাম্প্রতিক অডিট লগ</h3>
        {auditHistory.length === 0 ? (
          <p className="text-xs text-slate-500">কোনো অডিট রেকর্ড নেই।</p>
        ) : (
          auditHistory.slice(0, 15).map((item) => (
            <div key={item.id} className="text-xs text-slate-600 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800 pb-2">
              {item.summary}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
