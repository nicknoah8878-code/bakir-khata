import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Phone, ShieldCheck, Store, User as UserIcon } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { bnToEnDigits, validateBdPhone } from '../utils/numbers';

export function AuthScreen() {
  const { registerAccount, loginAccount, loginWithCode, recoverPin } = useLedger();

  const [tab, setTab] = useState<'login' | 'register' | 'recover'>('login');
  const [loginMethod, setLoginMethod] = useState<'pin' | 'code'>('pin');
  const [registerMethod, setRegisterMethod] = useState<'PIN' | 'CODE_ONLY'>('PIN');

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [loginCode, setLoginCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [showPin, setShowPin] = useState(false);

  const [phoneError, setPhoneError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (!val.trim()) {
      setPhoneError('');
      return;
    }
    const check = validateBdPhone(val, false);
    setPhoneError(check.ok ? '' : check.error);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    if (loginMethod === 'code') {
      const cleanCode = loginCode.trim().toUpperCase();
      if (!cleanCode) {
        setFormError('লগইন কোড লিখুন (যেমন: BK-XXXX-XXXX)');
        return;
      }
      let cleanPhone: string | undefined;
      if (phone.trim()) {
        const pCheck = validateBdPhone(phone, true);
        if (!pCheck.ok) {
          setPhoneError(pCheck.error);
          return;
        }
        cleanPhone = pCheck.phone;
      }
      setLoading(true);
      const res = await loginWithCode({ phone: cleanPhone, code: cleanCode });
      setLoading(false);
      if (!res.ok) setFormError(res.error || 'লগইন ব্যর্থ হয়েছে');
      return;
    }

    const pCheck = validateBdPhone(phone, true);
    if (!pCheck.ok) {
      setPhoneError(pCheck.error);
      return;
    }
    const cleanPin = bnToEnDigits(pin).trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      setFormError('পিন অবশ্যই ৪ ডিজিটের (৪টি সংখ্যা) হতে হবে');
      return;
    }
    setLoading(true);
    const res = await loginAccount({ phone: pCheck.phone, pin: cleanPin });
    setLoading(false);
    if (!res.ok) setFormError(res.error || 'লগইন ব্যর্থ হয়েছে');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');
    if (!name.trim()) {
      setFormError('নাম দেওয়া আবশ্যক');
      return;
    }
    const pCheck = validateBdPhone(phone, true);
    if (!pCheck.ok) {
      setPhoneError(pCheck.error);
      return;
    }

    if (registerMethod === 'PIN') {
      const cleanPin = bnToEnDigits(pin).trim();
      const cleanConfirm = bnToEnDigits(confirmPin).trim();
      if (!/^\d{4}$/.test(cleanPin)) {
        setFormError('পিন অবশ্যই ৪ ডিজিটের (৪টি সংখ্যা) হতে হবে');
        return;
      }
      if (cleanPin !== cleanConfirm) {
        setFormError('দুটি পিন একরকম হয়নি!');
        return;
      }
      setLoading(true);
      const res = await registerAccount({
        name: name.trim(),
        businessName: businessName.trim() || `${name.trim()}-এর দোকান`,
        phone: pCheck.phone,
        authMode: 'PIN',
        pin: cleanPin,
        confirmPin: cleanConfirm,
      });
      setLoading(false);
      if (!res.ok) setFormError(res.error || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে');
      return;
    }

    setLoading(true);
    const res = await registerAccount({
      name: name.trim(),
      businessName: businessName.trim() || `${name.trim()}-এর দোকান`,
      phone: pCheck.phone,
      authMode: 'CODE_ONLY',
    });
    setLoading(false);
    if (!res.ok) setFormError(res.error || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে');
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');
    const pCheck = validateBdPhone(phone, true);
    if (!pCheck.ok) {
      setPhoneError(pCheck.error);
      return;
    }
    if (!recoveryCode.trim()) {
      setFormError('রিকভারি কোড দিন');
      return;
    }
    const cleanPin = bnToEnDigits(pin).trim();
    const cleanConfirm = bnToEnDigits(confirmPin).trim();
    if (!/^\d{4}$/.test(cleanPin)) {
      setFormError('নতুন পিন অবশ্যই ৪ ডিজিটের হতে হবে');
      return;
    }
    if (cleanPin !== cleanConfirm) {
      setFormError('নতুন পিন ও নিশ্চিত পিন একরকম হয়নি!');
      return;
    }
    setLoading(true);
    const res = await recoverPin({
      phone: pCheck.phone,
      recoveryCode: recoveryCode.trim().toUpperCase(),
      newPin: cleanPin,
      confirmPin: cleanConfirm,
    });
    setLoading(false);
    if (!res.ok) {
      setFormError(res.error || 'পিন রিসেট ব্যর্থ হয়েছে');
    } else {
      setSuccessMsg('পিন সফলভাবে পুনরুদ্ধার হয়েছে!');
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF3F8] dark:bg-[#0B1114] text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center px-4 py-8">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl overflow-hidden shadow-md">
        <div className="bg-gradient-to-br from-[#133A63] via-[#1B4E8A] to-[#0F766E] text-white px-6 py-6 flex flex-col items-center text-center">
          <img
            src="/images/baki_khata_logo.png"
            alt="বাকির খাতা লোগো"
            className="w-18 h-18 rounded-2xl object-cover ring-2 ring-white/30 bg-white/10 mb-3"
          />
          <h1 className="text-2xl font-bold tracking-tight">বাকির খাতা</h1>
          <p className="text-xs font-medium text-sky-100 mt-0.5">
            Baki Khata · ব্যবসায়িক হিসাব ও কাস্টমার লেজার
          </p>
          <p className="text-[11px] text-sky-100/85 mt-1">তৈরি করেছেন: শাহারিয়া</p>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          {/* Primary Segmented Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setFormError('');
                setPhoneError('');
              }}
              className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                tab === 'login'
                  ? 'bg-[#164273] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              লগইন
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setFormError('');
                setPhoneError('');
              }}
              className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                tab === 'register'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              নতুন অ্যাকাউন্ট
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('recover');
                setFormError('');
                setPhoneError('');
              }}
              className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                tab === 'recover'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              পিন রিসেট
            </button>
          </div>

          {formError && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-red-700 dark:text-red-300">
              {formError}
            </div>
          )}
          {successMsg && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-300">
              {successMsg}
            </div>
          )}

          <form
            onSubmit={
              tab === 'login' ? handleLogin : tab === 'register' ? handleRegister : handleRecover
            }
            className="space-y-4"
          >
            {tab === 'login' && (
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod('pin');
                    setFormError('');
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    loginMethod === 'pin'
                      ? 'bg-white dark:bg-slate-900 text-[#164273] dark:text-sky-300 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  ফোন + ৪ ডিজিট পিন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMethod('code');
                    setFormError('');
                  }}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                    loginMethod === 'code'
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-500'
                  }`}
                >
                  কোড দিয়ে লগইন
                </button>
              </div>
            )}

            {tab === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setRegisterMethod('PIN')}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                      registerMethod === 'PIN'
                        ? 'bg-white dark:bg-slate-900 text-[#164273] dark:text-sky-300 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    পিন + লগইন কোড
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegisterMethod('CODE_ONLY')}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                      registerMethod === 'CODE_ONLY'
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    শুধু লগইন কোড (পিন ছাড়া)
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    আপনার নাম *
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="যেমন: মোঃ রহিম উদ্দিন"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#164273]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    দোকান / ব্যবসার নাম
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="যেমন: মেসার্স রহমান স্টোর"
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#164273]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                মোবাইল নম্বর {tab === 'login' && loginMethod === 'code' ? '(ঐচ্ছিক)' : '(১১ সংখ্যা) *'}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono-num text-sm focus:outline-none focus:ring-2 focus:ring-[#164273]"
                  required={!(tab === 'login' && loginMethod === 'code')}
                />
              </div>
              {phoneError && <p className="mt-1 text-xs text-red-600">{phoneError}</p>}
            </div>

            {tab === 'login' && loginMethod === 'code' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  স্থায়ী লগইন কোড *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={loginCode}
                    onChange={(e) => setLoginCode(e.target.value)}
                    placeholder="BK-XXXX-XXXX"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono-num text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    required
                  />
                </div>
              </div>
            )}

            {tab === 'recover' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  রিকভারি কোড *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-rose-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="BK-XXXX-XXXX"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono-num text-sm uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>
              </div>
            )}

            {((tab === 'login' && loginMethod === 'pin') ||
              (tab === 'register' && registerMethod === 'PIN') ||
              tab === 'recover') && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {tab === 'recover' ? 'নতুন ৪ ডিজিটের পিন *' : '৪ ডিজিটের পিন *'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="৪ সংখ্যার পিন লিখুন"
                    className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono-num text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-[#164273]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="পিন দেখুন"
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {((tab === 'register' && registerMethod === 'PIN') || tab === 'recover') && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  পিন নিশ্চিত করুন *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    maxLength={4}
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value)}
                    placeholder="আবার ৪ সংখ্যার পিন লিখুন"
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 font-mono-num text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-[#164273]"
                    required
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full min-h-[48px] rounded-xl disabled:opacity-60 text-white font-semibold text-sm transition-colors ${
                tab === 'register' || (tab === 'login' && loginMethod === 'code')
                  ? 'bg-emerald-700 hover:bg-emerald-800'
                  : tab === 'recover'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-[#164273] hover:bg-[#1B4E8A]'
              }`}
            >
              {loading
                ? 'অপেক্ষা করুন...'
                : tab === 'login'
                ? loginMethod === 'code'
                  ? 'কোড দিয়ে লগইন করুন'
                  : 'লগইন করুন'
                : tab === 'register'
                ? registerMethod === 'CODE_ONLY'
                  ? 'কোডসহ অ্যাকাউন্ট খুলুন'
                  : 'অ্যাকাউন্ট তৈরি করুন'
                : 'নতুন পিন সেট করুন'}
            </button>
          </form>

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 flex items-center gap-2.5 text-[11px] text-slate-600 dark:text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              পিন অথবা স্থায়ী লগইন কোড—যেকোনো একটিতে লগইন করলেই আপনার সব তথ্য স্বয়ংক্রিয়ভাবে সিঙ্ক ও সংরক্ষিত থাকবে।
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
