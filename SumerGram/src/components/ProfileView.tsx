import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Award,
  Ban,
  Bell,
  BellOff,
  Bookmark,
  Cake,
  Camera,
  Check,
  Copy,
  Disc3,
  Edit3,
  Eye,
  FileText,
  Gift,
  Link2,
  LogOut,
  MessageCircle,
  Mic,
  Music,
  Pause,
  Pin,
  Play,
  PlusCircle,
  QrCode,
  Radio,
  Search,
  Share2,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  GIFT_TITLE_BY_ICON_KEY,
  getRarityLabel,
  SUMERGRAM_GIFTS_CATALOG,
  type GiftCatalogItem,
} from '../data/gifts';
import { AppleEmojiText } from '../lib/appleEmoji';
import type { GiftMarketListing, MarketCurrency } from '../lib/giftMarket';
import {
  compressImageFile,
  formatDateTime12h,
  formatFileSize,
  formatLastSeenArabic,
  getInviteLink,
  isUserCurrentlyOnline,
} from '../lib/mediaUtils';
import type { AudioTrack, SGChat, SGMessage, SGStory, SGUser, UserGift } from '../types/sumergram';
import { Avatar } from './Avatar';
import { GiftArt } from './GiftArt';
import { VerifiedBadge } from './VerifiedBadge';

interface ProfileViewProps {
  isSelf?: boolean;
  currentUserId?: string;
  user?: SGUser | null;
  chat?: SGChat | null;
  users?: SGUser[];
  messages: SGMessage[];
  userStories?: SGStory[];
  hideLastSeen?: boolean;
  canManageChannel?: boolean;
  canEditBot?: boolean;
  contactAlias?: string;
  isBlocked?: boolean;
  activeAudioTrackId?: string | null;
  isAudioPlaying?: boolean;
  onPlayAudio?: (track: AudioTrack) => void;
  onOpenStory?: (story: SGStory) => void;
  onTogglePinStory?: (storyId: string) => void;
  onDeleteStory?: (storyId: string) => void;
  onBack?: () => void;
  onMessage?: () => void;
  onToggleMute?: () => void;
  onToggleBlock?: () => void;
  onSaveContactAlias?: (alias: string) => void;
  onSearchInChat?: () => void;
  onOpenManage?: () => void;
  onEditBot?: () => void;
  onLeaveChannel?: () => void;
  onJoinChannel?: () => void;
  onEditSelf?: (patch: {
    name?: string;
    username?: string;
    bio?: string;
    birthday?: string;
    avatarUrl?: string;
    profileMusic?: AudioTrack | null;
  }) => Promise<void>;
  myStarsBalance?: number;
  giftCatalog?: GiftCatalogItem[];
  onAddStory?: () => void;
  onSendGift?: (targetUserId: string, gift: GiftCatalogItem, note: string) => Promise<boolean>;
  onSendChannelGift?: (chatId: string, gift: GiftCatalogItem, note: string) => Promise<boolean>;
  onBoostChannel?: (chatId: string) => Promise<boolean>;
  onConvertGiftToStars?: (giftId: string) => Promise<void>;
  onToggleGiftDisplay?: (giftId: string) => Promise<void>;
  onWearGift?: (giftId: string) => Promise<void>;
  onUpgradeGift?: (giftId: string) => Promise<void>;
  marketListings?: GiftMarketListing[];
  onListGiftOnMarket?: (gift: UserGift, currency: MarketCurrency, price: number) => Promise<void>;
  onBuyMarketGift?: (listing: GiftMarketListing) => Promise<boolean>;
  onCancelMarketListing?: (listingId: string) => Promise<void>;
  onOpenImage: (url: string) => void;
  onNotify: (msg: string) => void;
}

type MediaTab = 'stories' | 'gifts' | 'media' | 'files' | 'links' | 'voice';

function parseBirthday(iso?: string): { day: string; month: string; year: string } {
  if (!iso) return { day: '', month: '', year: '' };
  const parts = iso.split(/[-/]/);
  if (parts.length !== 3) return { day: '', month: '', year: '' };
  if (parts[0].length === 4) {
    return { year: parts[0], month: parts[1].padStart(2, '0'), day: parts[2].padStart(2, '0') };
  }
  return { day: parts[0].padStart(2, '0'), month: parts[1].padStart(2, '0'), year: parts[2] };
}

