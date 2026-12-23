import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Ban,
  Bot,
  Check,
  Copy,
  Crown,
  Database,
  Download,
  Gift,
  ImagePlus,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Smile,
  Star,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { GiftCatalogItem, GiftIconKey, GiftRarity } from '../data/gifts';
import { downloadSqlSchemaFile } from '../lib/apkExporter';
import type { CustomGiftRecord } from '../lib/customGifts';
import { compressImageFile } from '../lib/mediaUtils';
import type { SupportInboxItem } from '../lib/supportBot';
import { SUPABASE_SCHEMA_SQL } from '../lib/supabaseSchemaSql';
import type { TonPaymentOrder } from '../lib/tonPayments';
import type {
  SGAppSettings,
  SGChat,
  SGMessage,
  SGReport,
  SGSticker,
  SGUser,
  UserRole,
  VerificationBadge,
} from '../types/sumergram';
import { Avatar } from './Avatar';
import { GiftArt } from './GiftArt';
import { StickerArt } from './StickerArt';
import { VerifiedBadge } from './VerifiedBadge';

interface DeveloperPanelProps {
  currentUser: SGUser;
  users: SGUser[];
  chats: SGChat[];
  messages: Record<string, SGMessage[]>;
  stickers: SGSticker[];
  reports: SGReport[];
  settings: SGAppSettings;
  supportInbox?: SupportInboxItem[];
  onReplySupport?: (ticket: SupportInboxItem, replyText: string) => Promise<void>;
  initialTab?: DevTab;
  customGifts?: CustomGiftRecord[];
  giftCatalog?: GiftCatalogItem[];
  onSaveCustomGift?: (gift: CustomGiftRecord) => Promise<void>;
  onDeleteCustomGift?: (giftId: string) => Promise<void>;
  onSendSpecialGiftViaBot?: (targetUserId: string, gift: GiftCatalogItem, note: string) => Promise<void>;
  tonWalletAddress?: string;
  tonOrders?: TonPaymentOrder[];
  onUpdateTonWallet?: (address: string) => Promise<void>;
  onResolveTonOrder?: (orderId: string, status: 'approved' | 'rejected') => Promise<void>;
  onClose: () => void;
  onUpdateUser: (
    userId: string,
    patch: {
      badge?: VerificationBadge;
      role?: UserRole;
      isBanned?: boolean;
      addStars?: number;
      grantGift?: { emoji: string; title: string; starsCost: number };
      isPremium?: boolean;
    }
  ) => Promise<void>;
  onUpdateChat: (chatId: string, patch: { badge?: VerificationBadge; title?: string }) => Promise<void>;
  onDeleteChat: (chatId: string) => Promise<void>;
  onAddSticker: (stk: Omit<SGSticker, 'id'>) => Promise<void>;
  onDeleteSticker: (stickerId: string) => Promise<void>;
  onBroadcast: (text: string) => Promise<void>;
  onUpdateSettings: (patch: Partial<SGAppSettings>) => Promise<void>;
  onResolveReport: (reportId: string, status: 'open' | 'resolved') => Promise<void>;
}

type DevTab = 'users' | 'gifts' | 'ton' | 'support' | 'chats' | 'stickers' | 'broadcast' | 'sql';

