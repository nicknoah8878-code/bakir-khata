import React, { useMemo, useState } from 'react';
import { Bell, BellRing, CheckCircle2, Clock, MessageSquare, Phone } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { ReminderCategory } from '../types/ledger';
import { formatDateReadable } from '../utils/dhaka';
import { getNotificationPermission, requestNotificationPermission, showAppNotification } from '../utils/notifications';
import { enToBnDigits, formatTaka } from '../utils/numbers';

interface RemindersScreenProps {
  initialCategory?: ReminderCategory;
  onReceivePayment: (customerId: string) => void;
  onSelectCustomer: (customerId: string) => void;
}

export function RemindersScreen({
  initialCategory = 'ALL',
  onReceivePayment,
  onSelectCustomer,
}: RemindersScreenProps) {
  const { account, activeCustomers, activeDueEntries, settings, todayEpochDay, updateSettings } = useLedger();
  const [category, setCategory] = useState<ReminderCategory>(initialCategory);
  const [permState, setPermState] = useState(() => getNotificationPermission());
  const [testMsg, setTestMsg] = useState('');

  const custMap = useMemo(() => new Map(activeCustomers.map((c) => [c.id, c])), [activeCustomers]);

  const items = useMemo(() => {
    return activeDueEntries
      .filter((d) => d.remainingAmount > 0 && d.reminderEnabled)
      .filter((d) => {
        if (category === 'OVERDUE') return d.repaymentDateEpochDay < todayEpochDay;
        if (category === 'TODAY') return d.repaymentDateEpochDay === todayEpochDay;
        if (category === 'UPCOMING') return d.repaymentDateEpochDay > todayEpochDay;
        return true;
      })
      .sort((a, b) => a.repaymentDateEpochDay - b.repaymentDateEpochDay);
  }, [activeDueEntries, category, todayEpochDay]);

  const handleEnableNotifs = async () => {
    const res = await requestNotificationPermission();
    setPermState(res);
    if (res === 'granted') {
      updateSettings({ notificationsEnabled: true });
      await showAppNotification(
        'বাকির খাতা নোটিফিকেশন চালু',
        'দৈনিক তাগাদা ও বকেয়া রিমাইন্ডার সক্রিয় করা হয়েছে।'
      );
      setTestMsg('নোটিফিকেশন অনুমতি সফলভাবে চালু হয়েছে!');
    } else {
      setTestMsg('ব্রাউজারে নোটিফিকেশন অনুমতি পাওয়া যায়নি।');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-600" />
            <span>বকেয়া রিমাইন্ডার ও তাগাদা</span>
          </h2>
          <p className="text-xs text-slate-500">কাস্টমারদের পরিশোধের তারিখ অনুযায়ী তাগাদা পাঠান</p>
        </div>
        {permState !== 'granted' && (
          <button
            type="button"
            onClick={() => void handleEnableNotifs()}
            className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <BellRing className="w-4 h-4" />
            <span>নোটিফিকেশন চালু করুন</span>
          </button>
        )}
      </div>

      {testMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          {testMsg}
        </div>
      )}

      <div className="grid grid-cols-4 gap-1 p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
        {[
          { id: 'ALL', label: 'সব' },
          { id: 'OVERDUE', label: 'মেয়াদোত্তীর্ণ' },
          { id: 'TODAY', label: 'আজ' },
          { id: 'UPCOMING', label: 'আসন্ন' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setCategory(t.id as ReminderCategory)}
            className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
              category === t.id ? 'bg-[#164273] text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
          <p className="text-sm font-bold">এই ক্যাটাগরিতে কোনো বকেয়া রিমাইন্ডার নেই</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((d) => {
            const cust = custMap.get(d.customerId);
            const isOverdue = d.repaymentDateEpochDay < todayEpochDay;
            const isToday = d.repaymentDateEpochDay === todayEpochDay;
            const smsBody = encodeURIComponent(
              settings.syncMessageTemplate
                .replace('{name}', cust?.name || '')
                .replace('{business}', account?.businessName || 'বাকির খাতা')
                .replace('{due}', enToBnDigits(d.remainingAmount))
            );
            return (
              <div
                key={d.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => cust && onSelectCustomer(cust.id)}
                    className="text-sm font-bold text-slate-900 dark:text-white hover:underline"
                  >
                    {cust?.name || 'কাস্টমার'}
                  </button>
                  <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        isOverdue ? 'text-rose-600' : isToday ? 'text-amber-600' : 'text-sky-600'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      {formatDateReadable(d.repaymentDateEpochDay, settings.language)}
                    </span>
                    {d.note ? <span>· {d.note}</span> : null}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold font-mono-num text-rose-600 dark:text-rose-400 mr-1">
                    {formatTaka(d.remainingAmount, settings.language)}
                  </span>
                  {cust?.phone && (
                    <>
                      <a
                        href={`tel:${cust.phone}`}
                        className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                        title="কল করুন"
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                      <a
                        href={`sms:${cust.phone}?body=${smsBody}`}
                        className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-[#164273] dark:text-sky-300"
                        title="SMS তাগাদা"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </a>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onReceivePayment(d.customerId)}
                    className="min-h-[34px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    জমা নিন
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