function formatBirthdayDisplay(iso?: string): string {
  const { day, month, year } = parseBirthday(iso);
  if (!day || !month || !year) return iso || '';
  return `${day} / ${month} / ${year}`;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  isSelf = false,
  currentUserId,
  user,
  chat,
  users = [],
  messages,
  userStories = [],
  hideLastSeen = false,
  canManageChannel = false,
  canEditBot = false,
  contactAlias = '',
  isBlocked = false,
  activeAudioTrackId = null,
  isAudioPlaying = false,
  onPlayAudio,
  onOpenStory,
  onTogglePinStory,
  onDeleteStory,
  onBack,
  onMessage,
  onToggleMute,
  onToggleBlock,
  onSaveContactAlias,
  onSearchInChat,
  onOpenManage,
  onEditBot,
  onLeaveChannel,
  onJoinChannel,
  onEditSelf,
  myStarsBalance = 0,
  giftCatalog,
  onAddStory,
  onSendGift,
  onSendChannelGift,
  onBoostChannel,
  onConvertGiftToStars,
  onToggleGiftDisplay,
  onWearGift,
  onUpgradeGift,
  marketListings = [],
  onListGiftOnMarket,
  onBuyMarketGift,
  onCancelMarketListing,
  onOpenImage,
  onNotify,
}) => {
  const effectiveCatalog = giftCatalog && giftCatalog.length > 0 ? giftCatalog : SUMERGRAM_GIFTS_CATALOG;
  const resolveGiftDisplayTitle = (g: UserGift): string => {
    const trimmed = (g.title || '').trim();
    if (trimmed && trimmed !== 'هدية مقتناة' && trimmed !== 'هدية سومرگرام' && trimmed !== 'Gift') {
      return trimmed;
    }
    const matched = effectiveCatalog.find(
      (item) => (g.giftId && item.id === g.giftId) || (g.iconKey && item.iconKey === g.iconKey)
    );
    if (matched?.title) return matched.title;
    if (g.iconKey && GIFT_TITLE_BY_ICON_KEY[g.iconKey]) return GIFT_TITLE_BY_ICON_KEY[g.iconKey];
    return 'تيدي';
  };
  const [tab, setTab] = useState<MediaTab>(isSelf ? 'stories' : 'media');
  const [selfEditing, setSelfEditing] = useState(false);
  const [storyFilter, setStoryFilter] = useState<'all' | 'pinned'>('all');
  const [nameDraft, setNameDraft] = useState(user?.name || '');
  const [usernameDraft, setUsernameDraft] = useState(user?.username || '');
  const [bioDraft, setBioDraft] = useState(user?.bio || '');
  const initialBday = parseBirthday(user?.birthday);
  const [bdayDay, setBdayDay] = useState(initialBday.day);
  const [bdayMonth, setBdayMonth] = useState(initialBday.month);
  const [bdayYear, setBdayYear] = useState(initialBday.year);
  const [musicDraft, setMusicDraft] = useState<AudioTrack | null | undefined>(user?.profileMusic);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [editingAlias, setEditingAlias] = useState(false);
  const [aliasDraft, setAliasDraft] = useState(contactAlias || user?.name || '');
  const [qrOpen, setQrOpen] = useState(false);
  const [sendGiftOpen, setSendGiftOpen] = useState(false);
  const [selectedCatalogGift, setSelectedCatalogGift] = useState<GiftCatalogItem>(effectiveCatalog[0]);
  const [giftNote, setGiftNote] = useState('');
  const [giftBusy, setGiftBusy] = useState(false);
  const [activeReceivedGift, setActiveReceivedGift] = useState<UserGift | null>(null);
  const [giftModalTab, setGiftModalTab] = useState<'shop' | 'market'>('shop');
  const [marketRarityFilter, setMarketRarityFilter] = useState<'all' | 'upgraded' | 'rare'>('all');
  const [listForSaleOpen, setListForSaleOpen] = useState(false);
  const [saleCurrency, setSaleCurrency] = useState<MarketCurrency>('stars');
  const [salePrice, setSalePrice] = useState('100');
  const [saleBusy, setSaleBusy] = useState(false);

  useEffect(() => {
    if (!effectiveCatalog.some((g) => g.id === selectedCatalogGift.id) && effectiveCatalog[0]) {
      setSelectedCatalogGift(effectiveCatalog[0]);
    }
  }, [effectiveCatalog, selectedCatalogGift.id]);

  // Stretchable Telegram-style avatar hero state (0 = circle, 1 = full-width hero)
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pullStartYRef = useRef<number | null>(null);
  const [pullProgress, setPullProgress] = useState(0);
  const [heroExpanded, setHeroExpanded] = useState(false);
  const [isPulling, setIsPulling] = useState(false);

  useEffect(() => {
    if (isSelf && user) {
      setNameDraft(user.name || '');
      setUsernameDraft(user.username || '');
      setBioDraft(user.bio || '');
      const parsed = parseBirthday(user.birthday);
      setBdayDay(parsed.day);
      setBdayMonth(parsed.month);
      setBdayYear(parsed.year);
      setMusicDraft(user.profileMusic ?? null);
    }
  }, [isSelf, user?.id, user?.name, user?.username, user?.bio, user?.birthday, user?.profileMusic]);

  const isSaved = chat?.type === 'saved';
  const isChannel = chat?.type === 'channel';
  const isGroup = chat?.type === 'group';
  const isMember = currentUserId ? Boolean(chat?.memberIds.includes(currentUserId)) : true;
  const isOwner = currentUserId ? chat?.ownerId === currentUserId : false;

  const title = isSaved
    ? 'الرسائل المحفوظة'
    : user
      ? (!isSelf && contactAlias) || user.name
      : chat?.title || 'حسابي';
  const username = isSaved ? undefined : user ? user.username : chat?.username;
  const avatarUrl = isSaved ? undefined : user ? user.avatarUrl : chat?.avatarUrl;
  const gradient = isSaved
    ? 'from-[#007aff] to-indigo-600'
    : user
      ? user.avatarGradient
      : chat?.avatarGradient || 'from-sky-500 to-indigo-700';
  const badge = isSaved ? 'none' : user ? user.badge : chat?.badge || 'none';
  const bio = isSaved ? 'مساحتك السحابية الخاصة' : user ? user.bio : chat?.description;
  const birthday = user?.birthday;
  const channelShortLink =
    (isChannel || isGroup) && chat
      ? getInviteLink(chat.id, chat.username, chat.inviteCode)
      : '';
  const subtitle = isSaved
    ? 'مساحتك السحابية الخاصة'
    : isChannel
      ? `${chat.isPrivateChannel ? 'قناة خاصة' : 'قناة عامة'} • ${Math.max(1, chat.memberIds.length)} مشترك`
      : isGroup
        ? `${Math.max(1, chat.memberIds.length)} عضو`
        : user?.isBot
          ? 'بوت'
          : formatLastSeenArabic(user?.lastSeen, user?.isOnline, hideLastSeen);

  const subscriberUsers = useMemo(() => {
    if (!chat || (!isChannel && !isGroup)) return [];
    const map = new Map<string, SGUser>();
    users.forEach((u) => map.set(u.id, u));
    return chat.memberIds.map((id) => map.get(id)).filter(Boolean) as SGUser[];
  }, [chat, isChannel, isGroup, users]);

  const mediaItems = useMemo(
    () => messages.filter((m) => (m.kind === 'image' || m.kind === 'video') && m.mediaUrl),
    [messages]
  );
  const fileItems = useMemo(
    () => messages.filter((m) => m.kind === 'file' || (m.text && m.text.startsWith('📎 '))),
    [messages]
  );
  const voiceItems = useMemo(
    () => messages.filter((m) => m.kind === 'voice' || m.kind === 'audio'),
    [messages]
  );
  const linkItems = useMemo(() => {
    const urls: { id: string; url: string; text: string }[] = [];
    const rx = /(https?:\/\/[^\s]+|sg\.me\/[a-zA-Z0-9_+-]+)/g;
    for (const m of messages) {
      const found = m.text.match(rx);
      if (found) found.forEach((u, i) => urls.push({ id: `${m.id}-${i}`, url: u, text: m.text }));
    }
    return urls;
  }, [messages]);

  const handleCopy = (value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopied(true);
    onNotify('تم النسخ بنجاح');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShareLink = (link: string) => {
    if (navigator.share) {
      navigator.share({ title, text: title, url: `https://${link}` }).catch(() => handleCopy(link));
    } else {
      handleCopy(link);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || !onEditSelf) return;
    try {
      const url = await compressImageFile(f, 960, 0.85);
      await onEditSelf({ avatarUrl: url });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر تحديث الصورة الشخصية');
    }
  };

  const handleMusicFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      onNotify('حجم الملف الصوتي يجب أن يكون أقل من 10 ميجابايت');
      return;
    }
    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const parts = baseName.split(/\s*-\s*/);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const track: AudioTrack = {
        id: `pm-${Date.now()}`,
        url: reader.result,
        title: parts.length > 1 ? parts.slice(1).join(' - ').trim() : baseName || 'مقطع صوتي',
        artist: parts.length > 1 ? parts[0].trim() : user?.name || '',
      };
      setMusicDraft(track);
      onNotify('تم تحميل الأغنية — اضغط حفظ لتثبيتها');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSelf = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!onEditSelf || !nameDraft.trim()) return;
    const cleanUser = usernameDraft.trim().replace(/^@+/, '').toLowerCase();
    if (cleanUser && (cleanUser.length < 3 || !/^[a-z0-9_]+$/.test(cleanUser))) {
      onNotify('اليوزر يجب أن يكون أحرف إنجليزية وأرقام فقط (3 أحرف على الأقل)');
      return;
    }
    let bdayIso = '';
    if (bdayDay && bdayMonth && bdayYear) {
      bdayIso = `${bdayYear}-${bdayMonth.padStart(2, '0')}-${bdayDay.padStart(2, '0')}`;
    } else if (bdayDay || bdayMonth || bdayYear) {
      onNotify('أكمل تاريخ الميلاد (يوم / شهر / سنة)');
      return;
    }
    setSaving(true);
    try {
      await onEditSelf({
        name: nameDraft.trim(),
        username: cleanUser || user?.username,
        bio: bioDraft.trim(),
        birthday: bdayIso,
        profileMusic: musicDraft ?? null,
      });
      setSelfEditing(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر حفظ التغييرات');
    } finally {
      setSaving(false);
    }
  };

  // Stretchable full-width avatar handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if ((scrollRef.current?.scrollTop ?? 0) <= 2) {
      pullStartYRef.current = e.touches[0].clientY;
    } else {
      pullStartYRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (pullStartYRef.current === null) return;
    const dy = e.touches[0].clientY - pullStartYRef.current;
    if (dy > 0 && (scrollRef.current?.scrollTop ?? 0) <= 2) {
      setIsPulling(true);
      setPullProgress(Math.min(1, dy / 130));
    } else if (dy < -18 && heroExpanded) {
      setHeroExpanded(false);
      setPullProgress(0);
    }
  };

  const handleTouchEnd = () => {
    pullStartYRef.current = null;
    setIsPulling(false);
    if (pullProgress > 0.42 && avatarUrl) {
      setHeroExpanded(true);
    }
    setPullProgress(0);
  };

  const handleScroll = () => {
    if (heroExpanded && (scrollRef.current?.scrollTop ?? 0) > 36) {
      setHeroExpanded(false);
    }
  };

  const effectiveExpand = avatarUrl ? (heroExpanded ? 1 : pullProgress) : 0;

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const list: string[] = [];
    for (let y = currentYear; y >= 1940; y--) list.push(String(y));
    return list;
  }, []);

  const renderStretchableAvatar = (isSelfMode: boolean) => {
    const canMorphFull = Boolean(avatarUrl) && effectiveExpand > 0.02;
    const expandedHeight = Math.round(112 + effectiveExpand * 228);
    const borderRadiusPx = Math.round((1 - effectiveExpand) * 999);
    const horizontalPad = Math.round((1 - effectiveExpand) * 16);

    return (
      <div
        className="relative flex w-full flex-col items-center text-center"
        style={{
          paddingTop: canMorphFull ? '0px' : '58px',
          transition: isPulling ? 'none' : 'padding 320ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {!canMorphFull && (
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 ${
              isChannel
                ? 'h-52 bg-gradient-to-b from-[#17212B] via-[#17212B]/85 to-transparent'
                : 'h-44 bg-gradient-to-b from-[#007aff]/14 via-sky-400/6 to-transparent dark:from-sky-500/18 dark:via-indigo-500/6 dark:to-transparent'
            }`}
          />
        )}

        <div className="relative flex w-full items-center justify-center">
          {!canMorphFull && !isSaved && !isChannel && !isGroup && (() => {
            const profileGifts = (user?.gifts || []).filter((g) => g.showOnProfile !== false);
            const orbitGifts: Array<Pick<UserGift, 'id' | 'iconKey' | 'rarity' | 'title' | 'customImageUrl' | 'customEmoji'>> = [];
            const worn = profileGifts.find((g) => g.isWorn);
            if (worn) orbitGifts.push(worn);
            else if (user?.wearableGiftIconKey) {
              orbitGifts.push({
                id: 'worn-virtual',
                iconKey: user.wearableGiftIconKey,
                rarity: 'upgraded',
                title: user.wearableGiftTitle || 'هدية مميزة',
              });
            }
            for (const g of profileGifts) {
              if (orbitGifts.length >= 4) break;
              if (!orbitGifts.some((o) => o.id === g.id)) orbitGifts.push(g);
            }
            const orbitSlots = [
              'top-0 -right-11 sg-gift-levitate',
              'bottom-1 -left-11 sg-gift-levitate-alt',
              '-top-2 -left-10 sg-gift-levitate',
              'bottom-0 -right-10 sg-gift-levitate-alt',
            ];
            return orbitGifts.slice(0, 4).map((og, idx) => (
              <div
                key={og.id}
                title={og.title}
                onClick={() => {
                  const full = profileGifts.find((g) => g.id === og.id);
                  if (full) setActiveReceivedGift(full);
                }}
                className={`absolute z-20 cursor-pointer transition-transform hover:scale-110 ${orbitSlots[idx]}`}
              >
                <GiftArt
                  iconKey={og.iconKey}
                  rarity={og.rarity}
                  size="sm"
                  customImageUrl={og.customImageUrl}
                  customEmoji={og.customEmoji}
                  frameless
                  animated
                />
              </div>
            ));
          })()}

          <div
            onClick={() => {
              if (avatarUrl) setHeroExpanded((v) => !v);
            }}
            className={`relative flex items-center justify-center overflow-hidden shadow-xl shadow-slate-900/15 dark:shadow-black/40 ${
              avatarUrl ? 'cursor-pointer' : ''
            }`}
            style={{
              width: canMorphFull ? `calc(100% - ${horizontalPad * 2}px)` : isChannel ? '88px' : '112px',
              height: `${canMorphFull ? expandedHeight : isChannel ? 88 : 112}px`,
              borderRadius: `${canMorphFull ? borderRadiusPx : 999}px`,
              transition: isPulling
                ? 'none'
                : 'width 320ms cubic-bezier(0.22, 1, 0.36, 1), height 320ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 320ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {isSaved ? (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#007aff] to-indigo-600 text-white">
                <Bookmark className="h-12 w-12 fill-white/95" />
              </div>
            ) : avatarUrl ? (
              <>
                <img
                  src={avatarUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-45 blur-2xl"
                />
                <img
                  src={avatarUrl}
                  alt={title}
                  referrerPolicy="no-referrer"
                  className="relative z-10 h-full w-full object-cover"
                />
              </>
            ) : (
              <div
                className={`flex h-full w-full items-center justify-center bg-gradient-to-br text-4xl font-bold text-white ${gradient}`}
                style={{
                  transform: `scale(${1 + pullProgress * 0.14})`,
                  transition: isPulling ? 'none' : 'transform 260ms ease-out',
                }}
              >
                {(title || 'س').trim()[0]?.toUpperCase() || 'س'}
              </div>
            )}

            {isSelfMode && (
              <label
                onClick={(e) => e.stopPropagation()}
                title="تغيير الصورة الشخصية"
                className="absolute bottom-2 left-2 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--sg-bg-mid)] bg-[#007aff] text-white shadow-lg transition hover:bg-[#0066d6] active:scale-95"
              >
                <Camera className="h-4 w-4" />
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </label>
            )}

            {canMorphFull && effectiveExpand > 0.7 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-5 pb-4 pt-12 text-right text-white">
                <div className="flex items-center gap-1.5">
                  <h1 className="text-2xl font-bold">
                    <AppleEmojiText text={isSelfMode ? nameDraft || title : title} />
                  </h1>
                  <VerifiedBadge badge={badge} size="lg" />
                </div>
                {!isSelfMode && <p className="text-xs text-white/85">{subtitle}</p>}
              </div>
            )}
          </div>
        </div>

        {!(canMorphFull && effectiveExpand > 0.7) && (
          <>
            <div className="mt-4 flex items-center gap-1.5 px-4">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                <AppleEmojiText text={isSelfMode ? nameDraft || title : title} />
              </h1>
              <VerifiedBadge badge={badge} size="lg" />
            </div>

            {!isSaved && !isChannel && !isGroup && username && (
              <button
                type="button"
                onClick={() => handleCopy(`@${username}`)}
                className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--sg-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--sg-accent)] transition hover:opacity-85"
              >
                <span dir="ltr">@{username}</span>
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            )}

            {!isSelfMode && (
              <p
                className={`mt-1 px-4 text-sm font-medium ${
                  isUserCurrentlyOnline(user?.lastSeen, user?.isOnline) &&
                  !hideLastSeen &&
                  !isChannel &&
                  !isGroup &&
                  !isSaved
                    ? 'text-[#2AABEE]'
                    : 'text-slate-500 dark:text-[#7F91A4]'
                }`}
              >
                {subtitle}
              </p>
            )}

            {isChannel &&
              (chat?.ownerId === currentUserId || Boolean(chat?.adminIds?.includes(currentUserId || ''))) &&
              (chat?.boostLevel || 0) > 0 && (
                <div className="mt-2 flex items-center justify-center px-4">
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/18 px-3 py-1 text-xs font-bold text-violet-300">
                    <Zap className="h-3.5 w-3.5 fill-violet-400 text-violet-400" />
                    <span className="sg-tabular">
                      المستوى {chat?.boostLevel} · {chat?.boostCount || 0} تعزيز
                    </span>
                  </span>
                </div>
              )}

            {!isSaved && !isChannel && !isGroup && user?.profileMusic && (
              <button
                type="button"
                onClick={() => onPlayAudio?.(user.profileMusic!)}
                className="sg-glass mt-2.5 inline-flex max-w-[85%] items-center gap-2 rounded-full py-1.5 pr-2 pl-3.5 text-right shadow-sm transition active:scale-[0.98]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#007aff] text-white">
                  {activeAudioTrackId === user.profileMusic.id && isAudioPlaying ? (
                    <Pause className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-bold leading-tight text-slate-900 dark:text-white">
                    {user.profileMusic.title}
                  </div>
                  {user.profileMusic.artist && (
                    <div className="truncate text-[10px] leading-tight text-slate-500 dark:text-slate-300">
                      {user.profileMusic.artist}
                    </div>
                  )}
                </div>
                <Disc3
                  className={`h-4 w-4 shrink-0 text-[#007aff] dark:text-sky-400 ${
                    activeAudioTrackId === user.profileMusic.id && isAudioPlaying ? 'animate-spin' : ''
                  }`}
                />
              </button>
            )}

            {isSelfMode && (
              <label className="mt-2.5 cursor-pointer text-xs font-semibold text-[#007aff] dark:text-sky-400">
                تغيير الصورة الشخصية
                <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
              </label>
            )}
          </>
        )}
      </div>
    );
  };

  const pinnedStories = useMemo(() => userStories.filter((s) => s.isPinned), [userStories]);

  const visibleProfileStories = isSelf
    ? storyFilter === 'pinned'
      ? pinnedStories
      : userStories
    : pinnedStories;

  const renderStoriesGrid = () => {
    if (visibleProfileStories.length === 0) {
      return (
        <EmptyState
          label={
            isSelf
              ? storyFilter === 'pinned'
                ? 'لا توجد قصص في الهايلايت بعد — أضف أي قصة من أرشيفك'
                : 'لا توجد قصص في أرشيفك بعد'
              : 'لا توجد قصص في الهايلايت في هذا الملف الشخصي'
          }
        />
      );
    }
    return (
      <div className="grid grid-cols-3 gap-2">
        {visibleProfileStories.map((st) => {
          const isVid = st.mediaType === 'video' && Boolean(st.videoUrl);
          const isImg = Boolean(st.imageUrl);
          return (
            <div
              key={st.id}
              onClick={() => onOpenStory?.(st)}
              className={`group relative aspect-[3/4] cursor-pointer overflow-hidden rounded-2xl bg-gradient-to-br shadow-sm transition active:scale-[0.98] ${st.bgGradient}`}
            >
              {isVid ? (
                <video src={st.videoUrl} muted playsInline className="h-full w-full object-cover" />
              ) : isImg ? (
                <img
                  src={st.imageUrl}
                  alt={st.caption || st.text || 'قصة'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-2.5 text-center text-[11px] font-bold leading-snug text-white">
                  <span className="line-clamp-4">{st.caption || st.text}</span>
                </div>
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/65 to-transparent" />

              {st.isPinned && (
                <span className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xs">
                  <Pin className="h-3 w-3 rotate-45" />
                </span>
              )}

              <div className="sg-tabular absolute bottom-1.5 right-2 flex items-center gap-1 text-[10px] font-semibold text-white">
                <Eye className="h-3 w-3" />
                <span>{Math.max(1, st.viewerIds.length)}</span>
              </div>

              {isSelf && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-1.5 left-1.5 flex items-center gap-1"
                >
                  {onTogglePinStory && (
                    <button
                      type="button"
                      title={st.isPinned ? 'إزالة من الهايلايت' : 'إضافة إلى الهايلايت'}
                      onClick={() => onTogglePinStory(st.id)}
                      className={`flex h-6 w-6 items-center justify-center rounded-full backdrop-blur-xs transition ${
                        st.isPinned
                          ? 'bg-[#007aff] text-white'
                          : 'bg-black/45 text-white hover:bg-[#007aff]'
                      }`}
                    >
                      <Pin className="h-3 w-3" />
                    </button>
                  )}
                  {onDeleteStory && (
                    <button
                      type="button"
                      title="حذف القصة نهائياً"
                      onClick={() => onDeleteStory(st.id)}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-rose-200 backdrop-blur-xs transition hover:bg-rose-500 hover:text-white"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  if (isSelf && selfEditing) {
    return (
      <div className="sg-view-enter relative flex h-full w-full flex-col overflow-hidden bg-[var(--sg-bg-mid)]">
        <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-2.5">
          <button
            type="button"
            onClick={() => setSelfEditing(false)}
            aria-label="إلغاء التعديل"
            className="sg-glass-strong pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full shadow-lg shadow-slate-900/12 transition active:scale-95"
          >
            <ArrowRight className="h-5 w-5" />
          </button>

          <button
            type="button"
            disabled={saving || !nameDraft.trim()}
            onClick={() => handleSaveSelf()}
            className="sg-glass-strong pointer-events-auto flex h-10 items-center justify-center rounded-full px-4 text-[14.5px] font-bold text-[#007aff] shadow-lg shadow-slate-900/12 transition hover:bg-sky-500/10 active:scale-95 disabled:opacity-45 dark:text-sky-400"
          >
            {saving ? '...' : 'حفظ'}
          </button>
        </div>

        <div
          ref={scrollRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onScroll={handleScroll}
          className="sg-scrollbar flex-1 overflow-y-auto pb-44"
        >
          {renderStretchableAvatar(true)}

          <form onSubmit={handleSaveSelf} className="mt-5 space-y-3 px-4">
            <div className="divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-[24px] border border-[var(--sg-glass-hairline)] bg-white/62 shadow-sm backdrop-blur-md dark:bg-white/[0.06]">
              <div className="px-4 py-3">
                <label className="mb-1 block text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="اكتب اسمك الكامل"
                  className="w-full bg-transparent text-[15.5px] font-medium text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
                />
              </div>

              <div className="px-4 py-3">
                <label className="mb-1 block text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                  النبذة التعريفية
                </label>
                <textarea
                  rows={2}
                  maxLength={160}
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  placeholder="أضف نبذة قصيرة عنك..."
                  className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
                />
              </div>
            </div>

            <div className="divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-[24px] border border-[var(--sg-glass-hairline)] bg-white/62 shadow-sm backdrop-blur-md dark:bg-white/[0.06]">
              <div className="px-4 py-3">
                <label className="mb-1 block text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                  اسم المستخدم
                </label>
                <div className="flex items-center gap-1" dir="ltr">
                  <span className="text-[15px] font-semibold text-[#007aff] dark:text-sky-400">@</span>
                  <input
                    type="text"
                    value={usernameDraft}
                    onChange={(e) => setUsernameDraft(e.target.value.replace(/^@+/, ''))}
                    placeholder="username"
                    className="w-full bg-transparent text-left text-[15px] font-medium text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <label className="mb-1.5 block text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                    تاريخ الميلاد (يوم / شهر / سنة)
                  </label>
                  <div className="flex items-center gap-1.5" dir="ltr">
                    <select
                      aria-label="اليوم"
                      value={bdayDay}
                      onChange={(e) => setBdayDay(e.target.value)}
                      className="sg-tabular h-9 min-w-[60px] rounded-xl bg-slate-900/6 px-2 text-center text-[14px] font-semibold text-slate-900 outline-none dark:bg-white/10 dark:text-white"
                    >
                      <option value="">يوم</option>
                      {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <span className="text-sm font-bold text-slate-400">/</span>
                    <select
                      aria-label="الشهر"
                      value={bdayMonth}
                      onChange={(e) => setBdayMonth(e.target.value)}
                      className="sg-tabular h-9 min-w-[64px] rounded-xl bg-slate-900/6 px-2 text-center text-[14px] font-semibold text-slate-900 outline-none dark:bg-white/10 dark:text-white"
                    >
                      <option value="">شهر</option>
                      {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <span className="text-sm font-bold text-slate-400">/</span>
                    <select
                      aria-label="السنة"
                      value={bdayYear}
                      onChange={(e) => setBdayYear(e.target.value)}
                      className="sg-tabular h-9 min-w-[76px] rounded-xl bg-slate-900/6 px-2 text-center text-[14px] font-semibold text-slate-900 outline-none dark:bg-white/10 dark:text-white"
                    >
                      <option value="">سنة</option>
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <Cake className="h-5 w-5 shrink-0 text-rose-400" />
              </div>
            </div>

            <div className="overflow-hidden rounded-[24px] border border-[var(--sg-glass-hairline)] bg-white/62 p-4 shadow-sm backdrop-blur-md dark:bg-white/[0.06]">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[12.5px] font-bold text-slate-700 dark:text-slate-200">
                  <Music className="h-4 w-4 text-[#007aff] dark:text-sky-400" />
                  <span>أغنية الملف الشخصي</span>
                </div>
                {musicDraft && (
                  <button
                    type="button"
                    onClick={() => setMusicDraft(null)}
                    className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-1 text-[11px] font-semibold text-rose-500"
                  >
                    <X className="h-3 w-3" />
                    <span>إزالة</span>
                  </button>
                )}
              </div>

              {musicDraft ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={musicDraft.title}
                    onChange={(e) => setMusicDraft({ ...musicDraft, title: e.target.value })}
                    placeholder="عنوان الأغنية..."
                    className="h-9.5 w-full rounded-xl bg-slate-900/6 px-3 text-sm font-medium outline-none dark:bg-white/10"
                  />
                  <input
                    type="text"
                    value={musicDraft.artist}
                    onChange={(e) => setMusicDraft({ ...musicDraft, artist: e.target.value })}
                    placeholder="اسم الفنان / الوصف..."
                    className="h-9.5 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/10"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#007aff] dark:text-sky-400">
                    <Music className="h-3.5 w-3.5" />
                    <span>تغيير الملف الصوتي</span>
                    <input
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.ogg"
                      onChange={handleMusicFilePick}
                      className="hidden"
                    />
                  </label>
                </div>
              ) : (
                <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#007aff]/12 text-xs font-bold text-[#007aff] transition hover:bg-[#007aff]/18 dark:bg-sky-500/15 dark:text-sky-300">
                  <Music className="h-4 w-4" />
                  <span>اختر أغنية أو مقطع صوتي لتثبيته</span>
                  <input
                    type="file"
                    accept="audio/*,.mp3,.m4a,.wav,.ogg"
                    onChange={handleMusicFilePick}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="sg-view-enter relative flex h-full w-full flex-col overflow-hidden bg-[var(--sg-bg-mid)]">
      <div className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-2.5">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="رجوع"
            className="sg-glass-strong pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full shadow-lg shadow-slate-900/12 transition active:scale-95"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        ) : (
          <div className="w-10" />
        )}

        {isSelf ? (
          <button
            type="button"
            onClick={() => setSelfEditing(true)}
            className="sg-glass-strong pointer-events-auto flex h-10 items-center justify-center rounded-full px-4 text-[14px] font-bold text-[#007aff] shadow-lg shadow-slate-900/12 transition active:scale-95 dark:text-sky-400"
          >
            تعديل
          </button>
        ) : canManageChannel && (isChannel || isGroup) && onOpenManage ? (
          <button
            type="button"
            onClick={onOpenManage}
            className="sg-glass-strong pointer-events-auto flex h-10 items-center justify-center rounded-full px-4 text-[14px] font-bold text-[#007aff] shadow-lg shadow-slate-900/12 transition active:scale-95 dark:text-sky-400"
          >
            تعديل
          </button>
        ) : canEditBot && user?.isBot && onEditBot ? (
          <button
            type="button"
            onClick={onEditBot}
            className="sg-glass-strong pointer-events-auto flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-[13.5px] font-bold text-[#007aff] shadow-lg shadow-slate-900/12 transition active:scale-95 dark:text-sky-400"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>تعديل البوت</span>
          </button>
        ) : (
          <div className="w-10" />
        )}
      </div>

      <div
        ref={scrollRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onScroll={handleScroll}
        className={`sg-scrollbar flex-1 overflow-y-auto ${isSelf ? 'pb-44' : 'pb-28'}`}
      >
        {renderStretchableAvatar(false)}

        <div className="px-4">
          {!isSaved && !isSelf && (
            <div className="mx-auto mt-5 flex max-w-sm items-center justify-center gap-3">
              {isChannel ? (
                <>
                  <CircleAction
                    icon={<PlusCircle className="h-5 w-5" />}
                    label="قصة"
                    onClick={() => (onAddStory ? onAddStory() : onNotify('اضغط + من شريط القصص لنشر قصة'))}
                  />
                  <CircleAction
                    icon={chat?.isMuted ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
                    label={chat?.isMuted ? 'تفعيل' : 'كتم'}
                    onClick={() => (onToggleMute ? onToggleMute() : onNotify('تم تحديث حالة التنبيهات'))}
                  />
                  {onBoostChannel && chat && (
                    <CircleAction
                      icon={<Zap className="h-5 w-5 text-violet-400" />}
                      label="تعزيز"
                      onClick={() => {
                        void onBoostChannel(chat.id);
                      }}
                    />
                  )}
                  {onSendChannelGift && chat && (
                    <CircleAction
                      icon={<Gift className="h-5 w-5 text-pink-400" />}
                      label="هدية"
                      onClick={() => setSendGiftOpen(true)}
                    />
                  )}
                  <CircleAction
                    icon={<Radio className="h-5 w-5" />}
                    label="بث"
                    onClick={() => onNotify('البث المباشر الصوتي للقناة قيد التجهيز')}
                  />
                </>
              ) : (
                <>
                  <CircleAction
                    icon={<MessageCircle className="h-5 w-5" />}
                    label="مراسلة"
                    onClick={() => (onMessage ? onMessage() : onBack?.())}
                  />
                  {user && !user.isBot && onSendGift && (
                    <CircleAction
                      icon={<Gift className="h-5 w-5 text-pink-400" />}
                      label="هدية"
                      onClick={() => setSendGiftOpen(true)}
                    />
                  )}
                  <CircleAction
                    icon={chat?.isMuted ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
                    label={chat?.isMuted ? 'تفعيل' : 'كتم'}
                    onClick={() => (onToggleMute ? onToggleMute() : onNotify('تم تحديث حالة التنبيهات'))}
                  />
                  {user?.isBot && canEditBot && onEditBot ? (
                    <CircleAction
                      icon={<Edit3 className="h-5 w-5" />}
                      label="تعديل البوت"
                      onClick={onEditBot}
                    />
                  ) : user && !user.isBot && onSaveContactAlias ? (
                    <CircleAction
                      icon={contactAlias ? <Edit3 className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
                      label={contactAlias ? 'تعديل الاسم' : 'إضافة جهة'}
                      onClick={() => {
                        setAliasDraft(contactAlias || user.name);
                        setEditingAlias((v) => !v);
                      }}
                    />
                  ) : user && !user.isBot && onToggleBlock ? (
                    <CircleAction
                      icon={<Ban className={`h-5 w-5 ${isBlocked ? 'text-rose-500' : ''}`} />}
                      label={isBlocked ? 'فك الحظر' : 'حظر'}
                      onClick={onToggleBlock}
                    />
                  ) : (
                    <CircleAction
                      icon={<Search className="h-5 w-5" />}
                      label="بحث"
                      onClick={() => (onSearchInChat ? onSearchInChat() : onBack?.())}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {editingAlias && user && onSaveContactAlias && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSaveContactAlias(aliasDraft.trim());
                setEditingAlias(false);
              }}
              className="mt-3 flex items-center gap-2 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/65 p-2 backdrop-blur-md dark:bg-white/[0.08]"
            >
              <input
                type="text"
                value={aliasDraft}
                onChange={(e) => setAliasDraft(e.target.value)}
                placeholder="الاسم الذي يظهر لك..."
                className="h-9 flex-1 rounded-xl bg-slate-900/6 px-3 text-sm outline-none dark:bg-white/10"
              />
              <button
                type="submit"
                className="h-9 rounded-xl bg-[#007aff] px-3.5 text-xs font-bold text-white"
              >
                حفظ
              </button>
            </form>
          )}

          {!isSaved && (
            <div className="mt-5 divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-[26px] border border-[var(--sg-glass-hairline)] bg-white/62 shadow-sm backdrop-blur-md dark:bg-white/[0.06]">
              {(isChannel || isGroup) && channelShortLink && (
                <div className="flex w-full items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleCopy(channelShortLink)}
                    className="min-w-0 flex-1 text-right"
                  >
                    <div className="sg-ltr truncate text-right text-[15px] font-medium text-[#2AABEE]">
                      {channelShortLink}
                    </div>
                    <div className="text-[11.5px] text-slate-500">
                      {isChannel ? 'رابط الدعوة' : 'رابط المجموعة'}
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setQrOpen(true)}
                      aria-label="رمز QR"
                      className="sg-glass-btn flex h-8 w-8 items-center justify-center rounded-full text-[#2AABEE]"
                    >
                      <QrCode className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(channelShortLink)}
                      aria-label="نسخ الرابط"
                      className="sg-glass-btn flex h-8 w-8 items-center justify-center rounded-full text-slate-300"
                    >
                      {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {!isChannel && !isGroup && username && (
                <button
                  type="button"
                  onClick={() => handleCopy(`@${username}`)}
                  className="flex w-full items-center justify-between px-4 py-3 text-right hover:bg-slate-900/3 dark:hover:bg-white/4"
                >
                  <div>
                    <div className="sg-ltr text-right text-[15px] font-medium text-[#007aff] dark:text-sky-400">
                      @{username}
                    </div>
                    <div className="text-[11.5px] text-slate-500">اسم المستخدم</div>
                  </div>
                  {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4 text-slate-400" />}
                </button>
              )}

              <div className="px-4 py-3">
                <div className="text-[14.5px] leading-relaxed">{bio || 'لا توجد نبذة تعريفية بعد.'}</div>
                <div className="mt-0.5 text-[11.5px] text-slate-500">
                  {isChannel ? 'الوصف' : 'النبذة'}
                </div>
              </div>

              {birthday && (
                <div className="flex items-center justify-between px-4 py-3">
                  <div>
                    <div dir="ltr" className="sg-tabular text-right text-[14.5px] font-medium">
                      {formatBirthdayDisplay(birthday)}
                    </div>
                    <div className="text-[11.5px] text-slate-500">تاريخ الميلاد</div>
                  </div>
                  <Cake className="h-4.5 w-4.5 text-rose-400" />
                </div>
              )}
            </div>
          )}

          {(isChannel || isGroup) && !isOwner && (
            <div className="mt-3">
              {!isMember && onJoinChannel ? (
                <button
                  type="button"
                  onClick={onJoinChannel}
                  className="flex h-11 w-full items-center justify-center rounded-2xl bg-[#007aff] text-sm font-bold text-white shadow-md"
                >
                  {isChannel ? 'انضمام إلى القناة' : 'انضمام إلى المجموعة'}
                </button>
              ) : isMember && onLeaveChannel ? (
                <button
                  type="button"
                  onClick={onLeaveChannel}
                  className="sg-card-solid flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold text-rose-500 transition hover:bg-rose-500/10"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isChannel ? 'مغادرة القناة' : 'مغادرة المجموعة'}</span>
                </button>
              ) : null}
            </div>
          )}

          {/* Members / Subscribers — Clean non-overlapping row */}
          {((isChannel && canManageChannel) || isGroup) && (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center gap-1.5 px-2 text-xs font-bold text-slate-500">
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {isChannel
                    ? `المشتركون (${subscriberUsers.length}) — مرئي للمالك والمشرفين فقط`
                    : `الأعضاء (${subscriberUsers.length})`}
                </span>
              </div>
              <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                {subscriberUsers.map((su) => (
                  <div key={su.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Avatar
                        name={su.name}
                        imageUrl={su.avatarUrl}
                        gradient={su.avatarGradient}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-1 text-sm font-semibold">
                          <span className="truncate">{su.name}</span>
                          <VerifiedBadge badge={su.badge} size="sm" />
                        </div>
                        <div dir="ltr" className="truncate text-right text-[11px] text-slate-500">
                          @{su.username}
                        </div>
                      </div>
                    </div>
                    {su.id === chat?.ownerId ? (
                      <span className="shrink-0 whitespace-nowrap rounded-md bg-[#007aff]/12 px-2 py-0.5 text-[10px] font-bold text-[#007aff]">
                        مالك
                      </span>
                    ) : chat?.adminIds.includes(su.id) ? (
                      <span className="shrink-0 whitespace-nowrap rounded-md bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        مشرف
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stories / Gifts / Media / Files / Links / Voice Tabs */}
          <div className="mt-5">
            {(() => {
              const showStoriesTab = isSelf || (!isSaved && !isChannel && !isGroup && pinnedStories.length > 0);
              const targetGifts = isChannel ? chat?.gifts || [] : user?.gifts || [];
              const showGiftsTab =
                !isSaved && !isGroup && (isSelf || targetGifts.some((g) => g.showOnProfile !== false));
              const tabs: { id: MediaTab; label: string }[] = [
                ...(showStoriesTab
                  ? [{ id: 'stories' as MediaTab, label: isSelf ? 'القصص' : 'الهايلايت' }]
                  : []),
                ...(showGiftsTab ? [{ id: 'gifts' as MediaTab, label: 'الهدايا' }] : []),
                { id: 'media', label: 'الوسائط' },
                { id: 'files', label: 'الملفات' },
                { id: 'links', label: 'الروابط' },
                { id: 'voice', label: 'الصوتيات' },
              ];
              return (
                <div className="sg-no-scrollbar flex items-center gap-1 overflow-x-auto rounded-2xl bg-slate-900/6 p-1 dark:bg-white/6">
                  {tabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTab(t.id)}
                      className={`min-h-[36px] flex-1 shrink-0 rounded-xl px-2.5 text-[11.5px] font-semibold whitespace-nowrap transition ${
                        tab === t.id
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-[#2AABEE] dark:text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              );
            })()}

            <div className="mt-3">
              {tab === 'stories' && (
                <div className="space-y-3">
                  {isSelf && (
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setStoryFilter('all')}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          storyFilter === 'all'
                            ? 'bg-[#007aff] text-white shadow-sm'
                            : 'bg-slate-900/6 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                        }`}
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>أرشيف القصص ({userStories.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setStoryFilter('pinned')}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                          storyFilter === 'pinned'
                            ? 'bg-[#007aff] text-white shadow-sm'
                            : 'bg-slate-900/6 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                        <span>الهايلايت ({pinnedStories.length})</span>
                      </button>
                    </div>
                  )}
                  {renderStoriesGrid()}
                </div>
              )}

              {tab === 'media' &&
                (mediaItems.length === 0 ? (
                  <EmptyState label="لا توجد صور أو فيديوهات مشتركة" />
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {mediaItems.map((m) =>
                      m.kind === 'video' ? (
                        <video
                          key={m.id}
                          src={m.mediaUrl}
                          className="aspect-square w-full rounded-xl object-cover"
                          muted
                        />
                      ) : (
                        <img
                          key={m.id}
                          src={m.mediaUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          onClick={() => onOpenImage(m.mediaUrl!)}
                          className="aspect-square w-full cursor-pointer rounded-xl object-cover"
                        />
                      )
                    )}
                  </div>
                ))}

              {tab === 'files' &&
                (fileItems.length === 0 ? (
                  <EmptyState label="لا توجد ملفات مشتركة" />
                ) : (
                  <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                    {fileItems.map((m) => (
                      <a
                        key={m.id}
                        href={m.mediaUrl}
                        download={m.fileName || 'file'}
                        className="flex items-center gap-3 px-3.5 py-2.5"
                      >
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-500">
                          <FileText className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{m.fileName || m.text}</div>
                          <div className="sg-tabular text-xs text-slate-500">{formatFileSize(m.fileSize)}</div>
                        </div>
                      </a>
                    ))}
                  </div>
                ))}

              {tab === 'links' &&
                (linkItems.length === 0 ? (
                  <EmptyState label="لا توجد روابط مشتركة" />
                ) : (
                  <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                    {linkItems.map((l) => (
                      <a
                        key={l.id}
                        href={l.url.startsWith('http') ? l.url : `https://${l.url}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-3 px-3.5 py-2.5"
                      >
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500">
                          <Link2 className="h-5 w-5" />
                        </span>
                        <span className="sg-ltr truncate text-xs font-medium text-sky-500">{l.url}</span>
                      </a>
                    ))}
                  </div>
                ))}

              {tab === 'gifts' && (() => {
                const sourceList = isChannel ? chat?.gifts || [] : user?.gifts || [];
                const giftList = sourceList.filter((g) => isSelf || isChannel || g.showOnProfile !== false);
                if (giftList.length === 0) {
                  return (
                    <EmptyState
                      label={
                        isSelf
                          ? 'لم تستلم أي هدايا بعد'
                          : isChannel
                            ? 'لا توجد هدايا مرسلة لهذه القناة بعد'
                            : 'لا توجد هدايا معروضة في هذا الملف الشخصي'
                      }
                    />
                  );
                }
                return (
                  <div className="grid grid-cols-3 gap-2">
                    {giftList.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setActiveReceivedGift(g)}
                        className="sg-card-solid relative flex flex-col items-center gap-1.5 rounded-2xl p-3 text-center transition active:scale-95"
                      >
                        {g.isWorn && isSelf && (
                          <span className="absolute top-1.5 left-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-violet-500 text-white shadow">
                            <Award className="h-3 w-3" />
                          </span>
                        )}
                        <GiftArt
                          iconKey={g.iconKey}
                          rarity={g.rarity}
                          size="md"
                          pattern={g.pattern}
                          backdropGradient={g.backdropGradient}
                          customImageUrl={g.customImageUrl}
                          customEmoji={g.customEmoji}
                        />
                        <div className="w-full truncate text-[11.5px] font-bold">
                          {resolveGiftDisplayTitle(g)}
                        </div>
                        <div
                          dir="ltr"
                          className={`sg-tabular rounded-full px-1.5 py-0.5 text-[9.5px] font-bold ${
                            g.rarity === 'upgraded'
                              ? 'bg-amber-500/22 text-amber-300'
                              : 'bg-sky-500/18 text-sky-300'
                          }`}
                        >
                          {g.serialNumber || `#${String(g.id).replace(/\D/g, '').slice(-3).padStart(3, '0')}`}
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })()}

              {tab === 'voice' &&
                (voiceItems.length === 0 ? (
                  <EmptyState label="لا توجد رسائل صوتية مشتركة" />
                ) : (
                  <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                    {voiceItems.map((m) => (
                      <div key={m.id} className="flex items-center gap-3 px-3.5 py-2.5">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                          <Mic className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium">{m.senderName}</div>
                          <div className="sg-tabular text-xs text-slate-500">{m.voiceDuration || 1} ثانية</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {qrOpen && channelShortLink && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
          onClick={() => setQrOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sg-glass-strong sg-pop w-full max-w-xs space-y-4 rounded-[30px] p-5 text-center shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">رمز الدعوة QR</h3>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="sg-glass-btn flex h-8 w-8 items-center justify-center rounded-full"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mx-auto flex h-48 w-48 items-center justify-center rounded-2xl bg-white p-3 shadow-inner">
              <DeterministicQrSvg value={`https://${channelShortLink}`} />
            </div>
            <div>
              <div className="text-sm font-bold">{title}</div>
              <div dir="ltr" className="mt-0.5 text-xs font-semibold text-[#2AABEE]">
                {channelShortLink}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleShareLink(channelShortLink)}
                className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#2AABEE] text-xs font-bold text-white"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>مشاركة</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy(channelShortLink)}
                className="sg-glass-btn flex h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>نسخ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {sendGiftOpen && ((user && onSendGift) || (isChannel && chat && onSendChannelGift)) && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => setSendGiftOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sg-glass-strong sg-sheet-up flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-[30px] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <h3 className="text-[15px] font-bold">
                  إرسال هدية إلى {isChannel ? chat?.title : user?.name}
                </h3>
                <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400">
                  <Star className="h-3 w-3 fill-amber-400" />
                  <span className="sg-tabular">رصيدك الخاص: {myStarsBalance} نجمة</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSendGiftOpen(false)}
                className="sg-glass-btn flex h-8 w-8 items-center justify-center rounded-full"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-4 pt-3">
              <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white/8 p-1">
                <button
                  type="button"
                  onClick={() => setGiftModalTab('shop')}
                  className={`h-8.5 rounded-xl text-xs font-bold transition ${
                    giftModalTab === 'shop' ? 'bg-[#2AABEE] text-white shadow' : 'text-slate-300'
                  }`}
                >
                  متجر الهدايا
                </button>
                <button
                  type="button"
                  onClick={() => setGiftModalTab('market')}
                  className={`h-8.5 rounded-xl text-xs font-bold transition ${
                    giftModalTab === 'market' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-300'
                  }`}
                >
                  سوق الهدايا ({marketListings.length})
                </button>
              </div>
            </div>

            {giftModalTab === 'shop' ? (
              <>
                <div className="sg-scrollbar flex-1 space-y-3 overflow-y-auto p-4">
                  <div className="grid grid-cols-2 gap-2">
                    {effectiveCatalog.map((item) => {
                      const selected = selectedCatalogGift.id === item.id;
                      const remaining =
                        typeof item.stockLimit === 'number'
                          ? Math.max(0, item.stockLimit - (item.stockSold || 0))
                          : null;
                      const soldOut = remaining === 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={soldOut}
                          onClick={() => setSelectedCatalogGift(item)}
                          className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition active:scale-95 disabled:opacity-45 ${
                            selected
                              ? 'border-[#2AABEE] bg-[#2AABEE]/16'
                              : 'border-white/10 bg-white/5 hover:bg-white/8'
                          }`}
                        >
                          <GiftArt
                            iconKey={item.iconKey}
                            rarity={item.rarity}
                            size="lg"
                            pattern={item.pattern}
                            backdropGradient={item.gradient}
                            customImageUrl={item.customImageUrl}
                            customEmoji={item.customEmoji}
                          />
                          <div className="text-xs font-bold">{item.title}</div>
                          <div className="text-[10px] text-slate-400">
                            {item.supplyLabel || getRarityLabel(item.rarity)}
                          </div>
                          {remaining !== null && (
                            <div className="sg-tabular rounded-full bg-rose-500/15 px-2 py-0.5 text-[9.5px] font-bold text-rose-300">
                              {soldOut ? 'نفدت الكمية' : `متبقي ${remaining}/${item.stockLimit}`}
                            </div>
                          )}
                          <div className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-400">
                            <Star className="h-3 w-3 fill-amber-400" />
                            <span className="sg-tabular">{item.starsCost}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      رسالة مع الهدية (اختياري)
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      placeholder="اكتب ملاحظة لطيفة..."
                      className="h-10 w-full rounded-xl bg-black/25 px-3 text-xs outline-none placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div className="border-t border-white/10 p-4">
                  {(() => {
                    const selectedSoldOut =
                      typeof selectedCatalogGift.stockLimit === 'number' &&
                      selectedCatalogGift.stockLimit - (selectedCatalogGift.stockSold || 0) <= 0;
                    return (
                      <button
                        type="button"
                        disabled={giftBusy || selectedSoldOut || myStarsBalance < selectedCatalogGift.starsCost}
                        onClick={async () => {
                          setGiftBusy(true);
                          try {
                            const ok =
                              isChannel && chat && onSendChannelGift
                                ? await onSendChannelGift(chat.id, selectedCatalogGift, giftNote.trim())
                                : user && onSendGift
                                  ? await onSendGift(user.id, selectedCatalogGift, giftNote.trim())
                                  : false;
                            if (ok) {
                              setGiftNote('');
                              setSendGiftOpen(false);
                            }
                          } finally {
                            setGiftBusy(false);
                          }
                        }}
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#2AABEE] text-sm font-bold text-white shadow-lg disabled:opacity-45"
                      >
                        <Gift className="h-4 w-4" />
                        <span>
                          {selectedSoldOut
                            ? 'نفدت الكمية من هذا الإصدار'
                            : myStarsBalance < selectedCatalogGift.starsCost
                              ? `تحتاج ${selectedCatalogGift.starsCost} نجمة`
                              : `إرسال ${selectedCatalogGift.title} (${selectedCatalogGift.starsCost} نجمة)`}
                        </span>
                      </button>
                    );
                  })()}
                </div>
              </>
            ) : (
              <div className="sg-scrollbar flex-1 space-y-3 overflow-y-auto p-4">
                <div className="flex items-center gap-1.5">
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
                      onClick={() => setMarketRarityFilter(f.id)}
                      className={`h-7.5 rounded-full px-3 text-[11px] font-bold transition ${
                        marketRarityFilter === f.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-white/8 text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                {(() => {
                  const filtered = marketListings.filter((l) =>
                    marketRarityFilter === 'all' ? true : l.gift.rarity === marketRarityFilter
                  );
                  if (filtered.length === 0) {
                    return (
                      <div className="rounded-2xl bg-white/5 px-4 py-10 text-center text-xs text-slate-400">
                        لا توجد هدايا معروضة للبيع في السوق حالياً. يمكنك عرض هداياك المقتناة للبيع من ملفك الشخصي.
                      </div>
                    );
                  }
                  return (
                    <div className="grid grid-cols-2 gap-2.5">
                      {filtered.map((listing) => {
                        const isMine = listing.sellerId === currentUserId;
                        return (
                          <div
                            key={listing.id}
                            className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-3 text-center"
                          >
                            <GiftArt
                              iconKey={listing.gift.iconKey}
                              rarity={listing.gift.rarity}
                              size="lg"
                              customImageUrl={listing.gift.customImageUrl}
                            />
                            <div className="w-full truncate text-xs font-bold">{listing.gift.title}</div>
                            {listing.gift.serialNumber && (
                              <span
                                dir="ltr"
                                className="sg-tabular rounded-full bg-amber-500/18 px-2 py-0.5 text-[9.5px] font-bold text-amber-300"
                              >
                                {listing.gift.serialNumber}
                              </span>
                            )}
                            <div className="w-full truncate text-[10px] text-slate-400">
                              البائع: {listing.sellerName}
                            </div>
                            <div className="sg-tabular inline-flex items-center gap-1 text-[11px] font-bold text-amber-400">
                              {listing.currency === 'stars' ? (
                                <>
                                  <Star className="h-3 w-3 fill-amber-400" />
                                  <span>{listing.priceStars} نجمة</span>
                                </>
                              ) : (
                                <span dir="ltr" className="text-sky-400">
                                  {listing.priceTon} TON
                                </span>
                              )}
                            </div>
                            {isMine && onCancelMarketListing ? (
                              <button
                                type="button"
                                onClick={() => void onCancelMarketListing(listing.id)}
                                className="mt-1 h-8 w-full rounded-xl bg-rose-500/20 text-[11px] font-bold text-rose-300"
                              >
                                إلغاء العرض
                              </button>
                            ) : onBuyMarketGift ? (
                              <button
                                type="button"
                                disabled={listing.currency === 'stars' && myStarsBalance < listing.priceStars}
                                onClick={async () => {
                                  await onBuyMarketGift(listing);
                                }}
                                className="mt-1 h-8 w-full rounded-xl bg-emerald-500 text-[11px] font-bold text-white disabled:opacity-40"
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
            )}
          </div>
        </div>
      )}

      {activeReceivedGift && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
          onClick={() => setActiveReceivedGift(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sg-glass-strong sg-pop w-full max-w-xs space-y-4 rounded-[30px] p-5 text-center shadow-2xl"
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveReceivedGift(null)}
                className="sg-glass-btn flex h-8 w-8 items-center justify-center rounded-full"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-col items-center gap-2">
              <GiftArt
                iconKey={activeReceivedGift.iconKey}
                rarity={activeReceivedGift.rarity}
                size="xl"
                pattern={activeReceivedGift.pattern}
                backdropGradient={activeReceivedGift.backdropGradient}
                customImageUrl={activeReceivedGift.customImageUrl}
                customEmoji={activeReceivedGift.customEmoji}
              />
              <h3 className="text-lg font-bold">{resolveGiftDisplayTitle(activeReceivedGift)}</h3>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-sky-300">
                  {getRarityLabel(activeReceivedGift.rarity)}
                </span>
                {activeReceivedGift.serialNumber && (
                  <span
                    dir="ltr"
                    className="sg-tabular rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-300"
                  >
                    {activeReceivedGift.serialNumber}
                  </span>
                )}
              </div>
            </div>

            <div className="sg-card-solid divide-y divide-white/8 overflow-hidden rounded-2xl text-xs">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-slate-400">من</span>
                <span className="font-bold">{activeReceivedGift.fromUserName}</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-slate-400">التاريخ</span>
                <span className="sg-tabular">{formatDateTime12h(activeReceivedGift.createdAt)}</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-slate-400">القيمة</span>
                <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                  <Star className="h-3.5 w-3.5 fill-amber-400" />
                  <span className="sg-tabular">{activeReceivedGift.starsCost} نجمة</span>
                </span>
              </div>
            </div>

            {activeReceivedGift.note && (
              <p className="rounded-xl bg-white/6 px-3 py-2 text-xs text-slate-300">
                <AppleEmojiText text={activeReceivedGift.note} />
              </p>
            )}

            {isSelf && (
              <div className="space-y-2">
                {false && onUpgradeGift && activeReceivedGift.rarity !== 'upgraded' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpgradeGift(activeReceivedGift.id);
                      setActiveReceivedGift((prev) =>
                        prev
                          ? {
                              ...prev,
                              rarity: 'upgraded',
                              serialNumber: prev.serialNumber || '#001',
                            }
                          : null
                      );
                    }}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-fuchsia-500 text-xs font-bold text-white shadow-lg shadow-amber-500/25 transition active:scale-[0.98]"
                  >
                    <Zap className="h-4 w-4 fill-white" />
                    <span>ترقية الهدية (Upgrade)</span>
                  </button>
                )}
                {onWearGift && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onWearGift(activeReceivedGift.id);
                      if (user?.isPremium) {
                        setActiveReceivedGift((prev) =>
                          prev ? { ...prev, isWorn: !prev.isWorn } : null
                        );
                      }
                    }}
                    className={`flex h-10 w-full items-center justify-center gap-2 rounded-2xl text-xs font-bold transition ${
                      activeReceivedGift.isWorn
                        ? 'bg-violet-500 text-white'
                        : 'bg-violet-500/20 text-violet-300 hover:bg-violet-500/30'
                    }`}
                  >
                    <Award className="h-4 w-4" />
                    <span>
                      {activeReceivedGift.isWorn
                        ? 'إزالة من الهدايا البارزة حول الصورة'
                        : 'إبراز كهدية عائمة حول الصورة'}
                    </span>
                  </button>
                )}
                {onToggleGiftDisplay && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onToggleGiftDisplay(activeReceivedGift.id);
                      setActiveReceivedGift((prev) =>
                        prev ? { ...prev, showOnProfile: prev.showOnProfile === false } : null
                      );
                    }}
                    className="sg-glass-btn flex h-10 w-full items-center justify-center gap-2 rounded-2xl text-xs font-bold text-sky-300"
                  >
                    <Eye className="h-4 w-4" />
                    <span>
                      {activeReceivedGift.showOnProfile === false
                        ? 'عرض في الملف الشخصي'
                        : 'إخفاء من الملف الشخصي'}
                    </span>
                  </button>
                )}
                {false && onListGiftOnMarket && (
                  <div className="space-y-2 rounded-2xl border border-amber-500/20 bg-amber-500/8 p-2.5">
                    {!listForSaleOpen ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSaleCurrency('stars');
                          setSalePrice(String(Math.max(25, activeReceivedGift.starsCost)));
                          setListForSaleOpen(true);
                        }}
                        className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 text-xs font-bold text-slate-950"
                      >
                        <Star className="h-3.5 w-3.5 fill-slate-950" />
                        <span>عرض للبيع في سوق الهدايا</span>
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-1 rounded-xl bg-black/25 p-1">
                          <button
                            type="button"
                            onClick={() => setSaleCurrency('stars')}
                            className={`h-7 rounded-lg text-[11px] font-bold ${
                              saleCurrency === 'stars' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                            }`}
                          >
                            بالنجوم
                          </button>
                          <button
                            type="button"
                            onClick={() => setSaleCurrency('ton')}
                            className={`h-7 rounded-lg text-[11px] font-bold ${
                              saleCurrency === 'ton' ? 'bg-[#0098EA] text-white' : 'text-slate-300'
                            }`}
                          >
                            بـ TON
                          </button>
                        </div>
                        <input
                          type="number"
                          min="0.1"
                          step={saleCurrency === 'stars' ? '1' : '0.1'}
                          value={salePrice}
                          onChange={(e) => setSalePrice(e.target.value)}
                          placeholder={saleCurrency === 'stars' ? 'السعر بالنجوم' : 'السعر بـ TON'}
                          className="h-9 w-full rounded-xl bg-black/30 px-3 text-xs outline-none"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={saleBusy || Number(salePrice) <= 0}
                            onClick={async () => {
                              setSaleBusy(true);
                              try {
                                await onListGiftOnMarket(
                                  activeReceivedGift,
                                  saleCurrency,
                                  Number(salePrice)
                                );
                                setListForSaleOpen(false);
                                setActiveReceivedGift(null);
                              } finally {
                                setSaleBusy(false);
                              }
                            }}
                            className="h-9 flex-1 rounded-xl bg-emerald-500 text-xs font-bold text-white disabled:opacity-45"
                          >
                            نشر في السوق
                          </button>
                          <button
                            type="button"
                            onClick={() => setListForSaleOpen(false)}
                            className="h-9 rounded-xl bg-white/10 px-3 text-xs font-semibold text-slate-200"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {onConvertGiftToStars && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onConvertGiftToStars(activeReceivedGift.id);
                      setActiveReceivedGift(null);
                    }}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-amber-500/20 text-xs font-bold text-amber-300"
                  >
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span>تحويل إلى {activeReceivedGift.starsCost} نجمة</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const DeterministicQrSvg: React.FC<{ value: string }> = ({ value }) => {
  const size = 21;
  const cells = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = border || center;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
        if (inFinder) continue;
        hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
        grid[r][c] = (Math.abs(hash) & 1) === 1;
      }
    }
    return grid;
  }, [value]);

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full" aria-label="QR">
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0F172A" rx="0.18" /> : null
        )
      )}
    </svg>
  );
};

const CircleAction: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}> = ({ icon, label, onClick }) => (
  <button type="button" onClick={onClick} className="flex flex-col items-center gap-1.5">
    <span className="sg-glass-btn flex h-12 w-12 items-center justify-center rounded-full text-[#2AABEE] shadow-md">
      {icon}
    </span>
    <span className="text-[11px] font-medium whitespace-nowrap text-slate-600 dark:text-slate-300">{label}</span>
  </button>
);

const EmptyState: React.FC<{ label: string }> = ({ label }) => (
  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">{label}</div>
);
