import React, { useState } from 'react';
import { ArrowLeft, AtSign, Eye, EyeOff, Lock, Moon, Sun, User } from 'lucide-react';
import { APP_LOGO_SVG_DATA } from '../lib/brandAssets';
import { AVATAR_GRADIENTS } from '../data/stickers';

interface AuthScreenProps {
  mode?: 'server' | 'supabase' | 'local';
  hasDeveloper?: boolean;
  hasAdminEnvPasscode?: boolean;
  onLogin: (username: string, password: string) => Promise<void>;
  onRegister: (payload: {
    name: string;
    username: string;
    password: string;
    avatarGradient: string;
    claimDeveloper: boolean;
    adminPasscode?: string;
  }) => Promise<void>;
  onOpenSupabaseSetup?: () => void;
  onToggleTheme: () => void;
  theme: 'dark' | 'light';
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onLogin,
  onRegister,
  onToggleTheme,
  theme,
}) => {
  const [tab, setTab] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [avatarGradient, setAvatarGradient] = useState(AVATAR_GRADIENTS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tab === 'login') {
        await onLogin(username, password);
      } else {
        const cleanName = name.trim();
        if (!cleanName) {
          setError('يرجى إدخال الاسم');
          setLoading(false);
          return;
        }
        await onRegister({
          name: cleanName,
          username,
          password,
          avatarGradient,
          claimDeveloper: false,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ، حاول مرة أخرى');
    } finally {
      setLoading(false);
    }
  };

  const glassInputClass =
    'h-12 w-full rounded-full border border-white/55 bg-white/45 pr-11 pl-4 text-[14.5px] text-slate-900 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_2px_10px_rgba(15,23,42,0.05)] outline-none backdrop-blur-md transition placeholder:text-slate-500/80 focus:border-[var(--sg-accent)]/70 focus:bg-white/65 focus:ring-4 focus:ring-[var(--sg-accent)]/15 dark:border-white/14 dark:bg-white/[0.07] dark:text-white dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_16px_rgba(0,0,0,0.22)] dark:placeholder:text-slate-400/75 dark:focus:border-[var(--sg-accent)]/70 dark:focus:bg-white/[0.11] dark:focus:ring-[var(--sg-accent)]/20';

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-y-auto px-4 py-8">
      {/* Soft ambient liquid glass glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-28 right-[-8%] h-[420px] w-[420px] rounded-full bg-sky-400/24 blur-[90px] dark:bg-[#2AABEE]/16" />
        <div className="absolute -bottom-28 left-[-10%] h-[440px] w-[440px] rounded-full bg-blue-500/20 blur-[95px] dark:bg-indigo-500/14" />
        <div className="absolute left-1/2 top-1/2 h-[320px] w-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-300/15 blur-[85px] dark:bg-cyan-500/8" />
      </div>

      {/* Top floating theme toggle capsule */}
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label={theme === 'dark' ? 'وضع نهاري' : 'وضع ليلي'}
        className="sg-glass-strong sg-no-select fixed left-4 top-4 z-20 flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-slate-700 shadow-md transition active:scale-95 dark:text-slate-200"
      >
        {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-indigo-500" />}
        <span>{theme === 'dark' ? 'نهاري' : 'ليلي'}</span>
      </button>

      <div className="relative z-10 w-full max-w-[400px]">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-3.5">
            <img
              src={APP_LOGO_SVG_DATA}
              alt="سومرگرام"
              referrerPolicy="no-referrer"
              className="h-[84px] w-[84px] rounded-[24px] object-cover shadow-[0_20px_48px_rgba(0,122,255,0.38)] ring-1 ring-white/45 dark:ring-white/18"
            />
          </div>
          <h1 className="mb-6 text-[28px] font-bold tracking-tight text-slate-900 dark:text-white">
            سومرگرام
          </h1>
        </div>

        {/* Liquid Glass Card */}
        <div className="sg-glass-strong rounded-[34px] border border-white/55 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.75)] dark:border-white/14 dark:shadow-[0_28px_70px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] sm:p-7">
          {/* Segmented Glass Capsule Switch */}
          <div className="sg-no-select mb-5 grid grid-cols-2 gap-1 rounded-full border border-white/40 bg-slate-900/[0.06] p-1 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`min-h-[40px] rounded-full text-[13.5px] font-semibold transition-all whitespace-nowrap ${
                tab === 'register'
                  ? 'bg-white/90 text-slate-900 shadow-[0_2px_10px_rgba(15,23,42,0.1)] dark:bg-[#007aff] dark:text-white dark:shadow-[0_4px_14px_rgba(0,122,255,0.35)]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              حساب جديد
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`min-h-[40px] rounded-full text-[13.5px] font-semibold transition-all whitespace-nowrap ${
                tab === 'login'
                  ? 'bg-white/90 text-slate-900 shadow-[0_2px_10px_rgba(15,23,42,0.1)] dark:bg-[#007aff] dark:text-white dark:shadow-[0_4px_14px_rgba(0,122,255,0.35)]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              تسجيل الدخول
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {tab === 'register' && (
              <div className="relative">
                <User className="pointer-events-none absolute right-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-500/80 dark:text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="الاسم الكامل"
                  className={glassInputClass}
                />
              </div>
            )}

            <div className="relative">
              <AtSign className="pointer-events-none absolute right-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-500/80 dark:text-slate-400" />
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="username"
                dir="ltr"
                className={`${glassInputClass} text-left`}
              />
            </div>

            <div className="relative">
              <Lock className="pointer-events-none absolute right-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-500/80 dark:text-slate-400" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="كلمة المرور"
                dir="ltr"
                className={`${glassInputClass} pl-12 text-left`}
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label="إظهار أو إخفاء الرمز"
                className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-900/6 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {tab === 'register' && (
              <div className="flex items-center justify-between px-1.5 pt-1.5">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  لون الحساب
                </span>
                <div className="flex items-center gap-2">
                  {AVATAR_GRADIENTS.slice(0, 6).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setAvatarGradient(g)}
                      className={`h-7 w-7 rounded-full bg-gradient-to-br transition-transform ${g} ${
                        avatarGradient === g
                          ? 'scale-110 ring-2 ring-[#007aff] ring-offset-2 ring-offset-white/80 dark:ring-offset-slate-900'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                      aria-label="اختيار لون"
                    />
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/12 px-4 py-2.5 text-center text-xs font-medium text-rose-700 backdrop-blur-sm dark:text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#1a8cff] to-[#007aff] text-[15px] font-semibold text-white shadow-[0_10px_26px_rgba(0,122,255,0.34),inset_0_1px_0_rgba(255,255,255,0.35)] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
            >
              <span>
                {loading
                  ? 'جاري الدخول...'
                  : tab === 'register'
                    ? 'إنشاء الحساب'
                    : 'دخول'}
              </span>
              {!loading && <ArrowLeft className="h-4 w-4" />}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
