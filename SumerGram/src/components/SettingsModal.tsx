import React, { useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  FileArchive,
  Lock,
  Moon,
  Palette,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import { AVATAR_GRADIENTS } from '../data/stickers';
import { downloadApkZipBundle, downloadSqlSchemaFile } from '../lib/apkExporter';
import { compressImageFile, hashPasscode } from '../lib/mediaUtils';
import {
  getSavedSupabaseConfig,
  saveSupabaseConfig,
  testSupabaseConnection,
} from '../lib/supabaseClient';
import { SUPABASE_SCHEMA_SQL } from '../lib/supabaseSchemaSql';
import type { PrivacySettings, SGUser, ThemeMode, WallpaperStyle } from '../types/sumergram';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

type SettingsTab = 'profile' | 'privacy' | 'appearance' | 'supabase' | 'apk';

interface SettingsModalProps {
  currentUser: SGUser | null;
  initialTab?: SettingsTab;
  theme: ThemeMode;
  wallpaper: WallpaperStyle;
  fontSize: number;
  privacy: PrivacySettings;
  onChangeTheme: (t: ThemeMode) => void;
  onChangeWallpaper: (w: WallpaperStyle) => void;
  onChangeFontSize: (s: number) => void;
  onChangePrivacy: (p: PrivacySettings) => void;
  onLockNow: () => void;
  onUpdateProfile?: (patch: {
    name?: string;
    username?: string;
    bio?: string;
    avatarGradient?: string;
    avatarUrl?: string;
  }) => Promise<void>;
  onSupabaseConfigSaved: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  currentUser,
  initialTab = 'profile',
  theme,
  wallpaper,
  fontSize,
  privacy,
  onChangeTheme,
  onChangeWallpaper,
  onChangeFontSize,
  onChangePrivacy,
  onLockNow,
  onUpdateProfile,
  onSupabaseConfigSaved,
  onClose,
}) => {
  const [tab, setTab] = useState<SettingsTab>(
    !currentUser && (initialTab === 'profile' || initialTab === 'appearance' || initialTab === 'privacy')
      ? 'supabase'
      : initialTab
  );

  // Profile fields
  const [name, setName] = useState(currentUser?.name || '');
  const [username, setUsername] = useState(currentUser?.username || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [avatarGradient, setAvatarGradient] = useState(currentUser?.avatarGradient || AVATAR_GRADIENTS[0]);
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [profileMsg, setProfileMsg] = useState('');
  const [copiedUser, setCopiedUser] = useState(false);

  // Privacy passcode fields
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');

  // Supabase fields
  const savedSb = getSavedSupabaseConfig();
  const [sbUrl, setSbUrl] = useState(savedSb?.url || '');
  const [sbKey, setSbKey] = useState(savedSb?.anonKey || '');
  const [sbStatus, setSbStatus] = useState<{ ok?: boolean; text: string } | null>(null);
  const [sbTesting, setSbTesting] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  // APK ZIP
  const [zipLoading, setZipLoading] = useState(false);
  const [zipMsg, setZipMsg] = useState('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateProfile) return;
    setProfileMsg('');
    try {
      await onUpdateProfile({
        name: name.trim(),
        username: username.trim(),
        bio: bio.trim(),
        avatarGradient,
        avatarUrl: avatarUrl.trim() || undefined,
      });
      setProfileMsg('تم حفظ الملف الشخصي بنجاح');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'تعذر الحفظ');
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 512, 0.82);
    setAvatarUrl(compressed);
  };

  const handleCopyUsername = () => {
    if (!currentUser) return;
    navigator.clipboard?.writeText(`@${currentUser.username}`).catch(() => {});
    setCopiedUser(true);
    setTimeout(() => setCopiedUser(false), 1800);
  };

  const handleSetPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      setPinMsg('أدخل رمزاً مكوّناً من 4 أرقام بالضبط');
      return;
    }
    const h = await hashPasscode(newPin);
    onChangePrivacy({ ...privacy, passcodeHash: h });
    setNewPin('');
    setPinMsg('تم تفعيل قفل التطبيق بنجاح');
  };

  const handleTestAndSaveSupabase = async () => {
    if (!sbUrl.trim() || !sbKey.trim()) {
      setSbStatus({ ok: false, text: 'أدخل Project URL و Anon Public Key أولاً' });
      return;
    }
    setSbTesting(true);
    setSbStatus(null);
    const res = await testSupabaseConnection({ url: sbUrl.trim(), anonKey: sbKey.trim() });
    setSbTesting(false);
    setSbStatus({ ok: res.ok, text: res.message });
    if (res.ok) {
      saveSupabaseConfig({ url: sbUrl.trim(), anonKey: sbKey.trim() });
      onSupabaseConfigSaved();
    }
  };

  const handleSaveRawSupabase = () => {
    if (!sbUrl.trim() || !sbKey.trim()) return;
    saveSupabaseConfig({ url: sbUrl.trim(), anonKey: sbKey.trim() });
    setSbStatus({ ok: true, text: 'تم حفظ الإعدادات. أعد تسجيل الدخول للاتصال بسوبربيس.' });
    onSupabaseConfigSaved();
  };

  const handleDownloadZip = async () => {
    setZipLoading(true);
    setZipMsg('');
    const res = await downloadApkZipBundle();
    setZipLoading(false);
    setZipMsg(res.message);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-5">
      <div className="sg-glass-strong sg-pop flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[30px] shadow-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-[var(--sg-glass-hairline)] px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            الإعدادات والملف الشخصي
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-900/6 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Tabs */}
        <div className="sg-no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--sg-glass-hairline)] px-4 py-2.5">
          {currentUser && (
            <>
              <TabBtn
                active={tab === 'profile'}
                onClick={() => setTab('profile')}
                icon={<User className="h-4 w-4" />}
                label="الملف الشخصي"
              />
              <TabBtn
                active={tab === 'privacy'}
                onClick={() => setTab('privacy')}
                icon={<Shield className="h-4 w-4" />}
                label="الخصوصية والقفل"
              />
              <TabBtn
                active={tab === 'appearance'}
                onClick={() => setTab('appearance')}
                icon={<Palette className="h-4 w-4" />}
                label="المظهر"
              />
            </>
          )}
          <TabBtn
            active={tab === 'supabase'}
            onClick={() => setTab('supabase')}
            icon={<Database className="h-4 w-4" />}
            label="سوبربيس"
          />
          <TabBtn
            active={tab === 'apk'}
            onClick={() => setTab('apk')}
            icon={<FileArchive className="h-4 w-4" />}
            label="ملف APK"
          />
        </div>

        <div className="sg-scrollbar flex-1 overflow-y-auto p-5">
          {tab === 'profile' && currentUser && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Telegram-style Large Profile Card */}
              <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-sky-600 via-blue-700 to-indigo-900 p-6 text-center text-white shadow-lg">
                <div className="mx-auto mb-3 inline-block">
                  <Avatar
                    name={name || currentUser.name}
                    imageUrl={avatarUrl || undefined}
                    gradient={avatarGradient}
                    size="xl"
                  />
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <h3 className="text-xl font-bold">{name || currentUser.name}</h3>
                  <VerifiedBadge badge={currentUser.badge} size="lg" />
                </div>
                <button
                  type="button"
                  onClick={handleCopyUsername}
                  className="sg-ltr mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/25"
                >
                  <span>@{currentUser.username}</span>
                  {copiedUser ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                {bio && <p className="mx-auto mt-2.5 max-w-sm text-xs text-white/85">{bio}</p>}
                <div className="mt-3">
                  <label className="cursor-pointer rounded-full bg-white/20 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-white/30">
                    تغيير الصورة
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">الاسم</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 w-full rounded-xl bg-white/75 px-3.5 text-sm outline-none dark:bg-slate-900/55"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">اليوزر</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    dir="ltr"
                    className="h-11 w-full rounded-xl bg-white/75 px-3.5 text-left text-sm outline-none dark:bg-slate-900/55"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">النبذة التعريفية (Bio)</label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="اكتب نبذة قصيرة عنك..."
                  className="w-full rounded-xl bg-white/75 p-3 text-sm outline-none dark:bg-slate-900/55"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-medium text-slate-500">تدرج اللون</span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_GRADIENTS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setAvatarGradient(g)}
                      className={`h-8 w-8 rounded-full bg-gradient-to-br ${g} ${
                        avatarGradient === g ? 'ring-2 ring-sky-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              {profileMsg && (
                <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {profileMsg}
                </div>
              )}

              <button
                type="submit"
                className="h-11 w-full rounded-2xl bg-[#007aff] text-sm font-semibold text-white shadow-md"
              >
                حفظ الملف الشخصي
              </button>
            </form>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              <div className="divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 dark:bg-white/4">
                <label className="flex cursor-pointer items-center justify-between gap-4 p-4">
                  <div>
                    <div className="text-sm font-bold">إخفاء آخر ظهور</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      لن يرى الآخرون توقيت اتصالك الأخير أو حالة متصل الآن.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={privacy.hideLastSeen}
                    onChange={(e) => onChangePrivacy({ ...privacy, hideLastSeen: e.target.checked })}
                    className="h-5 w-5 accent-sky-500"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-4 p-4">
                  <div>
                    <div className="text-sm font-bold">إخفاء علامة القراءة (الصحين)</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      تظهر الرسائل بصح واحد فقط بدلاً من علامة القراءة المزدوجة.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={privacy.hideReadReceipts}
                    onChange={(e) =>
                      onChangePrivacy({ ...privacy, hideReadReceipts: e.target.checked })
                    }
                    className="h-5 w-5 accent-sky-500"
                  />
                </label>
              </div>

              <div className="space-y-3 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-4 dark:bg-white/4">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Lock className="h-4.5 w-4.5 text-sky-500" />
                  <span>قفل التطبيق برمز مرور (4 أرقام)</span>
                </div>

                <form onSubmit={handleSetPasscode} className="flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    dir="ltr"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="••••"
                    className="h-11 flex-1 rounded-xl bg-white/80 px-4 text-center text-lg tracking-[0.5em] outline-none dark:bg-slate-900/60"
                  />
                  <button
                    type="submit"
                    className="h-11 rounded-xl bg-[#007aff] px-4 text-xs font-semibold text-white"
                  >
                    {privacy.passcodeHash ? 'تغيير الرمز' : 'تفعيل القفل'}
                  </button>
                </form>

                {privacy.passcodeHash && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLockNow();
                      }}
                      className="h-10 flex-1 rounded-xl bg-slate-900 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
                    >
                      قفل التطبيق الآن
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChangePrivacy({ ...privacy, passcodeHash: null });
                        setPinMsg('تم إلغاء قفل التطبيق');
                      }}
                      className="h-10 rounded-xl bg-rose-500/12 px-4 text-xs font-semibold text-rose-600 dark:text-rose-300"
                    >
                      إلغاء القفل
                    </button>
                  </div>
                )}

                {pinMsg && (
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {pinMsg}
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'appearance' && (
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-sm font-bold">المظهر الزجاجي</h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onChangeTheme('dark')}
                    className={`flex h-14 items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition ${
                      theme === 'dark'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-400'
                        : 'border-[var(--sg-glass-hairline)] bg-white/40 dark:bg-white/5'
                    }`}
                  >
                    <Moon className="h-4.5 w-4.5" />
                    ليلي زجاجي
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTheme('light')}
                    className={`flex h-14 items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition ${
                      theme === 'light'
                        ? 'border-sky-500 bg-sky-500/15 text-sky-600'
                        : 'border-[var(--sg-glass-hairline)] bg-white/40 dark:bg-white/5'
                    }`}
                  >
                    <Sun className="h-4.5 w-4.5" />
                    نهاري ثلجي
                  </button>
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-bold">خلفية المحادثة</h3>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'sumer', label: 'نقش سومر' },
                      { id: 'aurora', label: 'تدرج زجاجي' },
                      { id: 'minimal', label: 'هادئ صافي' },
                    ] as const
                  ).map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onChangeWallpaper(w.id)}
                      className={`h-11 rounded-xl border text-xs font-semibold transition ${
                        wallpaper === w.id
                          ? 'border-sky-500 bg-sky-500/15 text-sky-600 dark:text-sky-300'
                          : 'border-[var(--sg-glass-hairline)] bg-white/40 dark:bg-white/5'
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-bold">حجم خط الرسائل</h3>
                  <span className="sg-tabular text-xs font-semibold text-sky-500">{fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={13}
                  max={20}
                  value={fontSize}
                  onChange={(e) => onChangeFontSize(Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </div>
            </div>
          )}

          {tab === 'supabase' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-sky-500/20 bg-sky-500/10 p-4 text-xs leading-relaxed text-slate-700 dark:text-sky-100">
                <div className="mb-1.5 text-sm font-bold text-sky-700 dark:text-sky-300">
                  ربط Supabase المباشر (WebSockets Realtime)
                </div>
                <ol className="list-inside list-decimal space-y-1">
                  <li>افتح مشروعك في Supabase ← Settings ← API.</li>
                  <li>انسخ <strong>Project URL</strong> و <strong>anon public key</strong> فقط.</li>
                  <li>شغّل كود الجداول في <strong>SQL Editor</strong> لمرة واحدة.</li>
                </ol>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Project URL</label>
                  <input
                    type="url"
                    dir="ltr"
                    value={sbUrl}
                    onChange={(e) => setSbUrl(e.target.value)}
                    placeholder="https://xxxxx.supabase.co"
                    className="sg-mono h-11 w-full rounded-xl bg-white/80 px-3.5 text-left text-xs outline-none dark:bg-slate-900/60"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Anon Public Key</label>
                  <textarea
                    rows={3}
                    dir="ltr"
                    value={sbKey}
                    onChange={(e) => setSbKey(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    className="sg-mono w-full rounded-xl bg-white/80 p-3 text-left text-xs outline-none dark:bg-slate-900/60"
                  />
                </div>
              </div>

              {sbStatus && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                    sbStatus.ok
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {sbStatus.text}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={sbTesting}
                  onClick={handleTestAndSaveSupabase}
                  className="h-11 flex-1 rounded-2xl bg-[#007aff] px-4 text-xs font-semibold text-white"
                >
                  {sbTesting ? 'جاري فحص الاتصال...' : 'اختبار الاتصال والحفظ'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveRawSupabase}
                  className="h-11 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/60 px-4 text-xs font-semibold dark:bg-white/10"
                >
                  حفظ فقط
                </button>
                {savedSb && (
                  <button
                    type="button"
                    onClick={() => {
                      saveSupabaseConfig(null);
                      setSbUrl('');
                      setSbKey('');
                      setSbStatus({ ok: true, text: 'تم فصل Supabase والعودة للوضع الافتراضي.' });
                      onSupabaseConfigSaved();
                    }}
                    className="h-11 rounded-2xl bg-rose-500/12 px-4 text-xs font-semibold text-rose-600 dark:text-rose-300"
                  >
                    فصل الربط
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[var(--sg-glass-hairline)] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(SUPABASE_SCHEMA_SQL).catch(() => {});
                    setSqlCopied(true);
                    setTimeout(() => setSqlCopied(false), 2000);
                  }}
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
                >
                  {sqlCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {sqlCopied ? 'تم نسخ SQL' : 'نسخ كود الجداول SQL'}
                </button>
                <button
                  type="button"
                  onClick={downloadSqlSchemaFile}
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--sg-glass-hairline)] bg-white/60 px-4 text-xs font-semibold dark:bg-white/10"
                >
                  <Download className="h-4 w-4" />
                  تحميل supabase_schema.sql
                </button>
              </div>
            </div>
          )}

          {tab === 'apk' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-5 text-center dark:bg-white/4">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg">
                  <FileArchive className="h-7 w-7" />
                </div>
                <h3 className="text-base font-bold">تجهيز ملف ZIP لتطبيق HTML to APK</h3>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  اضغط بالأسفل لتحميل حزمة جاهزة تحتوي ملفات التطبيق المبنية مع{' '}
                  <span className="sg-mono">supabase_schema.sql</span> ودليل التحويل إلى APK.
                </p>

                <button
                  type="button"
                  disabled={zipLoading}
                  onClick={handleDownloadZip}
                  className="mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#007aff] px-6 text-sm font-semibold text-white shadow-lg shadow-sky-500/25"
                >
                  <Download className="h-4.5 w-4.5" />
                  {zipLoading ? 'جاري التجهيز...' : 'تحميل SumerGram-HTML-to-APK.zip'}
                </button>

                {zipMsg && (
                  <p className="mt-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {zipMsg}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const TabBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap transition ${
      active
        ? 'bg-[#007aff] text-white'
        : 'text-slate-600 hover:bg-slate-900/6 dark:text-slate-300 dark:hover:bg-white/8'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);
