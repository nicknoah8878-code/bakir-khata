import React, { useMemo, useState } from 'react';
import { Phone, Search, UserPlus, Users, X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { CustomerFilter } from '../types/ledger';
import { enToBnDigits, formatTaka } from '../utils/numbers';

interface CustomersScreenProps {
  initialFilter?: CustomerFilter;
  onSelectCustomer: (customerId: string) => void;
  showCreateModal: boolean;
  onCloseCreateModal: () => void;
  onOpenCreateModal: () => void;
}

export function CustomersScreen({
  initialFilter = 'ALL',
  onSelectCustomer,
  showCreateModal,
  onCloseCreateModal,
  onOpenCreateModal,
}: CustomersScreenProps) {
  const { activeCustomers, customerBalances, settings, addCustomer } = useLedger();
  const [filter, setFilter] = useState<CustomerFilter>(initialFilter);
  const [query, setQuery] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeCustomers.filter((c) => {
      const bal = customerBalances.get(c.id) ?? 0;
      if (filter === 'HAS_DUE' && bal <= 0) return false;
      if (filter === 'PAID' && bal > 0) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.phone.includes(q)) return false;
      return true;
    });
  }, [activeCustomers, customerBalances, filter, query]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const res = addCustomer({ name, phone, address, note });
    if (!res.ok) {
      setErr(res.error || 'কাস্টমার যোগ করা যায়নি');
      return;
    }
    setName('');
    setPhone('');
    setAddress('');
    setNote('');
    onCloseCreateModal();
    if (res.customer) onSelectCustomer(res.customer.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-[#164273] dark:text-sky-400" />
            <span>কাস্টমার তালিকা ({enToBnDigits(activeCustomers.length)})</span>
          </h2>
          <p className="text-xs text-slate-500">সকল কাস্টমারের বকেয়া ও লেনদেন দেখুন</p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateModal}
          className="min-h-[42px] px-4 rounded-xl bg-[#164273] hover:bg-[#1B4E8A] text-white text-xs font-bold flex items-center gap-1.5"
        >
          <UserPlus className="w-4 h-4" />
          <span>নতুন কাস্টমার</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="নাম বা মোবাইল নম্বর দিয়ে খুঁজুন..."
            className="w-full min-h-[42px] pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          {[
            { id: 'ALL', label: 'সবাই' },
            { id: 'HAS_DUE', label: 'বাকি আছে' },
            { id: 'PAID', label: 'পরিশোধিত' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id as CustomerFilter)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                filter === f.id ? 'bg-[#164273] text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">কোনো কাস্টমার পাওয়া যায়নি</p>
          <p className="text-xs text-slate-500">উপরের "নতুন কাস্টমার" বোতামে চাপ দিয়ে কাস্টমার যোগ করুন।</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((c) => {
            const bal = customerBalances.get(c.id) ?? 0;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCustomer(c.id)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#164273] rounded-2xl p-4 flex items-center justify-between gap-3 text-left transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{c.name}</div>
                  <div className="text-xs text-slate-500 font-mono-num flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3" />
                    <span>{c.phone || 'নম্বর নেই'}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`text-sm font-bold font-mono-num ${
                      bal > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {formatTaka(Math.max(0, bal), settings.language)}
                  </div>
                  <div className="text-[11px] text-slate-500">{bal > 0 ? 'বকেয়া' : 'পরিশোধিত'}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
            <div className="bg-[#164273] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="text-base font-bold">নতুন কাস্টমার যোগ করুন</h3>
              <button type="button" onClick={onCloseCreateModal} className="p-1 rounded-lg hover:bg-white/15">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3.5">
              {err && <p className="text-xs text-rose-600 font-medium">{err}</p>}
              <div>
                <label className="block text-xs font-semibold mb-1">কাস্টমারের নাম *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="যেমন: করিম মিয়া"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">মোবাইল নম্বর</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono-num text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ঠিকানা</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="ঠিকানা (ঐচ্ছিক)"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">নোট</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="অতিরিক্ত তথ্য"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseCreateModal}
                  className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[42px] rounded-xl bg-[#164273] hover:bg-[#1B4E8A] text-white text-xs font-bold"
                >
                  যোগ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