export const DeveloperPanel: React.FC<DeveloperPanelProps> = ({
  currentUser,
  users,
  chats,
  messages,
  stickers,
  reports,
  settings,
  supportInbox = [],
  onReplySupport,
  initialTab = 'users',
  customGifts = [],
  giftCatalog = [],
  onSaveCustomGift,
  onDeleteCustomGift,
  onSendSpecialGiftViaBot,
  tonWalletAddress = '',
  tonOrders = [],
  onUpdateTonWallet,
  onResolveTonOrder,
  onClose,
  onUpdateUser,
  onUpdateChat,
  onDeleteChat,
  onAddSticker,
  onDeleteSticker,
  onBroadcast,
  onUpdateSettings,
  onResolveReport,
}) => {
  const [tab, setTab] = useState<DevTab>(initialTab);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);

  // Sticker creator
  const [stkPack, setStkPack] = useState('ملصقات المطور');
  const [stkEmoji, setStkEmoji] = useState('🔥');
  const [stkLabel, setStkLabel] = useState('');
  const [stkColor, setStkColor] = useState('#007aff');
  const [stkImg, setStkImg] = useState('');

  // Dynamic gift creator (@SumerGiftsBot)
  const [giftTitle, setGiftTitle] = useState('');
  const [giftTitleEn, setGiftTitleEn] = useState('');
  const [giftDesc, setGiftDesc] = useState('');
  const [giftPrice, setGiftPrice] = useState('150');
  const [giftRarity, setGiftRarity] = useState<GiftRarity>('upgraded');
  const [giftIconKey, setGiftIconKey] = useState<GiftIconKey>('crown');
  const [giftEmoji, setGiftEmoji] = useState('');
  const [giftImageUrl, setGiftImageUrl] = useState('');
  const [giftStock, setGiftStock] = useState('100');
  const [giftPrefix, setGiftPrefix] = useState('SG');
  const [giftTargetUserId, setGiftTargetUserId] = useState('');
  const [giftSendNote, setGiftSendNote] = useState('');
  const [giftSendId, setGiftSendId] = useState('');

  // TON wallet state
  const [tonWalletDraft, setTonWalletDraft] = useState(tonWalletAddress);

  // Broadcast
  const [broadcastText, setBroadcastText] = useState('');
  const [welcomeDraft, setWelcomeDraft] = useState(settings.welcomeNotice);
  const [supportReplyDraft, setSupportReplyDraft] = useState<Record<string, string>>({});

  const isDev =
    currentUser.username.trim().toLowerCase() === 'bmw' || currentUser.role === 'developer';

  const totalMessages = useMemo(
    () => Object.values(messages).reduce((acc, arr) => acc + arr.length, 0),
    [messages]
  );
  const verifiedCount = useMemo(
    () => users.filter((u) => u.badge !== 'none').length,
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
    );
  }, [users, search]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 2600);
  };

  const handleCopySql = () => {
    navigator.clipboard?.writeText(SUPABASE_SCHEMA_SQL).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-5">
      <div className="sg-glass-strong sg-pop flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[30px] shadow-2xl">
        {/* Top Bar */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--sg-glass-hairline)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-500/25">
              <ShieldCheck className="h-5.5 w-5.5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                لوحة المطور والتوثيق
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                إدارة التوثيق · الأعضاء · الملصقات · القنوات · جداول Supabase
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة المطور"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-900/6 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {!isDev ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <ShieldCheck className="mb-3 h-12 w-12 text-slate-400" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              الوصول مقيد لحساب المطور فقط
            </h3>
            <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
              لتفعيل لوحة المطور، امنح حسابك دور <span className="sg-ltr font-mono">developer</span> من جدول{' '}
              <span className="sg-ltr font-mono">sg_users</span> في Supabase أو سجّل كأول مطور عند إنشاء الحساب.
            </p>
          </div>
        ) : (
          <>
            {/* KPI Strip */}
            <div className="grid shrink-0 grid-cols-2 gap-3 border-b border-[var(--sg-glass-hairline)] px-5 py-3.5 sm:grid-cols-4">
              <KpiCard label="المستخدمون" value={users.length} />
              <KpiCard label="الحسابات الموثقة" value={verifiedCount} />
              <KpiCard label="المحادثات والقنوات" value={chats.length} />
              <KpiCard label="إجمالي الرسائل" value={totalMessages} />
            </div>

            {/* Tabs */}
            <div className="sg-no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--sg-glass-hairline)] px-5 py-2.5">
              {(
                [
                  { id: 'users', label: 'المستخدمون والتوثيق', icon: <BadgeCheck className="h-4 w-4" /> },
                  { id: 'gifts', label: `مدير الهدايا والبوتات (${customGifts.length})`, icon: <Bot className="h-4 w-4" /> },
                  { id: 'ton', label: `TON والمدفوعات (${tonOrders.filter((o) => o.status === 'pending').length})`, icon: <Wallet className="h-4 w-4" /> },
                  { id: 'support', label: `رسائل الدعم (${supportInbox.filter((i) => !i.fromOwner).length})`, icon: <MessageSquare className="h-4 w-4" /> },
                  { id: 'chats', label: 'القنوات والمجموعات', icon: <Users className="h-4 w-4" /> },
                  { id: 'stickers', label: 'إدارة الملصقات', icon: <Smile className="h-4 w-4" /> },
                  { id: 'broadcast', label: 'الإذاعة والإعدادات', icon: <Megaphone className="h-4 w-4" /> },
                  { id: 'sql', label: 'جداول Supabase (SQL)', icon: <Database className="h-4 w-4" /> },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap transition ${
                    tab === t.id
                      ? 'bg-[#007aff] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-900/6 dark:text-slate-300 dark:hover:bg-white/8'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {notice && (
              <div className="mx-5 mt-3 rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {notice}
              </div>
            )}

            {/* Content */}
            <div className="sg-scrollbar flex-1 overflow-y-auto p-5">
              {tab === 'users' && (
                <div className="space-y-4">
                  <div className="relative max-w-md">
                    <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="ابحث بالاسم أو اليوزر..."
                      className="h-11 w-full rounded-2xl bg-slate-900/6 pr-10 pl-4 text-sm outline-none dark:bg-white/7 dark:text-white"
                    />
                  </div>

                  <div className="space-y-2.5">
                    {filteredUsers.map((u) => (
                      <div
                        key={u.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-3.5 dark:bg-white/4"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar
                            name={u.name}
                            imageUrl={u.avatarUrl}
                            gradient={u.avatarGradient}
                            size="sm"
                            isOnline={u.isOnline}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                {u.name}
                              </span>
                              <VerifiedBadge badge={u.badge} size="sm" />
                              {u.isBanned && (
                                <span className="text-[11px] font-semibold text-rose-500">محظور</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="sg-ltr">@{u.username}</span>
                              <span>·</span>
                              <span>{u.role === 'developer' ? 'مطور' : u.role === 'moderator' ? 'مشرف' : 'عضو'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            aria-label="شارة التوثيق"
                            value={u.badge}
                            onChange={async (e) => {
                              await onUpdateUser(u.id, { badge: e.target.value as VerificationBadge });
                              showToast(`تم تحديث شارة التوثيق لـ ${u.name}`);
                            }}
                            className="h-9 rounded-xl border border-[var(--sg-glass-hairline)] bg-white px-2.5 text-xs font-medium text-slate-900 outline-none dark:bg-slate-800 dark:text-white"
                          >
                            <option value="none">بدون توثيق</option>
                            <option value="blue">موثق أزرق</option>
                            <option value="gold">موثق ذهبي</option>
                            <option value="developer">شارة مطور</option>
                          </select>

                          {currentUser.role === 'developer' && u.id !== currentUser.id && (
                            <select
                              aria-label="الصلاحية"
                              value={u.role}
                              onChange={async (e) => {
                                await onUpdateUser(u.id, { role: e.target.value as UserRole });
                                showToast(`تم تغيير صلاحية ${u.name}`);
                              }}
                              className="h-9 rounded-xl border border-[var(--sg-glass-hairline)] bg-white px-2.5 text-xs font-medium text-slate-900 outline-none dark:bg-slate-800 dark:text-white"
                            >
                              <option value="user">عضو</option>
                              <option value="moderator">مشرف</option>
                              <option value="developer">مطور</option>
                            </select>
                          )}

                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateUser(u.id, { isPremium: !u.isPremium });
                              showToast(
                                u.isPremium
                                  ? `تم إيقاف المميز عن ${u.name}`
                                  : `تم تفعيل سومرگرام المُميز لـ ${u.name}`
                              );
                            }}
                            title="تفعيل/إلغاء سومرگرام المُميز"
                            className={`flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition ${
                              u.isPremium
                                ? 'bg-violet-500 text-white'
                                : 'bg-violet-500/15 text-violet-400 hover:bg-violet-500/25'
                            }`}
                          >
                            <Crown className="h-3.5 w-3.5" />
                            <span>{u.isPremium ? 'مُميز' : 'منح مميز'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateUser(u.id, { addStars: 100 });
                              showToast(`تم منح 100 نجمة لـ ${u.name}`);
                            }}
                            title="منح 100 نجمة"
                            className="flex h-9 items-center gap-1 rounded-xl bg-amber-500/15 px-2.5 text-xs font-semibold text-amber-500 transition hover:bg-amber-500/25"
                          >
                            <Star className="h-3.5 w-3.5 fill-amber-400" />
                            <span>+100</span>
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateUser(u.id, {
                                grantGift: { emoji: '🇮🇶', title: 'علم العراق الذهبي', starsCost: 150 },
                              });
                              showToast(`تم إرسال علم العراق الذهبي إلى ${u.name}`);
                            }}
                            title="إرسال هدية من المطور"
                            className="flex h-9 items-center gap-1 rounded-xl bg-pink-500/15 px-2.5 text-xs font-semibold text-pink-400 transition hover:bg-pink-500/25"
                          >
                            <Gift className="h-3.5 w-3.5" />
                            <span>هدية</span>
                          </button>

                          {u.id !== currentUser.id && (
                            <button
                              type="button"
                              onClick={async () => {
                                await onUpdateUser(u.id, { isBanned: !u.isBanned });
                                showToast(u.isBanned ? `تم فك الحظر عن ${u.name}` : `تم حظر ${u.name}`);
                              }}
                              className={`flex h-9 items-center gap-1 rounded-xl px-3 text-xs font-semibold transition ${
                                u.isBanned
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                  : 'bg-rose-500/12 text-rose-600 dark:text-rose-300'
                              }`}
                            >
                              <Ban className="h-3.5 w-3.5" />
                              <span>{u.isBanned ? 'فك الحظر' : 'حظر'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'gifts' && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-amber-500/25 bg-amber-500/8 p-4">
                    <div className="mb-1 flex items-center gap-2 text-sm font-bold text-amber-400">
                      <Bot className="h-4.5 w-4.5" />
                      <span>متصل بـ @SumerGiftsBot — إنشاء وإصدار هدايا حية</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-300">
                      أي هدية تنشرها هنا تظهر فوراً في متجر الهدايا لكل المستخدمين مع دعم الصور وGIF والإيموجي والمخزون المحدود.
                    </p>
                  </div>

                  {/* Create / Publish New Dynamic Gift */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!giftTitle.trim() || !onSaveCustomGift) return;
                      const stockNum = giftStock.trim() ? Math.max(1, parseInt(giftStock, 10) || 1) : undefined;
                      const newGift: CustomGiftRecord = {
                        id: `cg-${Date.now()}`,
                        iconKey: giftIconKey,
                        emoji: giftEmoji.trim() || '🎁',
                        title: giftTitle.trim(),
                        titleEn: giftTitleEn.trim() || giftTitle.trim(),
                        description: giftDesc.trim() || 'إصدار خاص من متجر سومرگرام الرسمي.',
                        starsCost: Math.max(1, parseInt(giftPrice, 10) || 100),
                        rarity: giftRarity,
                        gradient:
                          giftRarity === 'upgraded'
                            ? 'from-amber-600 via-yellow-700 to-stone-900'
                            : giftRarity === 'rare'
                              ? 'from-sky-600 via-indigo-700 to-slate-900'
                              : 'from-slate-700 via-slate-800 to-zinc-900',
                        accentHex: giftRarity === 'upgraded' ? '#F59E0B' : '#38BDF8',
                        serialPrefix: (giftPrefix.trim() || 'SG').toUpperCase().slice(0, 4),
                        supplyLabel:
                          giftRarity === 'upgraded'
                            ? 'أسطورية'
                            : giftRarity === 'rare'
                              ? 'إصدار محدود'
                              : 'هدية خاصة',
                        customImageUrl: giftImageUrl.trim() || undefined,
                        customEmoji: giftEmoji.trim() || undefined,
                        stockLimit: stockNum,
                        stockSold: 0,
                        isCustom: true,
                        createdAt: Date.now(),
                        createdBy: currentUser.id,
                      };
                      await onSaveCustomGift(newGift);
                      setGiftTitle('');
                      setGiftTitleEn('');
                      setGiftDesc('');
                      setGiftEmoji('');
                      setGiftImageUrl('');
                      showToast(`تم نشر "${newGift.title}" فوراً في متجر الهدايا!`);
                    }}
                    className="grid gap-3 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-4 dark:bg-white/4 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <input
                      type="text"
                      required
                      value={giftTitle}
                      onChange={(e) => setGiftTitle(e.target.value)}
                      placeholder="اسم الهدية بالعربي (مثال: سيف ذو الفقار الذهبي)"
                      className="h-10 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60"
                    />
                    <input
                      type="text"
                      value={giftTitleEn}
                      onChange={(e) => setGiftTitleEn(e.target.value)}
                      placeholder="الاسم بالإنجليزية (اختياري)"
                      dir="ltr"
                      className="h-10 rounded-xl bg-white/80 px-3 text-left text-xs outline-none dark:bg-slate-900/60"
                    />
                    <input
                      type="number"
                      min={1}
                      value={giftPrice}
                      onChange={(e) => setGiftPrice(e.target.value)}
                      placeholder="السعر بالنجوم"
                      className="sg-tabular h-10 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60"
                    />
                    <select
                      value={giftRarity}
                      onChange={(e) => setGiftRarity(e.target.value as GiftRarity)}
                      className="h-10 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60"
                    >
                      <option value="normal">عادية</option>
                      <option value="rare">نادرة / إصدار محدود</option>
                      <option value="upgraded">مطوّرة / أسطورية</option>
                    </select>
                    <select
                      value={giftIconKey}
                      onChange={(e) => setGiftIconKey(e.target.value as GiftIconKey)}
                      className="h-10 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60"
                    >
                      <option value="crown">أيقونة 3D: التاج الملكي</option>
                      <option value="diamond">أيقونة 3D: جوهرة الكريستال</option>
                      <option value="rocket">أيقونة 3D: صاروخ سومر</option>
                      <option value="trophy">أيقونة 3D: كأس البطولة</option>
                      <option value="heart">أيقونة 3D: قلب ياقوتي</option>
                      <option value="rose">أيقونة 3D: وردة حمراء</option>
                      <option value="teddy">أيقونة 3D: دب تيدي</option>
                    </select>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        value={giftStock}
                        onChange={(e) => setGiftStock(e.target.value)}
                        placeholder="الكمية (مثال 100)"
                        className="sg-tabular h-10 flex-1 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60"
                      />
                      <input
                        type="text"
                        maxLength={4}
                        value={giftPrefix}
                        onChange={(e) => setGiftPrefix(e.target.value)}
                        placeholder="SG"
                        dir="ltr"
                        className="h-10 w-16 rounded-xl bg-white/80 px-2 text-center text-xs uppercase outline-none dark:bg-slate-900/60"
                      />
                    </div>
                    <input
                      type="text"
                      value={giftEmoji}
                      onChange={(e) => setGiftEmoji(e.target.value)}
                      placeholder="إيموجي مخصص (اختياري)"
                      className="sg-emoji h-10 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60"
                    />
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <label className="text-[11px] font-bold text-sky-400">
                        صورة هدية مخصصة (رفع PNG / GIF / WebP أو رابط Lottie JSON)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          value={giftImageUrl}
                          onChange={(e) => setGiftImageUrl(e.target.value)}
                          placeholder="الصق رابط .json لوتّي أو .gif / .webp متحرك..."
                          dir="ltr"
                          className="h-10 flex-1 rounded-xl bg-white/80 px-3 text-left text-xs outline-none dark:bg-slate-900/60"
                        />
                        <label className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-sky-500/18 px-3 text-xs font-bold text-sky-400 hover:bg-sky-500/25">
                          <ImagePlus className="h-4 w-4" />
                          <span>رفع</span>
                        <input
                          type="file"
                          accept="image/png,image/gif,image/webp,image/jpeg,application/json,.png,.gif,.webp,.json,.lottie"
                          className="hidden"
                          onChange={async (ev) => {
                            const file = ev.target.files?.[0];
                            ev.target.value = '';
                            if (!file) return;
                            try {
                              const lower = file.name.toLowerCase();
                              const isAnimatedOrRaw =
                                file.type === 'image/gif' ||
                                file.type === 'image/webp' ||
                                file.type === 'application/json' ||
                                lower.endsWith('.gif') ||
                                lower.endsWith('.webp') ||
                                lower.endsWith('.json') ||
                                lower.endsWith('.lottie') ||
                                (file.type === 'image/png' && file.size < 900 * 1024);
                              if (isAnimatedOrRaw) {
                                const reader = new FileReader();
                                reader.onload = () => {
                                  if (typeof reader.result === 'string') {
                                    setGiftImageUrl(reader.result);
                                    showToast(`تم تحميل ملف الهدية: ${file.name}`);
                                  }
                                };
                                reader.readAsDataURL(file);
                              } else {
                                const url = await compressImageFile(file, 512, 0.9);
                                setGiftImageUrl(url);
                                showToast(`تم ضغط ورفع صورة الهدية: ${file.name}`);
                              }
                            } catch {
                              showToast('تعذر قراءة الملف المحدد');
                            }
                          }}
                        />
                        </label>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={giftDesc}
                      onChange={(e) => setGiftDesc(e.target.value)}
                      placeholder="وصف قصير للهدية..."
                      className="h-10 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60 sm:col-span-2"
                    />
                    <button
                      type="submit"
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2AABEE] text-xs font-bold text-white shadow"
                    >
                      <Plus className="h-4 w-4" />
                      <span>نشر الهدية الآن</span>
                    </button>
                  </form>

                  {/* Live Holographic Collectible Preview */}
                  {(giftTitle || giftImageUrl || giftEmoji) && (
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                      <div className="flex items-center gap-3">
                        <GiftArt
                          iconKey={giftIconKey}
                          rarity={giftRarity}
                          size="lg"
                          customImageUrl={giftImageUrl || undefined}
                          customEmoji={giftEmoji || undefined}
                        />
                        <div className="text-xs">
                          <div className="font-bold">{giftTitle || 'معاينة الهدية الهولوغرافية'}</div>
                          <div className="sg-tabular text-amber-400">{giftPrice || 0} نجمة</div>
                        </div>
                      </div>
                      {giftImageUrl && (
                        <button
                          type="button"
                          onClick={() => setGiftImageUrl('')}
                          className="rounded-xl bg-rose-500/18 px-2.5 py-1.5 text-[11px] font-bold text-rose-400"
                        >
                          إزالة الملف
                        </button>
                      )}
                    </div>
                  )}

                  {/* Send Special Edition Gift via @SumerGiftsBot */}
                  {onSendSpecialGiftViaBot && giftCatalog.length > 0 && (
                    <div className="space-y-2.5 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-4 dark:bg-white/4">
                      <div className="text-xs font-bold">إرسال هدية إصدار خاص لمستخدم عبر @SumerGiftsBot</div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <select
                          value={giftTargetUserId}
                          onChange={(e) => setGiftTargetUserId(e.target.value)}
                          className="h-10 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60"
                        >
                          <option value="">اختر المستخدم...</option>
                          {users.filter((u) => !u.isBot).map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name} (@{u.username})
                            </option>
                          ))}
                        </select>
                        <select
                          value={giftSendId}
                          onChange={(e) => setGiftSendId(e.target.value)}
                          className="h-10 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60"
                        >
                          <option value="">اختر الهدية...</option>
                          {giftCatalog.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.title} ({g.starsCost} نجمة)
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={giftSendNote}
                          onChange={(e) => setGiftSendNote(e.target.value)}
                          placeholder="رسالة مع الهدية..."
                          className="h-10 rounded-xl bg-white/80 px-3 text-xs outline-none dark:bg-slate-900/60"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const targetGift = giftCatalog.find((g) => g.id === giftSendId);
                          if (!giftTargetUserId || !targetGift) {
                            showToast('اختر المستخدم والهدية أولاً');
                            return;
                          }
                          await onSendSpecialGiftViaBot(giftTargetUserId, targetGift, giftSendNote.trim());
                          setGiftSendNote('');
                          showToast(`تم إرسال ${targetGift.title} عبر @SumerGiftsBot`);
                        }}
                        className="flex h-10 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-bold text-slate-950"
                      >
                        <Send className="h-3.5 w-3.5 -scale-x-100" />
                        <span>إرسال الآن عبر البوت</span>
                      </button>
                    </div>
                  )}

                  {/* Custom Gifts List */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-400">
                      الهدايا المخصصة المنشورة ({customGifts.length})
                    </div>
                    {customGifts.length === 0 ? (
                      <div className="sg-card-solid rounded-2xl py-8 text-center text-xs text-slate-400">
                        لم تُنشأ هدايا مخصصة بعد. الهدايا الأساسية 3D نشطة حالياً في المتجر.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {customGifts.map((cg) => (
                          <div
                            key={cg.id}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-3 dark:bg-white/4"
                          >
                            <div className="flex items-center gap-3">
                              <GiftArt
                                iconKey={cg.iconKey}
                                rarity={cg.rarity}
                                size="sm"
                                customImageUrl={cg.customImageUrl}
                                customEmoji={cg.customEmoji}
                              />
                              <div>
                                <div className="text-xs font-bold">{cg.title}</div>
                                <div className="sg-tabular text-[11px] text-amber-400">
                                  {cg.starsCost} نجمة
                                  {typeof cg.stockLimit === 'number'
                                    ? ` · متبقي ${Math.max(0, cg.stockLimit - (cg.stockSold || 0))}/${cg.stockLimit}`
                                    : ''}
                                </div>
                              </div>
                            </div>
                            {onDeleteCustomGift && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteCustomGift(cg.id);
                                  showToast(`تم حذف ${cg.title}`);
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-500/12"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === 'ton' && (
                <div className="space-y-5">
                  <div className="space-y-2.5 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-4 dark:bg-white/4">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#0098EA]">
                      <Wallet className="h-4.5 w-4.5" />
                      <span>عنوان محفظة المالك لاستلام TON</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      يظهر هذا العنوان تلقائياً للمستخدمين داخل الإعدادات ← نجوم سومرگرام عند الدفع عبر Tonkeeper.
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        dir="ltr"
                        value={tonWalletDraft}
                        onChange={(e) => setTonWalletDraft(e.target.value)}
                        placeholder="UQ..."
                        className="sg-mono h-10 flex-1 rounded-xl bg-white/80 px-3 text-left text-xs outline-none dark:bg-slate-900/60"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!onUpdateTonWallet) return;
                          await onUpdateTonWallet(tonWalletDraft.trim());
                          showToast('تم حفظ عنوان محفظة TON بنجاح');
                        }}
                        className="h-10 rounded-xl bg-[#0098EA] px-4 text-xs font-bold text-white"
                      >
                        حفظ المحفظة
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-slate-400">
                      طلبات الدفع بالـ TON ({tonOrders.length})
                    </div>
                    {tonOrders.length === 0 ? (
                      <div className="sg-card-solid rounded-2xl py-10 text-center text-xs text-slate-400">
                        لا توجد طلبات دفع عبر TON حتى الآن
                      </div>
                    ) : (
                      tonOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-3.5 dark:bg-white/4"
                        >
                          <div className="space-y-0.5 text-xs">
                            <div className="font-bold">
                              {ord.userName}{' '}
                              <span dir="ltr" className="font-normal text-slate-400">
                                (@{ord.userHandle})
                              </span>
                            </div>
                            <div className="text-[#0098EA]">
                              {ord.packageLabel} · {ord.tonAmount} TON
                            </div>
                            <div className="sg-mono text-[10.5px] text-slate-400">
                              Tx: {ord.txHashOrNote}
                            </div>
                          </div>
                          {ord.status === 'pending' && onResolveTonOrder ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onResolveTonOrder(ord.id, 'approved');
                                  showToast(`تم اعتماد طلب ${ord.userName} وإضافة الرصيد/المميز تلقائياً`);
                                }}
                                className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                              >
                                اعتماد وتفعيل
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onResolveTonOrder(ord.id, 'rejected');
                                  showToast('تم رفض الطلب');
                                }}
                                className="rounded-xl bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-400"
                              >
                                رفض
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                                ord.status === 'approved'
                                  ? 'bg-emerald-500/18 text-emerald-400'
                                  : 'bg-rose-500/18 text-rose-400'
                              }`}
                            >
                              {ord.status === 'approved' ? 'معتمد' : 'مرفوض'}
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === 'support' && (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-slate-400">
                    صندوق رسائل بوت الدعم الرسمي (@SumerSupport) — يمكنك الرد مباشرة باسم البوت
                  </div>
                  {supportInbox.length === 0 ? (
                    <div className="sg-card-solid rounded-2xl py-12 text-center text-xs text-slate-400">
                      لا توجد رسائل دعم واردة حتى الآن
                    </div>
                  ) : (
                    supportInbox
                      .slice()
                      .reverse()
                      .map((item) => (
                        <div
                          key={item.id}
                          className="space-y-2.5 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-3.5 dark:bg-white/5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#2AABEE]">
                              {item.fromOwner ? 'رد فريق الدعم (@SumerSupport)' : item.userName}
                              {!item.fromOwner && (
                                <span className="mr-1.5 font-normal text-slate-400" dir="ltr">
                                  @{item.userUsername}
                                </span>
                              )}
                            </span>
                            <span className="sg-tabular text-[11px] text-slate-400">
                              {new Date(item.createdAt).toLocaleTimeString('ar-IQ', {
                                hour: 'numeric',
                                minute: '2-digit',
                                hour12: true,
                              })}
                            </span>
                          </div>
                          <p className="text-sm text-slate-800 dark:text-slate-100">{item.text}</p>
                          {!item.fromOwner && onReplySupport && (
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={supportReplyDraft[item.id] || ''}
                                onChange={(e) =>
                                  setSupportReplyDraft((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }))
                                }
                                placeholder="اكتب رد الدعم الرسمي..."
                                className="h-9 flex-1 rounded-xl bg-black/20 px-3 text-xs outline-none"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const txt = (supportReplyDraft[item.id] || '').trim();
                                  if (!txt) return;
                                  await onReplySupport(item, txt);
                                  setSupportReplyDraft((prev) => ({ ...prev, [item.id]: '' }));
                                  showToast(`تم إرسال رد الدعم إلى ${item.userName}`);
                                }}
                                className="flex h-9 items-center gap-1 rounded-xl bg-[#2AABEE] px-3 text-xs font-bold text-white"
                              >
                                <Send className="h-3.5 w-3.5 -scale-x-100" />
                                <span>رد</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                  )}
                </div>
              )}

              {tab === 'chats' && (
                <div className="space-y-2.5">
                  {chats
                    .filter((c) => c.type !== 'saved')
                    .map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-3.5 dark:bg-white/4"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar
                            name={c.title}
                            imageUrl={c.avatarUrl}
                            gradient={c.avatarGradient}
                            size="sm"
                            kind={c.type === 'channel' ? 'channel' : c.type === 'group' ? 'group' : 'user'}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-bold">{c.title}</span>
                              <VerifiedBadge badge={c.badge} size="sm" />
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {c.type === 'channel' ? 'قناة' : c.type === 'group' ? 'مجموعة' : 'محادثة خاصة'}
                              {' · '}
                              <span className="sg-tabular">{c.memberIds.length} عضو</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <select
                            aria-label="توثيق القناة"
                            value={c.badge}
                            onChange={async (e) => {
                              await onUpdateChat(c.id, { badge: e.target.value as VerificationBadge });
                              showToast(`تم تحديث توثيق ${c.title}`);
                            }}
                            className="h-9 rounded-xl border border-[var(--sg-glass-hairline)] bg-white px-2.5 text-xs outline-none dark:bg-slate-800 dark:text-white"
                          >
                            <option value="none">بدون توثيق</option>
                            <option value="blue">توثيق أزرق</option>
                            <option value="gold">توثيق ذهبي</option>
                          </select>

                          {c.id !== 'channel-sumergram' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteChat(c.id);
                                showToast(`تم حذف ${c.title}`);
                              }}
                              className="flex h-9 w-9 items-center justify-center rounded-xl text-rose-500 hover:bg-rose-500/12"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {tab === 'stickers' && (
                <div className="space-y-5">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!stkLabel.trim()) return;
                      await onAddSticker({
                        packId: stkPack.trim().toLowerCase().replace(/\s+/g, '-') || 'custom',
                        packName: stkPack.trim() || 'ملصقات المطور',
                        emoji: stkEmoji.trim() || '🔥',
                        label: stkLabel.trim(),
                        bgColor: stkColor,
                        imageUrl: stkImg.trim() || undefined,
                      });
                      setStkLabel('');
                      setStkImg('');
                      showToast('تم إضافة الملصق لجميع المستخدمين!');
                    }}
                    className="grid gap-3 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-4 dark:bg-white/4 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <input
                      type="text"
                      value={stkPack}
                      onChange={(e) => setStkPack(e.target.value)}
                      placeholder="اسم الحزمة"
                      className="h-11 rounded-xl bg-white/80 px-3 text-sm outline-none dark:bg-slate-900/60"
                    />
                    <input
                      type="text"
                      value={stkEmoji}
                      onChange={(e) => setStkEmoji(e.target.value)}
                      placeholder="الإيموجي (مثال: 🔥)"
                      className="sg-emoji h-11 rounded-xl bg-white/80 px-3 text-sm outline-none dark:bg-slate-900/60"
                    />
                    <input
                      type="text"
                      required
                      value={stkLabel}
                      onChange={(e) => setStkLabel(e.target.value)}
                      placeholder="نص الملصق (مثال: عاشت ايدك)"
                      className="h-11 rounded-xl bg-white/80 px-3 text-sm outline-none dark:bg-slate-900/60"
                    />
                    <input
                      type="url"
                      value={stkImg}
                      onChange={(e) => setStkImg(e.target.value)}
                      placeholder="رابط صورة اختياري (https://...)"
                      dir="ltr"
                      className="h-11 rounded-xl bg-white/80 px-3 text-left text-xs outline-none dark:bg-slate-900/60 sm:col-span-2"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={stkColor}
                        onChange={(e) => setStkColor(e.target.value)}
                        className="h-11 w-14 cursor-pointer rounded-xl border-0 bg-transparent"
                      />
                      <button
                        type="submit"
                        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#007aff] text-xs font-semibold text-white"
                      >
                        <Plus className="h-4 w-4" />
                        إضافة ملصق
                      </button>
                    </div>
                  </form>

                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-6">
                    {stickers.map((s) => (
                      <div
                        key={s.id}
                        className="relative flex flex-col items-center rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/40 p-2.5 dark:bg-white/4"
                      >
                        <StickerArt sticker={s} size="sm" />
                        <span className="mt-1.5 max-w-full truncate text-[11px] font-medium">
                          {s.label}
                        </span>
                        <span className="text-[10px] text-slate-500">{s.packName}</span>
                        {!s.id.startsWith('stk-iq-') && !s.id.startsWith('stk-tg-') && s.id !== 'stk-sumer-hi' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteSticker(s.id);
                              showToast('تم حذف الملصق');
                            }}
                            className="absolute top-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'broadcast' && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-4 dark:bg-white/4">
                    <h3 className="mb-2 text-sm font-bold">إرسال إعلان رسمي لقناة سومرگرام</h3>
                    <textarea
                      rows={3}
                      value={broadcastText}
                      onChange={(e) => setBroadcastText(e.target.value)}
                      placeholder="اكتب التحديث أو الرسالة الرسمية..."
                      className="w-full rounded-xl bg-white/80 p-3 text-sm outline-none dark:bg-slate-900/60"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!broadcastText.trim()) return;
                        await onBroadcast(broadcastText.trim());
                        setBroadcastText('');
                        showToast('تم نشر الإعلان في القناة الرسمية!');
                      }}
                      className="mt-2.5 flex h-10 items-center gap-2 rounded-xl bg-[#007aff] px-5 text-xs font-semibold text-white"
                    >
                      <Send className="h-3.5 w-3.5 -scale-x-100" />
                      نشر الإذاعة الآن
                    </button>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-4 dark:bg-white/4">
                    <label className="flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-bold">السماح بتسجيل حسابات جديدة</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          يمكنك إغلاق التسجيل مؤقتاً لأعمال الصيانة.
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.allowRegistration}
                        onChange={(e) => onUpdateSettings({ allowRegistration: e.target.checked })}
                        className="h-5 w-5 accent-sky-500"
                      />
                    </label>

                    <div className="border-t border-[var(--sg-glass-hairline)] pt-3">
                      <label className="mb-1.5 block text-xs font-semibold">رسالة الترحيب</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={welcomeDraft}
                          onChange={(e) => setWelcomeDraft(e.target.value)}
                          className="h-10 flex-1 rounded-xl bg-white/80 px-3 text-sm outline-none dark:bg-slate-900/60"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await onUpdateSettings({ welcomeNotice: welcomeDraft });
                            showToast('تم حفظ رسالة الترحيب');
                          }}
                          className="h-10 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
                        >
                          حفظ
                        </button>
                      </div>
                    </div>
                  </div>

                  {reports.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold">البلاغات ({reports.length})</h3>
                      {reports.map((rep) => (
                        <div
                          key={rep.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-3 text-xs dark:bg-white/4"
                        >
                          <div>
                            <div className="font-semibold">{rep.reason}</div>
                            <div className="text-slate-500">من: {rep.reporterName}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onResolveReport(rep.id, rep.status === 'resolved' ? 'open' : 'resolved')
                            }
                            className={`rounded-lg px-3 py-1.5 font-semibold ${
                              rep.status === 'resolved'
                                ? 'bg-emerald-500/15 text-emerald-600'
                                : 'bg-amber-500/15 text-amber-600'
                            }`}
                          >
                            {rep.status === 'resolved' ? 'مغلق' : 'تحديد كمحلول'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'sql' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">كود إنشاء الجداول الكامل لـ Supabase</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        انسخ الكود والصقه في Supabase Dashboard ← SQL Editor ← Run
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopySql}
                        className="flex h-10 items-center gap-1.5 rounded-xl bg-[#007aff] px-4 text-xs font-semibold text-white"
                      >
                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        <span>{copied ? 'تم النسخ!' : 'نسخ SQL'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={downloadSqlSchemaFile}
                        className="flex h-10 items-center gap-1.5 rounded-xl border border-[var(--sg-glass-hairline)] bg-white/70 px-4 text-xs font-semibold text-slate-800 dark:bg-white/10 dark:text-white"
                      >
                        <Download className="h-4 w-4" />
                        تحميل ملف .sql
                      </button>
                    </div>
                  </div>

                  <pre
                    dir="ltr"
                    className="sg-mono sg-scrollbar max-h-[420px] overflow-auto rounded-2xl bg-slate-950 p-4 text-left text-[11.5px] leading-relaxed text-sky-200"
                  >
                    {SUPABASE_SCHEMA_SQL}
                  </pre>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const KpiCard: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/50 px-4 py-3 dark:bg-white/4">
    <div className="sg-tabular text-2xl font-bold text-slate-900 dark:text-white">{value}</div>
    <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
  </div>
);
