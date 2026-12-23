import React, { useState } from 'react';
import {
  BatteryCharging,
  Bell,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  ExternalLink,
  FolderKanban,
  Gift,
  Globe,
  HardDrive,
  HelpCircle,
  Image as ImageIcon,
  Lock,
  LogOut,
  MessageSquare,
  Palette,
  PlusCircle,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { AppleEmojiText } from '../lib/appleEmoji';
import { compressImageFile, hashPasscode } from '../lib/mediaUtils';
import {
  buildTonkeeperWebUrl,
  buildTonTransferUrl,
  isConfiguredTonWallet,
  TON_PREMIUM_PACKAGES,
  TON_STAR_PACKAGES,
  type TonOrderType,
  type TonPaymentOrder,
} from '../lib/tonPayments';
import type { GiftMarketListing, MarketCurrency } from '../lib/giftMarket';
import {
  APP_THEMES,
  type AppLanguage,
  type AppThemeId,
  type BubbleStyle,
  type CustomWallpaperConfig,
  type NotificationSettings,
  type PrivacyAudience,
  type PrivacySettings,
  type SGUser,
  type ThemeMode,
  type UserGift,
  type WallpaperStyle,
} from '../types/sumergram';
import { Avatar } from './Avatar';
import { GiftArt } from './GiftArt';
import { VerifiedBadge } from './VerifiedBadge';

interface SavedAccountSummary {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  avatarGradient: string;
}

interface SettingsViewProps {
  currentUser: SGUser;
  users: SGUser[];
  theme: ThemeMode;
  themeId: AppThemeId;
  wallpaper: WallpaperStyle;
  customWallpaper?: CustomWallpaperConfig | null;
  language?: AppLanguage;
  fontSize: number;
  bubbleStyle: BubbleStyle;
  privacy: PrivacySettings;
  notifications: NotificationSettings;
  savedAccounts?: SavedAccountSummary[];
  onSwitchAccount?: (accountId: string) => void;
  onAddAccount?: () => void;
  onChangeTheme: (t: ThemeMode) => void;
  onChangeThemeId: (id: AppThemeId) => void;
  onChangeWallpaper: (w: WallpaperStyle) => void;
  onChangeCustomWallpaper?: (cfg: CustomWallpaperConfig | null) => void;
  onChangeLanguage?: (lang: AppLanguage) => void;
  onChangeFontSize: (s: number) => void;
  onChangeBubbleStyle: (b: BubbleStyle) => void;
  onChangePrivacy: (p: PrivacySettings) => void;
  onChangeNotifications: (n: NotificationSettings) => void;
  onOpenSaved: () => void;
  onOpenFolders: () => void;
  onOpenDeveloper: () => void;
  onOpenMyProfile: () => void;
  onAskSupport?: () => void;
  tonWalletAddress?: string;
  myTonOrders?: TonPaymentOrder[];
  onSubmitTonOrder?: (payload: {
    type: TonOrderType;
    packageId: string;
    packageLabel: string;
    tonAmount: number;
    starsAmount?: number;
    premiumMonths?: number;
    txHashOrNote: string;
  }) => Promise<void>;
  marketListings?: GiftMarketListing[];
  onListGiftOnMarket?: (gift: UserGift, currency: MarketCurrency, price: number) => Promise<void>;
  onBuyMarketGift?: (listing: GiftMarketListing) => Promise<boolean>;
  onCancelMarketListing?: (listingId: string) => Promise<void>;
  onLockNow: () => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

type SubPage = 'main' | 'notifications' | 'privacy' | 'data' | 'appearance' | 'stars' | 'help';

const AUDIENCE_LABELS: Record<PrivacyAudience, string> = {
  everyone: 'الجميع',
  contacts: 'جهات الاتصال',
  nobody: 'لا أحد',
  selected: 'أشخاص محددون',
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUser,
  users,
  themeId,
  wallpaper,
  customWallpaper,
  language = 'ar',
  fontSize,
  bubbleStyle,
  privacy,
  notifications,
  savedAccounts = [],
  onSwitchAccount,
  onAddAccount,
  onChangeThemeId,
  onChangeWallpaper,
  onChangeCustomWallpaper,
  onChangeLanguage,
  onChangeFontSize,
  onChangeBubbleStyle,
  onChangePrivacy,
  onChangeNotifications,
  onOpenSaved,
  onOpenFolders,
  onOpenDeveloper,
  onOpenMyProfile,
  onAskSupport,
  tonWalletAddress = '',
  myTonOrders = [],
  onSubmitTonOrder,
  marketListings = [],
  onListGiftOnMarket,
  onBuyMarketGift,
  onCancelMarketListing,
  onLockNow,
  onLogout,
  onNotify,
}) => {
  const [sub, setSub] = useState<SubPage>('main');
  const [selectedTonPkg, setSelectedTonPkg] = useState<{
    type: TonOrderType;
    packageId: string;
    label: string;
    tonAmount: number;
    starsAmount?: number;
    premiumMonths?: number;
  } | null>({
    type: 'stars',
    packageId: TON_STAR_PACKAGES[1].id,
    label: `${TON_STAR_PACKAGES[1].stars + (TON_STAR_PACKAGES[1].bonusStars || 0)} نجمة`,
    tonAmount: TON_STAR_PACKAGES[1].tonAmount,
    starsAmount: TON_STAR_PACKAGES[1].stars + (TON_STAR_PACKAGES[1].bonusStars || 0),
  });
  const [tonTxDraft, setTonTxDraft] = useState('');
  const [tonBusy, setTonBusy] = useState(false);
  const [marketRarity, setMarketRarity] = useState<'all' | 'upgraded' | 'rare'>('all');
  const [newPin, setNewPin] = useState('');
  const isEn = language === 'en';
  const maxAccounts = currentUser.isPremium ? 5 : 2;

  const isDeveloper =
    currentUser.username.trim().toLowerCase() === 'bmw' || currentUser.role === 'developer';
  const blockedUsers = users.filter((u) => privacy.blockedUserIds.includes(u.id));
  const stars = currentUser.starsBalance ?? 0;
  const gifts = currentUser.gifts ?? [];

  const handleGalleryWallpaperPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onChangeCustomWallpaper) return;
    try {
      const dataUrl = await compressImageFile(file, 1080, 0.8);
      onChangeCustomWallpaper({ dataUrl, blur: 0, brightness: 85 });
      onNotify(isEn ? 'Custom wallpaper applied' : 'تم تطبيق خلفية المحادثة من الاستوديو');
    } catch {
      onNotify(isEn ? 'Could not read image' : 'تعذر قراءة الصورة');
    }
  };

  const savePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      onNotify('أدخل 4 أرقام بالضبط');
      return;
    }
    const h = await hashPasscode(newPin);
    onChangePrivacy({ ...privacy, passcodeHash: h });
    setNewPin('');
    onNotify('تم تفعيل رمز قفل التطبيق');
  };

  return (
    <div className="sg-view-enter flex h-full w-full flex-col overflow-hidden bg-[var(--sg-bg-mid)]">
      {/* Transparent Floating Liquid Glass Header */}
      <header className="pt-safe z-20 flex shrink-0 items-center justify-between bg-gradient-to-b from-[var(--sg-header-solid)]/90 via-[var(--sg-header-solid)]/45 to-transparent px-4 py-3 backdrop-blur-xl">
        {sub !== 'main' ? (
          <button
            type="button"
            onClick={() => setSub('main')}
            aria-label="رجوع"
            className="sg-glass-strong flex h-9 w-9 items-center justify-center rounded-full text-[var(--sg-accent)] shadow-sm transition active:scale-95"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        ) : (
          <div className="w-9" />
        )}
        <h1 className="sg-glass-strong rounded-full px-4 py-1.5 text-[15.5px] font-bold shadow-sm">
          {sub === 'main'
            ? isEn ? 'Settings' : 'الإعدادات'
            : sub === 'notifications'
              ? isEn ? 'Notifications' : 'الإشعارات والأصوات'
              : sub === 'privacy'
                ? isEn ? 'Privacy & Security' : 'الخصوصية والأمان'
                : sub === 'data'
                  ? isEn ? 'Data & Storage' : 'البيانات والتخزين'
                  : sub === 'stars'
                    ? isEn ? 'SumerGram Stars' : 'نجوم سومرگرام'
                    : sub === 'help'
                      ? isEn ? 'Help' : 'المساعدة'
                      : isEn ? 'Chat Appearance' : 'المظهر والثيمات'}
        </h1>
        <div className="w-9" />
      </header>

      <div className="sg-scrollbar flex-1 space-y-4 overflow-y-auto px-4 pb-32 pt-2">
        {sub === 'main' && (
          <>
            {/* Top Profile Card */}
            <button
              type="button"
              onClick={onOpenMyProfile}
              className="sg-card-solid flex w-full items-center gap-3.5 rounded-3xl p-4 text-right transition hover:bg-slate-900/3 dark:hover:bg-white/5"
            >
              <Avatar
                name={currentUser.name}
                imageUrl={currentUser.avatarUrl}
                gradient={currentUser.avatarGradient}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-lg font-bold">
                    <AppleEmojiText text={currentUser.name} />
                  </span>
                  <VerifiedBadge badge={currentUser.badge} size="md" />
                </div>
                <div className="sg-ltr mt-0.5 text-right text-xs text-slate-500 dark:text-[#7F91A4]">
                  @{currentUser.username}
                </div>
              </div>
              <ChevronLeft className={`h-5 w-5 text-slate-400 ${isEn ? 'rotate-180' : ''}`} />
            </button>

            {/* Multi-Account Switcher (Free max 2, Premium up to 5) */}
            {onAddAccount && (
              <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
                {savedAccounts
                  .filter((a) => a.id !== currentUser.id)
                  .map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => onSwitchAccount?.(acc.id)}
                      className="flex min-h-[48px] w-full items-center gap-3 px-4 text-right hover:bg-white/5"
                    >
                      <Avatar name={acc.name} imageUrl={acc.avatarUrl} gradient={acc.avatarGradient} size="xs" />
                      <span className="flex-1 truncate text-sm font-bold">{acc.name}</span>
                      <span className="text-[11px] font-semibold text-[var(--sg-accent)]">
                        {isEn ? 'Switch' : 'تبديل'}
                      </span>
                    </button>
                  ))}
                <IosRow
                  color="bg-[#2AABEE]"
                  icon={<PlusCircle className="h-4.5 w-4.5" />}
                  label={isEn ? 'Add Account' : 'إضافة حساب'}
                  value={`${Math.max(1, savedAccounts.length)}/${maxAccounts}`}
                  onClick={() => {
                    if (savedAccounts.length >= maxAccounts) {
                      onNotify(
                        currentUser.isPremium
                          ? isEn ? 'Maximum 5 accounts reached' : 'وصلت للحد الأقصى (5 حسابات)'
                          : isEn ? 'Free limit: 2 accounts. Upgrade to Premium for up to 5!' : 'الحد المجاني حسابان فقط — سومرگرام المُميز يفتح حتى 5 حسابات'
                      );
                      return;
                    }
                    onAddAccount();
                  }}
                />
              </div>
            )}

            <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
              <IosRow
                color="bg-sky-500"
                icon={<UserCheck className="h-4.5 w-4.5" />}
                label={isEn ? 'My Account' : 'الحساب'}
                onClick={onOpenMyProfile}
              />
              <IosRow
                color="bg-[#2AABEE]"
                icon={<Bookmark className="h-4.5 w-4.5" />}
                label="الرسائل المحفوظة"
                onClick={onOpenSaved}
              />
              <IosRow
                color="bg-indigo-500"
                icon={<FolderKanban className="h-4.5 w-4.5" />}
                label="مجلدات المحادثات"
                onClick={onOpenFolders}
              />
            </div>

            <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
              <IosRow
                color="bg-cyan-500"
                icon={<Palette className="h-4.5 w-4.5" />}
                label="إعدادات المحادثات والثيمات"
                onClick={() => setSub('appearance')}
              />
              <IosRow
                color="bg-slate-500"
                icon={<Lock className="h-4.5 w-4.5" />}
                label="الخصوصية والأمان"
                onClick={() => setSub('privacy')}
              />
              <IosRow
                color="bg-rose-500"
                icon={<Bell className="h-4.5 w-4.5" />}
                label="الإشعارات"
                onClick={() => setSub('notifications')}
              />
              <IosRow
                color="bg-emerald-500"
                icon={<HardDrive className="h-4.5 w-4.5" />}
                label="البيانات والتخزين"
                onClick={() => setSub('data')}
              />
              <IosRow
                color="bg-amber-500"
                icon={<BatteryCharging className="h-4.5 w-4.5" />}
                label="توفير الطاقة"
                onClick={() => onNotify('وضع الأداء السلس مفعّل تلقائياً')}
              />
              <IosRow
                color="bg-blue-500"
                icon={<Globe className="h-4.5 w-4.5" />}
                label={isEn ? 'Language' : 'اللغة'}
                value={isEn ? 'English' : 'العربية'}
                onClick={() => {
                  const nextLang: AppLanguage = isEn ? 'ar' : 'en';
                  onChangeLanguage?.(nextLang);
                  onNotify(nextLang === 'en' ? 'Language switched to English' : 'تم التبديل إلى اللغة العربية');
                }}
              />
            </div>

            {/* Stars, Premium & Gifts (Strictly Private Balance!) */}
            <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
              <IosRow
                color="bg-gradient-to-br from-violet-500 to-fuchsia-600"
                icon={<Crown className="h-4.5 w-4.5" />}
                label={isEn ? 'SumerGram Premium' : 'سومرگرام المُميز'}
                value={currentUser.isPremium ? (isEn ? 'Active' : 'مفعّل') : undefined}
                onClick={() =>
                  onNotify(
                    isEn
                      ? 'Premium is granted exclusively by the developer team.'
                      : 'اشتراكات سومرگرام المُميز تُمنح حالياً من قِبل المطور فقط'
                  )
                }
              />
              <IosRow
                color="bg-amber-500"
                icon={<Star className="h-4.5 w-4.5 fill-white" />}
                label={isEn ? 'SumerGram Stars' : 'نجوم سومرگرام'}
                value={`${stars}`}
                onClick={() => setSub('stars')}
              />
              <IosRow
                color="bg-pink-500"
                icon={<Gift className="h-4.5 w-4.5" />}
                label={isEn ? 'My Gifts' : 'هداياي'}
                value={gifts.length > 0 ? String(gifts.length) : undefined}
                onClick={() => setSub('stars')}
              />
            </div>

            {isDeveloper && (
              <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
                <IosRow
                  color="bg-blue-600"
                  icon={<ShieldCheck className="h-4.5 w-4.5" />}
                  label={isEn ? 'Developer Panel & Support Inbox' : 'لوحة المطور وصندوق الدعم'}
                  onClick={onOpenDeveloper}
                />
              </div>
            )}

            {/* Help Section — Opens Live @SumerSupport Bot */}
            <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
              <IosRow
                color="bg-sky-600"
                icon={<MessageSquare className="h-4.5 w-4.5" />}
                label={isEn ? 'Ask a Question' : 'اسأل سؤالاً'}
                onClick={() => (onAskSupport ? onAskSupport() : setSub('help'))}
              />
              <IosRow
                color="bg-teal-600"
                icon={<HelpCircle className="h-4.5 w-4.5" />}
                label={isEn ? 'FAQ & SumerGram Features' : 'الأسئلة الشائعة وميزات سومرگرام'}
                onClick={() => setSub('help')}
              />
              <IosRow
                color="bg-slate-600"
                icon={<Shield className="h-4.5 w-4.5" />}
                label="سياسة الخصوصية"
                onClick={() => setSub('help')}
              />
            </div>

            <div className="sg-card-solid overflow-hidden rounded-3xl">
              <button
                type="button"
                onClick={onLogout}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 text-sm font-semibold text-rose-500 hover:bg-rose-500/8"
              >
                <LogOut className="h-4.5 w-4.5" />
                تسجيل الخروج
              </button>
            </div>

            {/* Required Footer */}
            <div className="pb-2 pt-1 text-center text-[11.5px] font-medium text-slate-500 dark:text-[#7F91A4]">
              سومرگرام للأندرويد v1.0.0 (SumerGram Official)
            </div>
          </>
        )}

        {sub === 'stars' && (
          <div className="space-y-4">
            <div className="sg-card-solid flex flex-col items-center rounded-3xl p-6 text-center">
              <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/25">
                <Star className="h-8 w-8 fill-white" />
              </div>
              <div className="sg-tabular text-3xl font-bold">{stars}</div>
              <div className="mt-1 text-sm font-semibold text-slate-500 dark:text-[#7F91A4]">
                رصيد نجوم سومرگرام (خاص بك فقط)
              </div>
              {currentUser.isPremium && (
                <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-violet-500/18 px-3 py-1 text-xs font-bold text-violet-400">
                  <Crown className="h-3.5 w-3.5" />
                  <span>حساب سومرگرام المُميز مفعّل</span>
                </div>
              )}
              <p className="mt-2 max-w-xs text-[11.5px] leading-relaxed text-slate-500 dark:text-[#7F91A4]">
                اشحن النجوم أو فعّل اشتراك المُميز مباشرة عبر شبكة TON (Tonkeeper)، كما يبقى المنح المباشر متاحاً من لوحة المطور.
              </p>
            </div>

            {/* Buy Stars via TON */}
            <div className="sg-card-solid space-y-3 rounded-3xl p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Wallet className="h-4 w-4 text-[#0098EA]" />
                  <span>شراء النجوم عبر TON</span>
                </div>
                <span className="rounded-full bg-[#0098EA]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#0098EA]">
                  Tonkeeper
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {TON_STAR_PACKAGES.map((pkg) => {
                  const totalStars = pkg.stars + (pkg.bonusStars || 0);
                  const active = selectedTonPkg?.packageId === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() =>
                        setSelectedTonPkg({
                          type: 'stars',
                          packageId: pkg.id,
                          label: `${totalStars} نجمة`,
                          tonAmount: pkg.tonAmount,
                          starsAmount: totalStars,
                        })
                      }
                      className={`relative flex flex-col items-start rounded-2xl border p-3 text-right transition active:scale-[0.98] ${
                        active
                          ? 'border-[#0098EA] bg-[#0098EA]/14'
                          : 'border-[var(--sg-glass-hairline)] bg-slate-900/4 dark:bg-white/[0.04]'
                      }`}
                    >
                      {pkg.popular && (
                        <span className="mb-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[9.5px] font-bold text-amber-400">
                          الأكثر طلباً
                        </span>
                      )}
                      <div className="flex items-center gap-1 text-sm font-bold">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span className="sg-tabular">{totalStars} نجمة</span>
                      </div>
                      {pkg.bonusStars ? (
                        <div className="mt-0.5 text-[10px] font-semibold text-emerald-500">
                          شاملة +{pkg.bonusStars} هدية
                        </div>
                      ) : null}
                      <div dir="ltr" className="sg-tabular mt-1.5 text-xs font-bold text-[#0098EA]">
                        {pkg.tonAmount} TON
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-1 text-xs font-bold text-slate-500 dark:text-[#7F91A4]">
                أو تفعيل اشتراك سومرگرام المُميز
              </div>

              <div className="grid grid-cols-2 gap-2">
                {TON_PREMIUM_PACKAGES.map((pkg) => {
                  const active = selectedTonPkg?.packageId === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() =>
                        setSelectedTonPkg({
                          type: 'premium',
                          packageId: pkg.id,
                          label: pkg.labelAr,
                          tonAmount: pkg.tonAmount,
                          premiumMonths: pkg.months,
                        })
                      }
                      className={`flex flex-col items-start rounded-2xl border p-3 text-right transition active:scale-[0.98] ${
                        active
                          ? 'border-violet-500 bg-violet-500/15'
                          : 'border-[var(--sg-glass-hairline)] bg-slate-900/4 dark:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-1 text-xs font-bold">
                        <Crown className="h-3.5 w-3.5 text-violet-400" />
                        <span>{pkg.labelAr}</span>
                      </div>
                      {pkg.saveBadge && (
                        <span className="mt-0.5 text-[10px] font-semibold text-emerald-400">
                          {pkg.saveBadge}
                        </span>
                      )}
                      <div dir="ltr" className="sg-tabular mt-1.5 text-xs font-bold text-violet-400">
                        {pkg.tonAmount} TON
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedTonPkg && (() => {
                const walletReady = isConfiguredTonWallet(tonWalletAddress);
                const memo = `SG-${currentUser.username}-${selectedTonPkg.packageId}`;
                const tonUrl = buildTonTransferUrl(tonWalletAddress, selectedTonPkg.tonAmount, memo);
                const webUrl = buildTonkeeperWebUrl(tonWalletAddress, selectedTonPkg.tonAmount, memo);
                return (
                  <div className="space-y-2.5 rounded-2xl bg-slate-900/6 p-3.5 dark:bg-black/25">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">الباقة المختارة</span>
                      <span className="font-bold">
                        {selectedTonPkg.label} ({selectedTonPkg.tonAmount} TON)
                      </span>
                    </div>

                    {tonWalletAddress && (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-black/15 px-3 py-2">
                        <span dir="ltr" className="sg-mono truncate text-[10.5px] text-sky-400">
                          {walletReady ? tonWalletAddress : 'لم يضبط المالك عنوان محفظة TON بعد'}
                        </span>
                        {walletReady && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(tonWalletAddress).catch(() => {});
                              onNotify('تم نسخ عنوان محفظة TON');
                            }}
                            className="shrink-0 text-[#0098EA]"
                            aria-label="نسخ العنوان"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <a
                        href={tonUrl}
                        className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0098EA] text-xs font-bold text-white shadow transition active:scale-[0.98]"
                      >
                        <Wallet className="h-3.5 w-3.5" />
                        <span>الدفع عبر Tonkeeper</span>
                      </a>
                      <a
                        href={webUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="sg-glass-btn flex h-10 items-center justify-center gap-1 rounded-xl px-3 text-xs font-bold"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>ويب</span>
                      </a>
                    </div>

                    {onSubmitTonOrder && (
                      <div className="space-y-2 border-t border-white/10 pt-2.5">
                        <input
                          type="text"
                          value={tonTxDraft}
                          onChange={(e) => setTonTxDraft(e.target.value)}
                          placeholder="أدخل رمز المعاملة (Tx Hash) أو ملاحظة التحويل..."
                          className="h-9.5 w-full rounded-xl bg-black/20 px-3 text-xs outline-none placeholder:text-slate-500"
                        />
                        <button
                          type="button"
                          disabled={tonBusy || !tonTxDraft.trim()}
                          onClick={async () => {
                            if (!tonTxDraft.trim()) return;
                            setTonBusy(true);
                            try {
                              await onSubmitTonOrder({
                                type: selectedTonPkg.type,
                                packageId: selectedTonPkg.packageId,
                                packageLabel: selectedTonPkg.label,
                                tonAmount: selectedTonPkg.tonAmount,
                                starsAmount: selectedTonPkg.starsAmount,
                                premiumMonths: selectedTonPkg.premiumMonths,
                                txHashOrNote: tonTxDraft.trim(),
                              });
                              setTonTxDraft('');
                            } finally {
                              setTonBusy(false);
                            }
                          }}
                          className="flex h-9.5 w-full items-center justify-center rounded-xl bg-emerald-600 text-xs font-bold text-white disabled:opacity-45"
                        >
                          تأكيد التحويل وإرسال للمراجعة
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {myTonOrders.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--sg-glass-hairline)] pt-2.5">
                  <div className="text-[11px] font-bold text-slate-400">طلبات TON السابقة</div>
                  {myTonOrders.slice(0, 4).map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between rounded-xl bg-slate-900/4 px-3 py-2 text-[11px] dark:bg-white/[0.04]"
                    >
                      <div>
                        <span className="font-bold">{ord.packageLabel}</span>
                        <span dir="ltr" className="mr-1.5 text-slate-400">
                          {ord.tonAmount} TON
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          ord.status === 'approved'
                            ? 'bg-emerald-500/18 text-emerald-400'
                            : ord.status === 'rejected'
                              ? 'bg-rose-500/18 text-rose-400'
                              : 'bg-amber-500/18 text-amber-400'
                        }`}
                      >
                        {ord.status === 'approved'
                          ? 'مقبول'
                          : ord.status === 'rejected'
                            ? 'مرفوض'
                            : 'قيد المراجعة'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sg-card-solid space-y-2.5 rounded-3xl p-4">
              <div className="text-sm font-bold">الهدايا المستلمة ({gifts.length})</div>
              {gifts.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-500 dark:text-[#7F91A4]">
                  لا توجد هدايا مستلمة حتى الآن.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {gifts.map((g) => (
                    <div
                      key={g.id}
                      className="flex flex-col items-center gap-1.5 rounded-2xl bg-slate-900/5 p-3 text-center dark:bg-white/[0.05]"
                    >
                      <GiftArt
                        iconKey={g.iconKey}
                        rarity={g.rarity}
                        size="md"
                        backdropGradient={g.backdropGradient}
                        pattern={g.pattern}
                        customImageUrl={g.customImageUrl}
                        customEmoji={g.customEmoji}
                      />
                      <div className="text-xs font-bold">{g.title}</div>
                      {g.serialNumber && (
                        <span className="sg-tabular rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                          {g.serialNumber}
                        </span>
                      )}
                      <div className="text-[11px] text-slate-500 dark:text-[#7F91A4]">
                        من {g.fromUserName}
                      </div>
                      {onListGiftOnMarket && (
                        <button
                          type="button"
                          onClick={() => void onListGiftOnMarket(g, 'stars', Math.max(50, g.starsCost))}
                          className="mt-1 h-7.5 w-full rounded-xl bg-amber-500/18 text-[10.5px] font-bold text-amber-400 transition active:scale-95"
                        >
                          عرض للبيع ({Math.max(50, g.starsCost)} نجمة)
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Gift Marketplace (سوق الهدايا) */}
            <div className="sg-card-solid space-y-3 rounded-3xl p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Gift className="h-4 w-4 text-amber-400" />
                  <span>سوق الهدايا ({marketListings.length})</span>
                </div>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'all', label: 'الكل' },
                      { id: 'upgraded', label: 'أسطورية' },
                      { id: 'rare', label: 'نادرة' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setMarketRarity(f.id)}
                      className={`h-6.5 rounded-full px-2.5 text-[10px] font-bold transition ${
                        marketRarity === f.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-900/6 text-slate-500 dark:bg-white/8 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
              {(() => {
                const filtered = marketListings.filter((item) =>
                  marketRarity === 'all' ? true : item.gift.rarity === marketRarity
                );
                if (filtered.length === 0) {
                  return (
                    <p className="py-5 text-center text-xs text-slate-500 dark:text-[#7F91A4]">
                      لا توجد هدايا معروضة للبيع حالياً. يمكنك عرض أي هدية مستلمة للبيع من القائمة أعلاه.
                    </p>
                  );
                }
                return (
                  <div className="grid grid-cols-2 gap-2.5">
                    {filtered.map((listing) => {
                      const isMine = listing.sellerId === currentUser.id;
                      return (
                        <div
                          key={listing.id}
                          className="flex flex-col items-center gap-1.5 rounded-2xl bg-slate-900/5 p-3 text-center dark:bg-white/[0.05]"
                        >
                          <GiftArt
                            iconKey={listing.gift.iconKey}
                            rarity={listing.gift.rarity}
                            size="md"
                            customImageUrl={listing.gift.customImageUrl}
                          />
                          <div className="w-full truncate text-xs font-bold">{listing.gift.title}</div>
                          {listing.gift.serialNumber && (
                            <span dir="ltr" className="sg-tabular rounded-full bg-amber-500/18 px-2 py-0.5 text-[9.5px] font-bold text-amber-400">
                              {listing.gift.serialNumber}
                            </span>
                          )}
                          <div className="w-full truncate text-[10px] text-slate-500 dark:text-[#7F91A4]">
                            البائع: {listing.sellerName}
                          </div>
                          <div className="sg-tabular text-[11px] font-bold text-amber-400">
                            {listing.currency === 'stars' ? `${listing.priceStars} نجمة` : `${listing.priceTon} TON`}
                          </div>
                          {isMine && onCancelMarketListing ? (
                            <button
                              type="button"
                              onClick={() => void onCancelMarketListing(listing.id)}
                              className="h-7.5 w-full rounded-xl bg-rose-500/18 text-[10.5px] font-bold text-rose-400"
                            >
                              إلغاء العرض
                            </button>
                          ) : onBuyMarketGift ? (
                            <button
                              type="button"
                              disabled={listing.currency === 'stars' && stars < listing.priceStars}
                              onClick={() => void onBuyMarketGift(listing)}
                              className="h-7.5 w-full rounded-xl bg-emerald-500 text-[10.5px] font-bold text-white disabled:opacity-45"
                            >
                              شراء فوري
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {sub === 'help' && (
          <div className="sg-card-solid space-y-3 rounded-3xl p-5 text-sm leading-relaxed">
            <h3 className="text-base font-bold">ميزات سومرگرام ومركز المساعدة</h3>
            <p className="text-slate-600 dark:text-slate-300">
              سومرگرام تطبيق مراسلة سريع وآمن مصمم بأسلوب iOS الزجاجي الحديث مع خط وإيموجي آيفون، ثيمات متعددة، رسائل صوتية بتموجات، قصص فيديو وصور، ومزامنة لحظية.
            </p>
            <div className="rounded-2xl bg-slate-900/5 p-3.5 text-xs text-slate-600 dark:bg-white/[0.05] dark:text-slate-300">
              <div className="mb-1 font-bold text-slate-900 dark:text-white">سياسة الخصوصية</div>
              لا يتطلب سومرگرام رقم هاتف أو بريد إلكتروني، ولا يشارك حسابك مع أي طرف خارجي. يمكنك التحكم الكامل في من يرى آخر ظهورك وصورتك ورسائلك المحوّلة من قسم الخصوصية والأمان.
            </div>
            <div className="text-center text-xs text-slate-500 dark:text-[#7F91A4]">
              سومرگرام للأندرويد v1.0.0 (SumerGram Official)
            </div>
          </div>
        )}

        {sub === 'notifications' && (
          <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
            <ToggleRow
              label="صوت الرسائل"
              checked={notifications.soundEnabled}
              onChange={(v) => onChangeNotifications({ ...notifications, soundEnabled: v })}
            />
            <ToggleRow
              label="معاينة نص الرسالة"
              checked={notifications.previewEnabled}
              onChange={(v) => onChangeNotifications({ ...notifications, previewEnabled: v })}
            />
            <ToggleRow
              label="الاهتزاز"
              checked={notifications.vibrateEnabled}
              onChange={(v) => onChangeNotifications({ ...notifications, vibrateEnabled: v })}
            />
          </div>
        )}

        {sub === 'privacy' && (
          <div className="space-y-4">
            <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
              <ToggleRow
                label="إظهار آخر ظهور تقريبي (مؤخراً)"
                checked={privacy.hideLastSeen}
                onChange={(v) =>
                  onChangePrivacy({
                    ...privacy,
                    hideLastSeen: v,
                    lastSeenAudience: v ? 'nobody' : 'everyone',
                  })
                }
              />
              <ToggleRow
                label="إخفاء علامة القراءة (الصحين)"
                checked={privacy.hideReadReceipts}
                onChange={(v) => onChangePrivacy({ ...privacy, hideReadReceipts: v })}
              />
            </div>

            <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
              <AudienceRow
                label="من يرى آخر ظهور"
                value={privacy.lastSeenAudience || (privacy.hideLastSeen ? 'nobody' : 'everyone')}
                onChange={(val) =>
                  onChangePrivacy({
                    ...privacy,
                    lastSeenAudience: val,
                    hideLastSeen: val === 'nobody',
                  })
                }
              />
              <AudienceRow
                label="من يرى الصورة الشخصية"
                value={privacy.photoAudience || 'everyone'}
                onChange={(val) => onChangePrivacy({ ...privacy, photoAudience: val })}
              />
              <AudienceRow
                label="الرسائل المحوّلة"
                value={privacy.forwardsAudience || 'everyone'}
                onChange={(val) => onChangePrivacy({ ...privacy, forwardsAudience: val })}
              />
              <AudienceRow
                label="المكالمات"
                value={privacy.callsAudience || 'contacts'}
                onChange={(val) => onChangePrivacy({ ...privacy, callsAudience: val })}
              />
              <AudienceRow
                label="دعوات المجموعات والقنوات"
                value={privacy.groupInvitesAudience || 'contacts'}
                onChange={(val) => onChangePrivacy({ ...privacy, groupInvitesAudience: val })}
              />
              <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
                <div>
                  <span className="text-[14.5px] font-medium">
                    {isEn ? 'Who can message me' : 'من يمكنه مراسلتي'}
                  </span>
                  {!currentUser.isPremium && (
                    <span className="mr-1.5 inline-flex items-center gap-0.5 rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-400">
                      <Crown className="h-2.5 w-2.5" />
                      مُميز
                    </span>
                  )}
                </div>
                <select
                  aria-label="من يمكنه مراسلتي"
                  value={privacy.messagesAudience || 'everyone'}
                  onChange={(e) => {
                    if (!currentUser.isPremium && e.target.value !== 'everyone') {
                      onNotify('ميزة تقييد المراسلة حصرية لمشتركي سومرگرام المُميز');
                      return;
                    }
                    onChangePrivacy({
                      ...privacy,
                      messagesAudience: e.target.value as PrivacyAudience,
                    });
                  }}
                  className="h-8.5 rounded-xl border border-[var(--sg-glass-hairline)] bg-slate-900/5 px-2.5 text-xs font-semibold text-[var(--sg-accent)] outline-none dark:bg-white/8"
                >
                  <option value="everyone">الجميع</option>
                  <option value="contacts">جهات الاتصال فقط</option>
                  <option value="selected">أشخاص محددون</option>
                </select>
              </div>
            </div>

            <div className="sg-card-solid space-y-3 rounded-3xl p-4">
              <div className="text-sm font-bold">قفل التطبيق برمز مرور (Passcode)</div>
              <form onSubmit={savePin} className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  dir="ltr"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  className="h-11 flex-1 rounded-xl bg-slate-900/6 px-4 text-center text-lg tracking-[0.5em] outline-none dark:bg-white/8"
                />
                <button
                  type="submit"
                  className="h-11 rounded-xl bg-[var(--sg-accent)] px-4 text-xs font-semibold text-white"
                >
                  {privacy.passcodeHash ? 'تغيير' : 'تفعيل'}
                </button>
              </form>
              {privacy.passcodeHash && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onLockNow}
                    className="h-10 flex-1 rounded-xl bg-slate-900 text-xs font-semibold text-white dark:bg-white dark:text-slate-900"
                  >
                    قفل التطبيق الآن
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onChangePrivacy({ ...privacy, passcodeHash: null });
                      onNotify('تم إلغاء القفل');
                    }}
                    className="h-10 rounded-xl bg-rose-500/12 px-4 text-xs font-semibold text-rose-500"
                  >
                    إلغاء القفل
                  </button>
                </div>
              )}
            </div>

            <div className="sg-card-solid space-y-2 rounded-3xl p-4">
              <div className="text-sm font-bold">قائمة المحظورين ({blockedUsers.length})</div>
              {blockedUsers.length === 0 ? (
                <p className="text-xs text-slate-500">لا يوجد مستخدمون محظورون.</p>
              ) : (
                blockedUsers.map((u) => (
                  <div key={u.id} className="flex items-center justify-between py-1.5">
                    <span className="text-sm font-medium">{u.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangePrivacy({
                          ...privacy,
                          blockedUserIds: privacy.blockedUserIds.filter((id) => id !== u.id),
                        })
                      }
                      className="text-xs font-semibold text-[var(--sg-accent)]"
                    >
                      فك الحظر
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {sub === 'data' && (
          <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-3xl">
            <div className="px-4 py-3.5 text-sm">
              <div className="font-semibold">ضغط الصور التلقائي</div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-[#7F91A4]">
                مفعّل دائماً لتسريع الرفع وتقليل حجم البيانات.
              </div>
            </div>
            <div className="px-4 py-3.5 text-sm">
              <div className="font-semibold">التخزين المؤقت السريع (Instant Cache)</div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-[#7F91A4]">
                مفعّل لفتح المحادثات فوراً دون انتظار أثناء المزامنة بالخلفية.
              </div>
            </div>
          </div>
        )}

        {sub === 'appearance' && (
          <div className="space-y-4">
            {/* Multi-Theme Picker */}
            <div className="sg-card-solid space-y-3 rounded-3xl p-4">
              <div className="text-sm font-bold">الثيمات</div>
              <div className="grid grid-cols-2 gap-2.5">
                {APP_THEMES.map((t) => {
                  const selected = themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onChangeThemeId(t.id);
                        onNotify(`تم تطبيق ثيم ${t.name}`);
                      }}
                      className={`relative flex flex-col gap-2 rounded-2xl border p-2.5 text-right transition active:scale-[0.98] ${
                        selected
                          ? 'border-[var(--sg-accent)] ring-2 ring-[var(--sg-accent)]/35'
                          : 'border-[var(--sg-glass-hairline)] hover:border-slate-400/40'
                      }`}
                      style={{ backgroundColor: t.headerHex }}
                    >
                      <div
                        className="flex h-11 items-end justify-between rounded-xl p-2"
                        style={{ backgroundColor: t.bgHex }}
                      >
                        <span
                          className="h-3.5 w-10 rounded-full"
                          style={{ backgroundColor: t.bubbleOutHex }}
                        />
                        <span
                          className="h-4 w-4 rounded-full"
                          style={{ backgroundColor: t.accentHex }}
                        />
                      </div>
                      <div className="flex items-center justify-between px-0.5">
                        <span
                          className={`text-xs font-bold ${
                            t.mode === 'light' ? 'text-slate-900' : 'text-white'
                          }`}
                        >
                          {isEn ? t.nameEn : t.name}
                        </span>
                        {selected && (
                          <span
                            className="flex h-4.5 w-4.5 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: t.accentHex }}
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sg-card-solid space-y-3 rounded-3xl p-4">
              <div className="text-sm font-bold">{isEn ? 'Chat Wallpaper' : 'خلفية المحادثة'}</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'sumer', label: isEn ? 'Sumer Pattern' : 'نقش سومر' },
                    { id: 'aurora', label: isEn ? 'Glass Aura' : 'تدرج زجاجي' },
                    { id: 'minimal', label: isEn ? 'Clean' : 'صافي' },
                  ] as const
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      onChangeCustomWallpaper?.(null);
                      onChangeWallpaper(w.id);
                    }}
                    className={`h-10 rounded-xl text-xs font-semibold transition ${
                      !customWallpaper && wallpaper === w.id
                        ? 'bg-[var(--sg-accent)] text-white'
                        : 'bg-slate-900/6 dark:bg-white/8'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>

              {/* Gallery Custom Wallpaper Picker with Blur & Brightness */}
              {onChangeCustomWallpaper && (
                <div className="space-y-3 border-t border-[var(--sg-glass-hairline)] pt-3">
                  <div className="flex items-center gap-2">
                    <label className="sg-glass-btn flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl text-xs font-bold text-[#2AABEE]">
                      <ImageIcon className="h-4 w-4" />
                      <span>{isEn ? 'Choose from Gallery' : 'اختر خلفية من الاستوديو'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleGalleryWallpaperPick}
                        className="hidden"
                      />
                    </label>
                    {customWallpaper && (
                      <button
                        type="button"
                        onClick={() => onChangeCustomWallpaper(null)}
                        aria-label="إزالة الخلفية"
                        className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {customWallpaper && (
                    <div className="space-y-2.5">
                      <div>
                        <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-400">
                          <span>{isEn ? 'Blur' : 'التمويه'}</span>
                          <span className="sg-tabular">{customWallpaper.blur}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={20}
                          value={customWallpaper.blur}
                          onChange={(e) =>
                            onChangeCustomWallpaper({
                              ...customWallpaper,
                              blur: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#2AABEE]"
                        />
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-400">
                          <span>{isEn ? 'Brightness' : 'السطوع'}</span>
                          <span className="sg-tabular">{customWallpaper.brightness}%</span>
                        </div>
                        <input
                          type="range"
                          min={25}
                          max={120}
                          value={customWallpaper.brightness}
                          onChange={(e) =>
                            onChangeCustomWallpaper({
                              ...customWallpaper,
                              brightness: Number(e.target.value),
                            })
                          }
                          className="w-full accent-[#2AABEE]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="sg-card-solid space-y-2 rounded-3xl p-4">
              <div className="text-sm font-bold">شكل الفقاعات</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'ios', label: 'آيفون الأصلي' },
                    { id: 'rounded', label: 'ناعم جداً' },
                    { id: 'classic', label: 'كلاسيكي' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onChangeBubbleStyle(b.id)}
                    className={`h-10 rounded-xl text-xs font-semibold transition ${
                      bubbleStyle === b.id
                        ? 'bg-[var(--sg-accent)] text-white'
                        : 'bg-slate-900/6 dark:bg-white/8'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sg-card-solid rounded-3xl p-4">
              <div className="mb-2 flex items-center justify-between text-sm font-bold">
                <span>حجم الخط</span>
                <span className="sg-tabular text-[var(--sg-accent)]">{fontSize}px</span>
              </div>
              <input
                type="range"
                min={13}
                max={20}
                value={fontSize}
                onChange={(e) => onChangeFontSize(Number(e.target.value))}
                className="w-full accent-[var(--sg-accent)]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const IosRow: React.FC<{
  color: string;
  icon: React.ReactNode;
  label: string;
  value?: string;
  onClick: () => void;
}> = ({ color, icon, label, value, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex min-h-[50px] w-full items-center gap-3 px-4 text-right transition hover:bg-slate-900/3 dark:hover:bg-white/5"
  >
    <span className={`flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-lg text-white ${color}`}>
      {icon}
    </span>
    <span className="flex-1 text-[15px] font-medium">{label}</span>
    {value && <span className="sg-tabular text-xs font-semibold text-[var(--sg-accent)]">{value}</span>}
    <ChevronLeft className="h-4.5 w-4.5 text-slate-400" />
  </button>
);

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <label className="flex min-h-[52px] cursor-pointer items-center justify-between px-4">
    <span className="text-[14.5px] font-medium">{label}</span>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="h-5 w-5 accent-[var(--sg-accent)]"
    />
  </label>
);

const AudienceRow: React.FC<{
  label: string;
  value: PrivacyAudience;
  onChange: (v: PrivacyAudience) => void;
}> = ({ label, value, onChange }) => (
  <div className="flex min-h-[52px] items-center justify-between gap-3 px-4">
    <span className="text-[14.5px] font-medium">{label}</span>
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as PrivacyAudience)}
      className="h-8.5 rounded-xl border border-[var(--sg-glass-hairline)] bg-slate-900/5 px-2.5 text-xs font-semibold text-[var(--sg-accent)] outline-none dark:bg-white/8"
    >
      {(Object.keys(AUDIENCE_LABELS) as PrivacyAudience[]).map((k) => (
        <option key={k} value={k}>
          {AUDIENCE_LABELS[k]}
        </option>
      ))}
    </select>
  </div>
);
