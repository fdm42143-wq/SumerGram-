import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_LOGO_SVG_DATA, OFFICIAL_CHANNEL_AVATAR_SVG } from './lib/brandAssets';
import { AuthScreen } from './components/AuthScreen';
import { BotSettingsModal } from './components/BotSettingsModal';
import { ChannelManageModal, type ChannelInfoPatch } from './components/ChannelManageModal';
import { ChatListSidebar } from './components/ChatListSidebar';
import { ChatWindow } from './components/ChatWindow';
import { ContactsView } from './components/ContactsView';
import { DeveloperPanel } from './components/DeveloperPanel';
import { FloatingTabBar } from './components/FloatingTabBar';
import { FoldersManagerModal } from './components/FoldersManagerModal';
import { MiniAudioPlayer } from './components/MiniAudioPlayer';
import { ForwardModal, ImageLightbox, NewChatModal } from './components/Modals';
import { PasscodeLock } from './components/PasscodeLock';
import { ProfileView } from './components/ProfileView';
import { SettingsModal } from './components/SettingsModal';
import { SettingsView } from './components/SettingsView';
import { AddStoryModal, StoryViewerModal } from './components/StoryViewer';
import { generateGiftSerial, type GiftCatalogItem } from './data/gifts';
import { DEFAULT_STICKERS } from './data/stickers';
import {
  appendSupportInbox,
  getSupportAutoReply,
  loadSupportInbox,
  SUPPORT_BOT_ID,
  SUPPORT_BOT_USER,
  type SupportInboxItem,
} from './lib/supportBot';
import {
  deleteCustomGift,
  incrementCustomGiftStockSold,
  loadCustomGifts,
  loadLocalCustomGifts,
  mergeCatalogWithCustomGifts,
  saveCustomGift,
  type CustomGiftRecord,
} from './lib/customGifts';
import {
  getGiftsBotReply,
  GIFTS_BOT_ID,
  GIFTS_BOT_USER,
} from './lib/giftsBot';
import {
  createMarketListing,
  loadLocalMarketListings,
  loadMarketListings,
  removeMarketListing,
  type GiftMarketListing,
  type MarketCurrency,
} from './lib/giftMarket';
import {
  appendTonOrder,
  getTonOwnerWallet,
  loadTonOrders,
  saveTonOwnerWallet,
  updateTonOrderStatus,
  type TonOrderType,
  type TonPaymentOrder,
} from './lib/tonPayments';
import {
  appendChannelLog,
  BOTMAKER_MAIN_BUTTONS,
  BOTMAKER_USER,
  loadBotSession,
  loadChannelLogs,
  loadChannelMeta,
  loadUserBots,
  processBotMakerInput,
  saveBotSession,
  saveChannelMeta,
  saveUserBots,
} from './lib/botEngine';
import {
  getSavedSupabaseConfig,
  getSupabaseClient,
  mapSupabaseMessage,
  sbFetchAllData,
  sbLogin,
  sbRegister,
} from './lib/supabaseClient';
import {
  APP_THEMES,
  type AppLanguage,
  type AppThemeId,
  type AudioTrack,
  type BootstrapPayload,
  type BubbleStyle,
  type ChannelAdminPermissions,
  type ConnectionMode,
  type CustomFolder,
  type CustomWallpaperConfig,
  type InlineBotButton,
  type MainTab,
  type NotificationSettings,
  type PollData,
  type PrivacySettings,
  type SGAppSettings,
  type SGChat,
  type SGMessage,
  type SGReport,
  type SGSticker,
  type SGStory,
  type SGUser,
  type ThemeMode,
  type UserGift,
  type UserRole,
  type VerificationBadge,
  type WallpaperStyle,
} from './types/sumergram';

const PREFS_KEY = 'sumergram_ui_prefs';
const CHAT_FLAGS_KEY = 'sumergram_chat_flags';
const PRIVACY_KEY = 'sumergram_privacy_prefs';
const FOLDERS_KEY = 'sumergram_custom_folders';
const NOTIF_KEY = 'sumergram_notif_prefs';
const PROFILE_OVERRIDES_KEY = 'sumergram_profile_overrides';
const USER_STICKERS_KEY = 'sumergram_user_stickers_v2';
const RECENT_STICKERS_KEY = 'sumergram_recent_stickers_v1';
const CONTACT_ALIASES_KEY = 'sumergram_contact_aliases_v1';
const LANG_KEY = 'sumergram_lang_v1';
const CUSTOM_WALLPAPER_KEY = 'sumergram_custom_wallpaper_v1';
const ACCOUNTS_KEY = 'sumergram_accounts_v1';
const CHANNEL_GIFTS_KEY = 'sumergram_channel_gifts_v1';

interface SavedAccountEntry {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  avatarGradient: string;
  userSnapshot: SGUser;
  token?: string | null;
}

interface ChannelGiftMeta {
  gifts?: SGChat['gifts'];
  boostCount?: number;
  boostLevel?: number;
}

function scopedKey(baseKey: string, userId?: string | null): string {
  return userId ? `${baseKey}:${userId}` : `${baseKey}:guest`;
}

function loadSavedAccounts(): SavedAccountEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]');
    return Array.isArray(raw) ? (raw as SavedAccountEntry[]) : [];
  } catch {
    return [];
  }
}

function loadChannelGiftMeta(): Record<string, ChannelGiftMeta> {
  try {
    const raw = JSON.parse(localStorage.getItem(CHANNEL_GIFTS_KEY) || '{}');
    return raw && typeof raw === 'object' ? (raw as Record<string, ChannelGiftMeta>) : {};
  } catch {
    return {};
  }
}

function saveChannelGiftMeta(chatId: string, patch: ChannelGiftMeta) {
  try {
    const all = loadChannelGiftMeta();
    all[chatId] = { ...(all[chatId] || {}), ...patch };
    localStorage.setItem(CHANNEL_GIFTS_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota
  }
}

function loadRecentStickerIds(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_STICKERS_KEY) || '[]');
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function loadContactAliasesForUser(userId?: string | null): Record<string, string> {
  try {
    const key = scopedKey(CONTACT_ALIASES_KEY, userId);
    const parsed = JSON.parse(localStorage.getItem(key) || '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

const STORY_META_KEY = 'sumergram_story_meta_v1';
const OFFLINE_CACHE_KEY = 'sumergram_offline_cache_v1';
const CHATS_CACHE_KEY = 'sumergram_chats_cache';
const MESSAGES_CACHE_KEY = 'sumergram_messages_cache';
const PROFILES_CACHE_KEY = 'sumergram_profiles_cache';
const OUTBOX_QUEUE_KEY = 'sumergram_offline_outbox_v1';

interface QueuedOutboxItem {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderBadge?: VerificationBadge;
  dbKind: string;
  dbText: string;
  mediaUrl?: string;
  stickerId?: string;
  stickerEmoji?: string;
  stickerLabel?: string;
  voiceDuration?: number;
  replyToId?: string | null;
  replyToSender?: string;
  replyToText?: string;
  forwardedFrom?: string;
  preview: string;
  createdAt: string;
}

function readJsonCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function loadOutboxQueue(): QueuedOutboxItem[] {
  const data = readJsonCache<QueuedOutboxItem[]>(OUTBOX_QUEUE_KEY);
  return Array.isArray(data) ? data : [];
}

function saveOutboxQueue(items: QueuedOutboxItem[]): void {
  try {
    localStorage.setItem(OUTBOX_QUEUE_KEY, JSON.stringify(items.slice(-100)));
  } catch {
    // ignore storage quota errors
  }
}

interface StoryMetaEntry {
  isPinned?: boolean;
  isArchived?: boolean;
  reactions?: SGStory['reactions'];
  viewerMeta?: Record<string, { viewedAt: string; reaction?: string }>;
}

function loadStoryMeta(): Record<string, StoryMetaEntry> {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORY_META_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StoryMetaEntry>) : {};
  } catch {
    return {};
  }
}

function saveStoryMeta(storyId: string, patch: StoryMetaEntry) {
  try {
    const all = loadStoryMeta();
    all[storyId] = { ...(all[storyId] || {}), ...patch };
    localStorage.setItem(STORY_META_KEY, JSON.stringify(all));
  } catch {
    // ignore quota
  }
}

type ProfileOverride = Partial<
  Pick<
    SGUser,
    | 'name'
    | 'username'
    | 'bio'
    | 'birthday'
    | 'avatarUrl'
    | 'avatarGradient'
    | 'profileMusic'
    | 'starsBalance'
    | 'gifts'
    | 'isPremium'
    | 'wearableGiftIconKey'
    | 'wearableGiftTitle'
    | 'profileHeaderAccent'
    | 'customBadgeStyle'
  >
>;

function loadProfileOverrides(): Record<string, ProfileOverride> {
  try {
    return JSON.parse(localStorage.getItem(PROFILE_OVERRIDES_KEY) || '{}') as Record<string, ProfileOverride>;
  } catch {
    return {};
  }
}

function saveProfileOverride(userId: string, patch: ProfileOverride) {
  try {
    const all = loadProfileOverrides();
    all[userId] = { ...(all[userId] || {}), ...patch };
    localStorage.setItem(PROFILE_OVERRIDES_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }
}

function loadUserStickers(): SGSticker[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(USER_STICKERS_KEY) || '[]');
    return Array.isArray(parsed) ? (parsed as SGSticker[]) : [];
  } catch {
    return [];
  }
}

type ChatFlagsMap = Record<
  string,
  Partial<Pick<SGChat, 'isPinned' | 'isMuted' | 'isFavorite' | 'isArchived'>>
>;

function loadChatFlagsForUser(userId?: string | null): ChatFlagsMap {
  try {
    const key = scopedKey(CHAT_FLAGS_KEY, userId);
    return JSON.parse(localStorage.getItem(key) || '{}') as ChatFlagsMap;
  } catch {
    return {};
  }
}

function loadPrivacy(): PrivacySettings {
  try {
    const p = JSON.parse(localStorage.getItem(PRIVACY_KEY) || '{}');
    return {
      hideLastSeen: Boolean(p.hideLastSeen),
      hideReadReceipts: Boolean(p.hideReadReceipts),
      passcodeHash: typeof p.passcodeHash === 'string' ? p.passcodeHash : null,
      blockedUserIds: Array.isArray(p.blockedUserIds) ? (p.blockedUserIds as string[]) : [],
      lastSeenAudience: p.lastSeenAudience || (p.hideLastSeen ? 'nobody' : 'everyone'),
      photoAudience: p.photoAudience || 'everyone',
      forwardsAudience: p.forwardsAudience || 'everyone',
      callsAudience: p.callsAudience || 'contacts',
      groupInvitesAudience: p.groupInvitesAudience || 'contacts',
      messagesAudience: p.messagesAudience || 'everyone',
      selectedMessageUserIds: Array.isArray(p.selectedMessageUserIds) ? (p.selectedMessageUserIds as string[]) : [],
    };
  } catch {
    return {
      hideLastSeen: false,
      hideReadReceipts: false,
      passcodeHash: null,
      blockedUserIds: [],
      lastSeenAudience: 'everyone',
      photoAudience: 'everyone',
      forwardsAudience: 'everyone',
      callsAudience: 'contacts',
      groupInvitesAudience: 'contacts',
      messagesAudience: 'everyone',
      selectedMessageUserIds: [],
    };
  }
}

function loadNotifications(): NotificationSettings {
  try {
    const n = JSON.parse(localStorage.getItem(NOTIF_KEY) || '{}');
    return {
      soundEnabled: n.soundEnabled !== false,
      previewEnabled: n.previewEnabled !== false,
      vibrateEnabled: n.vibrateEnabled !== false,
    };
  } catch {
    return { soundEnabled: true, previewEnabled: true, vibrateEnabled: true };
  }
}

function loadFolders(): CustomFolder[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(FOLDERS_KEY) || '[]');
    if (Array.isArray(parsed)) {
      return (parsed as CustomFolder[]).filter((f) => !f.isDefault);
    }
    return [];
  } catch {
    return [];
  }
}

function decorateChat(c: SGChat, flags: ChatFlagsMap): SGChat {
  const f = flags[c.id] || {};
  const meta = loadChannelMeta()[c.id];
  const giftMeta = loadChannelGiftMeta()[c.id];
  const base =
    c.id === 'channel-sumergram' && !c.avatarUrl
      ? { ...c, avatarUrl: OFFICIAL_CHANNEL_AVATAR_SVG }
      : c;
  return {
    ...base,
    ...(meta
      ? {
          title: meta.title ?? base.title,
          description: meta.description ?? base.description,
          username: meta.username ?? base.username,
          avatarUrl: meta.avatarUrl ?? base.avatarUrl,
          adminIds: meta.adminIds ?? base.adminIds,
          adminPermissions: meta.adminPermissions ?? base.adminPermissions,
        }
      : {}),
    ...(giftMeta
      ? {
          gifts: giftMeta.gifts ?? base.gifts,
          boostCount: giftMeta.boostCount ?? base.boostCount,
          boostLevel: giftMeta.boostLevel ?? base.boostLevel,
        }
      : {}),
    isPinned: f.isPinned ?? base.isPinned ?? false,
    isMuted: f.isMuted ?? base.isMuted ?? false,
    isFavorite: f.isFavorite ?? base.isFavorite ?? false,
    isArchived: f.isArchived ?? base.isArchived ?? false,
  };
}

function encodeOutgoingForDb(payload: {
  kind: SGMessage['kind'];
  text: string;
  fileName?: string;
  audioTitle?: string;
  audioArtist?: string;
  latitude?: number;
  longitude?: number;
}): { dbKind: 'text' | 'sticker' | 'image' | 'voice' | 'system'; dbText: string } {
  if (payload.kind === 'audio') {
    const meta = JSON.stringify({
      title: payload.audioTitle || payload.fileName || 'مقطع صوتي',
      artist: payload.audioArtist || '',
    });
    return { dbKind: 'voice', dbText: `[SG_AUD:${meta}] ${payload.text || ''}`.trim() };
  }
  if (payload.kind === 'file') {
    return { dbKind: 'text', dbText: `📎 ${payload.fileName || payload.text}` };
  }
  if (payload.kind === 'video') {
    return { dbKind: 'text', dbText: `[SG_VID] ${payload.text || ''}`.trim() };
  }
  if (payload.kind === 'location') {
    const lat = payload.latitude ?? 0;
    const lng = payload.longitude ?? 0;
    return { dbKind: 'text', dbText: `[SG_LOC:${lat},${lng}] ${payload.text || 'موقع مشترك'}` };
  }
  return { dbKind: payload.kind, dbText: payload.text };
}

export default function App() {
  const [themeId, setThemeId] = useState<AppThemeId>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      if (p.themeId && APP_THEMES.some((t) => t.id === p.themeId)) return p.themeId as AppThemeId;
      return p.theme === 'light' ? 'telegram-light' : 'telegram-dark';
    } catch {
      return 'telegram-dark';
    }
  });
  const activeThemeMeta = useMemo(
    () => APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[0],
    [themeId]
  );
  const theme: ThemeMode = activeThemeMeta.mode;
  const setTheme = useCallback((next: ThemeMode | ((prev: ThemeMode) => ThemeMode)) => {
    setThemeId((cur) => {
      const curMode = (APP_THEMES.find((t) => t.id === cur) || APP_THEMES[0]).mode;
      const target = typeof next === 'function' ? next(curMode) : next;
      return target === 'light' ? 'telegram-light' : 'telegram-dark';
    });
  }, []);
  const [wallpaper, setWallpaper] = useState<WallpaperStyle>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return p.wallpaper || 'sumer';
    } catch {
      return 'sumer';
    }
  });
  const [fontSize, setFontSize] = useState<number>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return typeof p.fontSize === 'number' ? p.fontSize : 15;
    } catch {
      return 15;
    }
  });
  const [bubbleStyle, setBubbleStyle] = useState<BubbleStyle>(() => {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return p.bubbleStyle === 'rounded' || p.bubbleStyle === 'classic' ? p.bubbleStyle : 'ios';
    } catch {
      return 'ios';
    }
  });
  const [language, setLanguage] = useState<AppLanguage>(() => {
    try {
      const l = localStorage.getItem(LANG_KEY);
      return l === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });
  const [customWallpaper, setCustomWallpaper] = useState<CustomWallpaperConfig | null>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(CUSTOM_WALLPAPER_KEY) || 'null');
      return raw && typeof raw.dataUrl === 'string' ? (raw as CustomWallpaperConfig) : null;
    } catch {
      return null;
    }
  });
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountEntry[]>(loadSavedAccounts);
  const [supportInbox, setSupportInbox] = useState<SupportInboxItem[]>(loadSupportInbox);
  const [customGifts, setCustomGifts] = useState<CustomGiftRecord[]>(loadLocalCustomGifts);
  const [marketListings, setMarketListings] = useState<GiftMarketListing[]>(loadLocalMarketListings);
  const lastPresencePingRef = useRef<number>(0);
  const markedReadIdsRef = useRef<Set<string>>(new Set());
  const markedStoryViewsRef = useRef<Set<string>>(new Set());
  const [tonWalletAddress, setTonWalletAddress] = useState<string>(getTonOwnerWallet);
  const [tonOrders, setTonOrders] = useState<TonPaymentOrder[]>(loadTonOrders);
  const [devInitialTab, setDevInitialTab] = useState<
    'users' | 'gifts' | 'ton' | 'support' | 'chats' | 'stickers' | 'broadcast' | 'sql'
  >('users');

  const fullGiftCatalog = useMemo(
    () => mergeCatalogWithCustomGifts(customGifts),
    [customGifts]
  );

  useEffect(() => {
    void loadCustomGifts().then((loaded) => {
      if (Array.isArray(loaded)) setCustomGifts(loaded);
    });
    void loadMarketListings().then((loaded) => {
      if (Array.isArray(loaded)) setMarketListings(loaded);
    });
  }, []);

  const [activeTab, setActiveTab] = useState<MainTab>('chats');
  const [folders, setFolders] = useState<CustomFolder[]>(loadFolders);
  const [privacy, setPrivacy] = useState<PrivacySettings>(loadPrivacy);
  const [notifications, setNotifications] = useState<NotificationSettings>(loadNotifications);
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(loadPrivacy().passcodeHash));

  const [mode, setMode] = useState<ConnectionMode>(() =>
    getSavedSupabaseConfig() ? 'supabase' : 'server'
  );
  const [token, setToken] = useState<string | null>(() => loadSavedAccounts()[0]?.token || null);
  const [currentUser, setCurrentUser] = useState<SGUser | null>(
    () => loadSavedAccounts()[0]?.userSnapshot || null
  );
  const [hasDeveloper, setHasDeveloper] = useState(false);
  const [hasAdminEnvPasscode, setHasAdminEnvPasscode] = useState(false);

  const [chatFlags, setChatFlags] = useState<ChatFlagsMap>(() =>
    loadChatFlagsForUser(loadSavedAccounts()[0]?.id)
  );
  const chatFlagsRef = useRef(chatFlags);
  chatFlagsRef.current = chatFlags;

  const [contactAliases, setContactAliases] = useState<Record<string, string>>(() =>
    loadContactAliasesForUser(loadSavedAccounts()[0]?.id)
  );

  useEffect(() => {
    const uid = currentUser?.id || null;
    const nextFlags = loadChatFlagsForUser(uid);
    const nextAliases = loadContactAliasesForUser(uid);
    setChatFlags(nextFlags);
    chatFlagsRef.current = nextFlags;
    setContactAliases(nextAliases);
    markedReadIdsRef.current.clear();
  }, [currentUser?.id]);

  const [users, setUsers] = useState<SGUser[]>(() => {
    const direct = readJsonCache<SGUser[]>(PROFILES_CACHE_KEY);
    if (Array.isArray(direct) && direct.length > 0) return direct;
    const legacy = readJsonCache<{ users?: SGUser[] }>(OFFLINE_CACHE_KEY);
    return Array.isArray(legacy?.users) ? legacy.users : [];
  });
  const [chats, setChats] = useState<SGChat[]>(() => {
    const direct = readJsonCache<SGChat[]>(CHATS_CACHE_KEY);
    if (Array.isArray(direct) && direct.length > 0) return direct;
    const legacy = readJsonCache<{ chats?: SGChat[] }>(OFFLINE_CACHE_KEY);
    return Array.isArray(legacy?.chats) ? legacy.chats : [];
  });
  const [messages, setMessages] = useState<Record<string, SGMessage[]>>(() => {
    const direct = readJsonCache<Record<string, SGMessage[]>>(MESSAGES_CACHE_KEY);
    if (direct && typeof direct === 'object' && Object.keys(direct).length > 0) return direct;
    const legacy = readJsonCache<{ messages?: Record<string, SGMessage[]> }>(OFFLINE_CACHE_KEY);
    return legacy?.messages && typeof legacy.messages === 'object' ? legacy.messages : {};
  });
  const [customStickers, setCustomStickers] = useState<SGSticker[]>(loadUserStickers);
  const [recentStickerIds, setRecentStickerIds] = useState<string[]>(loadRecentStickerIds);
  const [stories, setStories] = useState<SGStory[]>(() => {
    const legacy = readJsonCache<{ stories?: SGStory[] }>(OFFLINE_CACHE_KEY);
    return Array.isArray(legacy?.stories) ? legacy.stories : [];
  });
  const [isOnlineNetwork, setIsOnlineNetwork] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const flushOutboxRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    const handleOnline = () => {
      setIsOnlineNetwork(true);
      setIsSyncing(true);
      void flushOutboxRef.current().finally(() => {
        setTimeout(() => setIsSyncing(false), 1200);
      });
    };
    const handleOffline = () => {
      setIsOnlineNetwork(false);
      setIsSyncing(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (typeof navigator !== 'undefined' && navigator.onLine && loadOutboxQueue().length > 0) {
      void flushOutboxRef.current();
    }
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (users.length === 0 && chats.length === 0) return;
    const timer = setTimeout(() => {
      try {
        const trimmedMessages: Record<string, SGMessage[]> = {};
        for (const [cid, list] of Object.entries(messages)) {
          trimmedMessages[cid] = list.slice(-60);
        }
        const safeUsers = users.slice(0, 200);
        const safeChats = chats.slice(0, 100);
        localStorage.setItem(PROFILES_CACHE_KEY, JSON.stringify(safeUsers));
        localStorage.setItem(CHATS_CACHE_KEY, JSON.stringify(safeChats));
        localStorage.setItem(MESSAGES_CACHE_KEY, JSON.stringify(trimmedMessages));
        localStorage.setItem(
          OFFLINE_CACHE_KEY,
          JSON.stringify({
            users: safeUsers,
            chats: safeChats,
            messages: trimmedMessages,
            stories: stories.slice(0, 40),
          })
        );
      } catch {
        // ignore storage quota overflow cleanly
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [users, chats, messages, stories]);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const [audioTrack, setAudioTrack] = useState<AudioTrack | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioSpeed, setAudioSpeed] = useState<1 | 1.5 | 2>(1);
  const [reports, setReports] = useState<SGReport[]>([]);
  const [settings, setSettings] = useState<SGAppSettings>({
    allowRegistration: true,
    welcomeNotice: 'أهلاً بكم في سومرگرام',
    appName: 'سومرگرام',
    maintenanceMode: false,
  });

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [typingMap, setTypingMap] = useState<Record<string, string>>({});

  const [newChatMode, setNewChatMode] = useState<'private' | 'group' | 'channel' | null>(null);
  const [foldersModalOpen, setFoldersModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState<{
    open: boolean;
    tab: 'profile' | 'appearance' | 'privacy' | 'supabase' | 'apk';
  }>({ open: false, tab: 'supabase' });
  const [devOpen, setDevOpen] = useState(false);
  const [inspectProfileOpen, setInspectProfileOpen] = useState(false);
  const [channelManageOpen, setChannelManageOpen] = useState(false);
  const [channelLogsTick, setChannelLogsTick] = useState(0);
  const [userBots, setUserBots] = useState<SGUser[]>(loadUserBots);
  const [settingsBotId, setSettingsBotId] = useState<string | null>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [addStoryOpen, setAddStoryOpen] = useState(false);
  const [forwardBatch, setForwardBatch] = useState<SGMessage[] | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string>('');

  const wsRef = useRef<WebSocket | null>(null);
  const sbChannelRef = useRef<
    ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>['channel']> | null
  >(null);
  const activeChatIdRef = useRef<string | null>(null);
  activeChatIdRef.current = activeChatId;

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2500);
  }, []);

  const syncUserGiftsToSupabase = useCallback(
    async (
      userId: string,
      patch: {
        gifts?: UserGift[];
        starsBalance?: number;
        isPremium?: boolean;
        wearableGiftIconKey?: string | null;
        wearableGiftTitle?: string | null;
      }
    ) => {
      if (mode !== 'supabase') return;
      const sb = getSupabaseClient();
      if (!sb) return;

      const dbPayload: Record<string, unknown> = {};
      if (typeof patch.starsBalance === 'number') dbPayload.stars_balance = patch.starsBalance;
      if (typeof patch.isPremium === 'boolean') dbPayload.is_premium = patch.isPremium;
      if (patch.gifts !== undefined) dbPayload.gifts = patch.gifts;
      if (patch.wearableGiftIconKey !== undefined) {
        dbPayload.wearable_gift_icon_key = patch.wearableGiftIconKey;
      }
      if (patch.wearableGiftTitle !== undefined) {
        dbPayload.wearable_gift_title = patch.wearableGiftTitle;
      }

      if (Object.keys(dbPayload).length > 0) {
        const { error } = await sb.from('sg_users').update(dbPayload).eq('id', userId);
        if (error && dbPayload.gifts !== undefined) {
          const fallback: Record<string, unknown> = {};
          if (typeof patch.starsBalance === 'number') fallback.stars_balance = patch.starsBalance;
          if (typeof patch.isPremium === 'boolean') fallback.is_premium = patch.isPremium;
          if (Object.keys(fallback).length > 0) {
            await sb.from('sg_users').update(fallback).eq('id', userId).then(() => {}, () => {});
          }
        }
      }

      sbChannelRef.current?.send({
        type: 'broadcast',
        event: 'gift_sync',
        payload: { userId, ...patch },
      });
    },
    [mode]
  );

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', themeId);
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', activeThemeMeta.headerHex);
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ theme, themeId, wallpaper, fontSize, bubbleStyle })
      );
    } catch {
      // ignore
    }
  }, [theme, themeId, activeThemeMeta.headerHex, wallpaper, fontSize, bubbleStyle]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = language === 'en' ? 'ltr' : 'rtl';
    try {
      localStorage.setItem(LANG_KEY, language);
    } catch {
      // ignore
    }
  }, [language]);

  useEffect(() => {
    try {
      if (customWallpaper) {
        localStorage.setItem(CUSTOM_WALLPAPER_KEY, JSON.stringify(customWallpaper));
      } else {
        localStorage.removeItem(CUSTOM_WALLPAPER_KEY);
      }
    } catch {
      // ignore quota overflow
    }
  }, [customWallpaper]);

  useEffect(() => {
    try {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(savedAccounts));
    } catch {
      // ignore quota overflow
    }
  }, [savedAccounts]);

  useEffect(() => {
    try {
      localStorage.setItem(PRIVACY_KEY, JSON.stringify(privacy));
    } catch {
      // ignore
    }
  }, [privacy]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTIF_KEY, JSON.stringify(notifications));
    } catch {
      // ignore
    }
  }, [notifications]);

  useEffect(() => {
    try {
      localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
    } catch {
      // ignore
    }
  }, [folders]);

  useEffect(() => {
    try {
      localStorage.setItem(USER_STICKERS_KEY, JSON.stringify(customStickers));
    } catch {
      // ignore
    }
  }, [customStickers]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_STICKERS_KEY, JSON.stringify(recentStickerIds));
    } catch {
      // ignore
    }
  }, [recentStickerIds]);

  useEffect(() => {
    try {
      localStorage.setItem(scopedKey(CONTACT_ALIASES_KEY, currentUser?.id), JSON.stringify(contactAliases));
    } catch {
      // ignore
    }
  }, [contactAliases, currentUser?.id]);

  useEffect(() => {
    try {
      localStorage.setItem(scopedKey(CHAT_FLAGS_KEY, currentUser?.id), JSON.stringify(chatFlags));
    } catch {
      // ignore
    }
  }, [chatFlags, currentUser?.id]);

  useEffect(() => {
    const el = audioElRef.current;
    if (!el || !audioTrack) return;
    if (el.getAttribute('data-track-id') !== audioTrack.id) {
      el.setAttribute('data-track-id', audioTrack.id);
      el.src = audioTrack.url;
      el.load();
    }
    el.playbackRate = audioSpeed;
    if (isAudioPlaying) {
      el.play().catch(() => setIsAudioPlaying(false));
    } else {
      el.pause();
    }
  }, [audioTrack, isAudioPlaying, audioSpeed]);

  const handlePlayAudio = useCallback(
    (track: AudioTrack) => {
      if (audioTrack?.id === track.id) {
        setIsAudioPlaying((p) => !p);
        return;
      }
      setAudioTrack(track);
      setAudioCurrentTime(0);
      setAudioDuration(track.duration || 0);
      setIsAudioPlaying(true);
    },
    [audioTrack?.id]
  );

  const handleToggleAudioPlay = useCallback(() => {
    if (!audioTrack) return;
    setIsAudioPlaying((p) => !p);
  }, [audioTrack]);

  const handleSeekAudio = useCallback((pct: number) => {
    const el = audioElRef.current;
    if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
    const nextTime = Math.max(0, Math.min(el.duration, (pct / 100) * el.duration));
    el.currentTime = nextTime;
    setAudioCurrentTime(nextTime);
  }, []);

  const handleCycleAudioSpeed = useCallback(() => {
    setAudioSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1));
  }, []);

  const handleCloseAudio = useCallback(() => {
    const el = audioElRef.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.removeAttribute('data-track-id');
      el.load();
    }
    setAudioTrack(null);
    setIsAudioPlaying(false);
    setAudioCurrentTime(0);
    setAudioDuration(0);
  }, []);

  const handleSaveContactAlias = useCallback(
    (userId: string, alias: string) => {
      const clean = alias.trim();
      setContactAliases((prev) => {
        const next = { ...prev };
        if (clean) next[userId] = clean;
        else delete next[userId];
        return next;
      });
      notify(clean ? 'تم حفظ الاسم في جهات اتصالك' : 'تمت استعادة الاسم الأصلي');
    },
    [notify]
  );

  const handleToggleBlockUser = useCallback(
    (userId: string) => {
      setPrivacy((prev) => {
        const already = prev.blockedUserIds.includes(userId);
        const nextBlocked = already
          ? prev.blockedUserIds.filter((id) => id !== userId)
          : [...prev.blockedUserIds, userId];
        notify(already ? 'تم إلغاء حظر المستخدم' : 'تم حظر المستخدم');
        return { ...prev, blockedUserIds: nextBlocked };
      });
    },
    [notify]
  );

  const refreshMeta = useCallback(async () => {
    const sb = getSupabaseClient();
    if (sb) {
      setMode('supabase');
      try {
        const { data } = await sb.from('sg_users_public').select('id').eq('role', 'developer').limit(1);
        setHasDeveloper(Boolean(data && data.length > 0));
      } catch {
        setHasDeveloper(false);
      }
      return;
    }
    try {
      const res = await fetch('./api/meta');
      if (res.ok) {
        const m = await res.json();
        setMode('server');
        setHasDeveloper(Boolean(m.hasDeveloper));
        setHasAdminEnvPasscode(Boolean(m.hasAdminEnvPasscode));
      }
    } catch {
      setMode('local');
    }
  }, []);

  useEffect(() => {
    refreshMeta();
  }, [refreshMeta]);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...((init.headers as Record<string, string>) || {}),
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(url, { ...init, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || 'حدث خطأ في الاتصال');
      }
      return data;
    },
    [token]
  );

  const upsertMessage = useCallback((msg: SGMessage) => {
    setMessages((prev) => {
      const list = prev[msg.chatId] || [];
      const idx = list.findIndex((x) => x.id === msg.id);
      if (idx !== -1) {
        const copy = [...list];
        copy[idx] = { ...copy[idx], ...msg, deliveryStatus: msg.deliveryStatus || 'sent' };
        return { ...prev, [msg.chatId]: copy };
      }
      return { ...prev, [msg.chatId]: [...list, msg] };
    });
  }, []);

  const upsertChat = useCallback((incoming: SGChat) => {
    const decorated = decorateChat(incoming, chatFlagsRef.current);
    setChats((prev) => {
      const idx = prev.findIndex((c) => {
        if (c.id === decorated.id) return true;
        if (c.type === 'channel' && decorated.type === 'channel') {
          const u1 = (c.username || '').trim().toLowerCase();
          const u2 = (decorated.username || '').trim().toLowerCase();
          if (u1 && u2 && u1 === u2) return true;
          const t1 = (c.title || '').trim().toLowerCase();
          const t2 = (decorated.title || '').trim().toLowerCase();
          if (t1 && t2 && t1 === t2) return true;
        }
        return false;
      });
      if (idx !== -1) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          ...decorated,
          id: copy[idx].id === decorated.id ? decorated.id : copy[idx].id,
          unreadCount: copy[idx].unreadCount ?? decorated.unreadCount ?? 0,
        };
        return copy;
      }
      return [decorated, ...prev];
    });
  }, []);

  const upsertUser = useCallback((u: SGUser) => {
    setUsers((prev) => {
      const idx = prev.findIndex((x) => x.id === u.id);
      if (idx !== -1) {
        const copy = [...prev];
        copy[idx] = u;
        return copy;
      }
      return [...prev, u];
    });
    setCurrentUser((cur) => (cur && cur.id === u.id ? u : cur));
  }, []);

  useEffect(() => {
    if (mode !== 'server' || !token || !currentUser) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ event: 'auth', payload: { token } }));
    };

    ws.onmessage = (ev) => {
      try {
        const { event, payload } = JSON.parse(ev.data) as { event: string; payload: unknown };
        if (event === 'message:new') {
          const msg = { ...(payload as SGMessage), deliveryStatus: 'sent' as const };
          upsertMessage(msg);
          if (msg.chatId !== activeChatIdRef.current && msg.senderId !== currentUser.id) {
            setChats((prev) =>
              prev.map((c) =>
                c.id === msg.chatId ? { ...c, unreadCount: (c.unreadCount || 0) + 1 } : c
              )
            );
          }
        } else if (event === 'message:update') {
          upsertMessage(payload as SGMessage);
        } else if (event === 'message:delete') {
          const d = payload as { chatId: string; id: string };
          setMessages((prev) => ({
            ...prev,
            [d.chatId]: (prev[d.chatId] || []).filter((x) => x.id !== d.id),
          }));
        } else if (event === 'chat:upsert') {
          upsertChat(payload as SGChat);
        } else if (event === 'chat:delete') {
          const d = payload as { id: string };
          setChats((prev) => prev.filter((c) => c.id !== d.id));
        } else if (event === 'user:upsert') {
          upsertUser(payload as SGUser);
        } else if (event === 'story:new') {
          const st = payload as SGStory;
          setStories((prev) => (prev.some((x) => x.id === st.id) ? prev : [st, ...prev]));
        } else if (event === 'sticker:new') {
          const s = payload as SGSticker;
          setCustomStickers((prev) => (prev.some((x) => x.id === s.id) ? prev : [...prev, s]));
        } else if (event === 'sticker:delete') {
          const d = payload as { id: string };
          setCustomStickers((prev) => prev.filter((x) => x.id !== d.id));
        } else if (event === 'settings:update') {
          setSettings(payload as SGAppSettings);
        } else if (event === 'typing') {
          const t = payload as {
            chatId: string;
            userName: string;
            isTyping: boolean;
            activity?: 'typing' | 'recording';
          };
          setTypingMap((prev) => {
            if (!t.isTyping) {
              const copy = { ...prev };
              delete copy[t.chatId];
              return copy;
            }
            const label =
              t.activity === 'recording'
                ? `${t.userName} يسجل رسالة صوتية`
                : `${t.userName} يكتب الآن`;
            return { ...prev, [t.chatId]: label };
          });
        }
      } catch {
        // ignore invalid frames
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [mode, token, currentUser?.id, upsertMessage, upsertChat, upsertUser]);

  useEffect(() => {
    if (mode !== 'supabase' || !currentUser) return;
    const sb = getSupabaseClient();
    if (!sb) return;

    const channel = sb.channel('sumergram-live', {
      config: { presence: { key: currentUser.id } },
    });
    sbChannelRef.current = channel;

    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const onlineIds = new Set(Object.keys(state));
        setUsers((prev) =>
          prev.map((u) => ({
            ...u,
            isOnline: onlineIds.has(u.id),
            lastSeen: onlineIds.has(u.id) ? new Date().toISOString() : u.lastSeen,
          }))
        );
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sg_messages' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id?: string; chat_id?: string };
            if (oldRow.id && oldRow.chat_id) {
              setMessages((prev) => ({
                ...prev,
                [oldRow.chat_id!]: (prev[oldRow.chat_id!] || []).filter((x) => x.id !== oldRow.id),
              }));
            }
            return;
          }
          const mapped = mapSupabaseMessage(payload.new as Record<string, unknown>);
          const hasOtherReader = mapped.readBy.some((id) => id !== mapped.senderId);
          const msg = {
            ...mapped,
            deliveryStatus: hasOtherReader ? ('read' as const) : ('sent' as const),
          };
          upsertMessage(msg);
          if (payload.eventType === 'INSERT' && msg.senderId !== currentUser.id) {
            setUsers((prev) =>
              prev.map((u) => {
                if (u.id !== msg.senderId) return u;
                const oldMs = u.lastSeen ? new Date(u.lastSeen).getTime() : 0;
                const newMs = msg.createdAt ? new Date(msg.createdAt).getTime() : Date.now();
                const newerIso = newMs >= oldMs ? msg.createdAt : u.lastSeen;
                return { ...u, isOnline: true, lastSeen: newerIso };
              })
            );
            if (msg.chatId === activeChatIdRef.current) {
              if (!privacy.hideReadReceipts && !markedReadIdsRef.current.has(msg.id)) {
                markedReadIdsRef.current.add(msg.id);
                const nextRead = msg.readBy.includes(currentUser.id)
                  ? msg.readBy
                  : [...msg.readBy, currentUser.id];
                upsertMessage({ ...msg, readBy: nextRead, deliveryStatus: 'read' });
                sb.from('sg_messages')
                  .update({ read_by: nextRead })
                  .eq('id', msg.id)
                  .then(() => {}, () => {});
              }
            } else {
              setChats((prev) =>
                prev.map((c) =>
                  c.id === msg.chatId
                    ? {
                        ...c,
                        unreadCount: (c.unreadCount || 0) + 1,
                        lastMessageText:
                          msg.kind === 'sticker'
                            ? `ملصق ${msg.stickerEmoji || ''}`
                            : msg.kind === 'location'
                              ? '📍 موقع'
                              : msg.kind === 'video'
                                ? '🎬 فيديو'
                                : msg.text,
                        lastMessageAt: msg.createdAt,
                      }
                    : c
                )
              );
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sg_chats' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id?: string };
            if (oldRow.id) setChats((prev) => prev.filter((c) => c.id !== oldRow.id));
            return;
          }
          const r = payload.new as Record<string, unknown>;
          upsertChat({
            id: String(r.id),
            type: (r.type as SGChat['type']) ?? 'group',
            title: String(r.title ?? ''),
            username: r.username ? String(r.username) : undefined,
            description: r.description ? String(r.description) : undefined,
            avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
            avatarGradient: String(r.avatar_gradient ?? 'from-sky-500 to-blue-600'),
            badge: (r.badge as VerificationBadge) ?? 'none',
            ownerId: String(r.owner_id ?? 'system'),
            memberIds: Array.isArray(r.member_ids) ? (r.member_ids as string[]) : [],
            adminIds: Array.isArray(r.admin_ids) ? (r.admin_ids as string[]) : [],
            pinnedMessageId: r.pinned_message_id ? String(r.pinned_message_id) : null,
            lastMessageText: r.last_message_text ? String(r.last_message_text) : '',
            lastMessageAt: String(r.last_message_at ?? r.created_at ?? new Date().toISOString()),
            lastMessageSenderId: r.last_message_sender_id ? String(r.last_message_sender_id) : undefined,
            unreadCount: 0,
            createdAt: String(r.created_at ?? new Date().toISOString()),
          });
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sg_stories' }, async () => {
        const d = await sbFetchAllData();
        setStories(d.stories);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sg_stickers' }, async () => {
        const d = await sbFetchAllData();
        setCustomStickers(d.stickers);
      })
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'sg_users' },
        (payload) => {
          const r = payload.new as Record<string, unknown>;
          if (!r || !r.id) return;
          const uid = String(r.id);
          const incomingLastSeen = r.last_seen ? String(r.last_seen) : undefined;
          const incomingOnline = typeof r.is_online === 'boolean' ? r.is_online : undefined;
          const incomingGifts = Array.isArray(r.gifts) ? (r.gifts as UserGift[]) : undefined;
          const incomingStars = typeof r.stars_balance === 'number' ? r.stars_balance : undefined;

          if (incomingGifts !== undefined || incomingStars !== undefined) {
            saveProfileOverride(uid, {
              ...(incomingGifts !== undefined ? { gifts: incomingGifts } : {}),
              ...(incomingStars !== undefined ? { starsBalance: incomingStars } : {}),
            });
          }

          setUsers((prev) =>
            prev.map((u) => {
              if (u.id !== uid) return u;
              const oldMs = u.lastSeen ? new Date(u.lastSeen).getTime() : 0;
              const newMs = incomingLastSeen ? new Date(incomingLastSeen).getTime() : 0;
              const mergedLastSeen =
                incomingLastSeen && !Number.isNaN(newMs) && newMs >= oldMs
                  ? incomingLastSeen
                  : u.lastSeen;
              return {
                ...u,
                name: typeof r.name === 'string' && r.name ? r.name : u.name,
                username: typeof r.username === 'string' && r.username ? r.username : u.username,
                bio: typeof r.bio === 'string' ? r.bio : u.bio,
                avatarUrl: typeof r.avatar_url === 'string' ? r.avatar_url : u.avatarUrl,
                starsBalance: incomingStars !== undefined ? incomingStars : u.starsBalance,
                gifts: incomingGifts !== undefined ? incomingGifts : u.gifts,
                isPremium: typeof r.is_premium === 'boolean' ? r.is_premium : u.isPremium,
                isOnline: incomingOnline !== undefined ? incomingOnline : u.isOnline,
                lastSeen: mergedLastSeen,
              };
            })
          );
          setCurrentUser((cur) => {
            if (!cur || cur.id !== uid) return cur;
            return {
              ...cur,
              name: typeof r.name === 'string' && r.name ? r.name : cur.name,
              username: typeof r.username === 'string' && r.username ? r.username : cur.username,
              bio: typeof r.bio === 'string' ? r.bio : cur.bio,
              avatarUrl: typeof r.avatar_url === 'string' ? r.avatar_url : cur.avatarUrl,
              starsBalance: incomingStars !== undefined ? incomingStars : cur.starsBalance,
              gifts: incomingGifts !== undefined ? incomingGifts : cur.gifts,
              isPremium: typeof r.is_premium === 'boolean' ? r.is_premium : cur.isPremium,
            };
          });
        }
      )
      .on('broadcast', { event: 'gift_sync' }, ({ payload }) => {
        const p = payload as {
          userId?: string;
          gifts?: UserGift[];
          starsBalance?: number;
          isPremium?: boolean;
          wearableGiftIconKey?: string | null;
          wearableGiftTitle?: string | null;
        };
        if (!p?.userId) return;
        const patch: ProfileOverride = {};
        if (p.gifts !== undefined) patch.gifts = p.gifts;
        if (typeof p.starsBalance === 'number') patch.starsBalance = p.starsBalance;
        if (typeof p.isPremium === 'boolean') patch.isPremium = p.isPremium;
        if (p.wearableGiftIconKey !== undefined) patch.wearableGiftIconKey = p.wearableGiftIconKey;
        if (p.wearableGiftTitle !== undefined) patch.wearableGiftTitle = p.wearableGiftTitle;
        saveProfileOverride(p.userId, patch);
        setUsers((prev) => prev.map((u) => (u.id === p.userId ? { ...u, ...patch } : u)));
        setCurrentUser((cur) => (cur && cur.id === p.userId ? { ...cur, ...patch } : cur));
      })
      .on('broadcast', { event: 'presence_ping' }, ({ payload }) => {
        const p = payload as { userId?: string; lastSeen?: string; isOnline?: boolean };
        if (!p?.userId || p.userId === currentUser.id) return;
        setUsers((prev) =>
          prev.map((u) => {
            if (u.id !== p.userId) return u;
            const oldMs = u.lastSeen ? new Date(u.lastSeen).getTime() : 0;
            const newMs = p.lastSeen ? new Date(p.lastSeen).getTime() : Date.now();
            return {
              ...u,
              isOnline: p.isOnline !== false,
              lastSeen: newMs >= oldMs ? p.lastSeen || new Date().toISOString() : u.lastSeen,
            };
          })
        );
      })
      .on('broadcast', { event: 'typing' }, ({ payload }) => {
        const t = payload as {
          chatId: string;
          userId: string;
          userName: string;
          isTyping: boolean;
          activity?: 'typing' | 'recording';
        };
        if (t.userId === currentUser.id) return;
        const nowIso = new Date().toISOString();
        setUsers((prev) =>
          prev.map((u) => (u.id === t.userId ? { ...u, isOnline: true, lastSeen: nowIso } : u))
        );
        setTypingMap((prev) => {
          if (!t.isTyping) {
            const copy = { ...prev };
            delete copy[t.chatId];
            return copy;
          }
          const label =
            t.activity === 'recording'
              ? `${t.userName} يسجل رسالة صوتية`
              : `${t.userName} يكتب الآن`;
          return { ...prev, [t.chatId]: label };
        });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ user_id: currentUser.id, online_at: new Date().toISOString() });
        }
      });

    const sendHeartbeat = (online: boolean) => {
      const nowIso = new Date().toISOString();
      if (online && document.visibilityState === 'visible') {
        channel.track({ user_id: currentUser.id, online_at: nowIso }).catch(() => {});
        sb.from('sg_users')
          .update({ is_online: true, last_seen: nowIso })
          .eq('id', currentUser.id)
          .then(() => {}, () => {});
      } else {
        sb.from('sg_users')
          .update({ is_online: false, last_seen: nowIso })
          .eq('id', currentUser.id)
          .then(() => {}, () => {});
      }
    };

    const hbTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') sendHeartbeat(true);
    }, 25000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') sendHeartbeat(true);
      else sendHeartbeat(false);
    };
    const onLeave = () => sendHeartbeat(false);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onLeave);
    window.addEventListener('beforeunload', onLeave);

    return () => {
      window.clearInterval(hbTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onLeave);
      window.removeEventListener('beforeunload', onLeave);
      sendHeartbeat(false);
      sbChannelRef.current = null;
      sb.removeChannel(channel);
    };
  }, [mode, currentUser?.id, upsertMessage, upsertChat, privacy.hideReadReceipts]);

  const applyBootstrap = (b: BootstrapPayload) => {
    const overrides = loadProfileOverrides();
    const mergedUser = overrides[b.user.id] ? { ...b.user, ...overrides[b.user.id] } : b.user;
    const mergedUsers = b.users.map((u) => (overrides[u.id] ? { ...u, ...overrides[u.id] } : u));
    const userFlags = loadChatFlagsForUser(mergedUser.id);
    const userAliases = loadContactAliasesForUser(mergedUser.id);

    setCurrentUser(mergedUser);
    if (b.token) setToken(b.token);
    setChatFlags(userFlags);
    chatFlagsRef.current = userFlags;
    setContactAliases(userAliases);

    setSavedAccounts((prev) => {
      const entry: SavedAccountEntry = {
        id: mergedUser.id,
        name: mergedUser.name,
        username: mergedUser.username,
        avatarUrl: mergedUser.avatarUrl,
        avatarGradient: mergedUser.avatarGradient,
        userSnapshot: mergedUser,
        token: b.token || null,
      };
      const filtered = prev.filter((a) => a.id !== mergedUser.id);
      const max = mergedUser.isPremium ? 5 : 2;
      return [entry, ...filtered].slice(0, max);
    });
    setUsers(mergedUsers);
    const decorated = b.chats.map((c) => decorateChat(c, userFlags));
    setChats(decorated);
    setMessages(b.messages);
    const localStk = loadUserStickers();
    const remoteIds = new Set(b.stickers.map((s) => s.id));
    setCustomStickers([...localStk.filter((s) => !remoteIds.has(s.id)), ...b.stickers]);
    setStories(b.stories);
    setReports(b.reports);
    setSettings(b.settings);
    setHasDeveloper(b.hasDeveloper);
    if (decorated.length > 0 && window.innerWidth >= 1024) {
      setActiveChatId(decorated[0].id);
    }
  };

  const handleSwitchAccount = useCallback(
    (accountId: string) => {
      const entry = savedAccounts.find((a) => a.id === accountId);
      if (!entry) return;
      const overrides = loadProfileOverrides();
      const restored = overrides[entry.id]
        ? { ...entry.userSnapshot, ...overrides[entry.id] }
        : entry.userSnapshot;
      setCurrentUser(restored);
      setToken(entry.token || null);
      setActiveChatId(null);
      setInspectProfileOpen(false);
      setActiveTab('chats');
      notify(language === 'en' ? `Switched to ${restored.name}` : `تم التبديل إلى ${restored.name}`);
    },
    [savedAccounts, language, notify]
  );

  const handleAddAccount = useCallback(() => {
    if (!currentUser) return;
    const limit = currentUser.isPremium ? 5 : 2;
    if (savedAccounts.length >= limit) {
      notify(
        currentUser.isPremium
          ? 'وصلت للحد الأقصى (5 حسابات)'
          : 'الحساب المجاني يدعم حسابين كحد أقصى — سومرگرام المُميز يتيح 5 حسابات'
      );
      return;
    }
    setCurrentUser(null);
    setToken(null);
    setActiveChatId(null);
    setInspectProfileOpen(false);
  }, [currentUser, savedAccounts.length, notify]);

  const handleToggleChatFlag = (
    chatId: string,
    flag: 'isPinned' | 'isMuted' | 'isFavorite' | 'isArchived'
  ) => {
    setChats((prev) => {
      const target = prev.find((c) => c.id === chatId);
      const nextVal = !target?.[flag];
      setChatFlags((old) => ({
        ...old,
        [chatId]: { ...(old[chatId] || {}), [flag]: nextVal },
      }));
      return prev.map((c) => (c.id === chatId ? { ...c, [flag]: nextVal } : c));
    });
  };

  const handleDeleteChat = async (chatId: string): Promise<void> => {
    setChats((prev) => prev.filter((c) => c.id !== chatId));
    if (activeChatId === chatId) setActiveChatId(null);
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_chats').delete().eq('id', chatId);
    } else if (currentUser?.role === 'developer') {
      await apiFetch(`./api/admin/chats/${chatId}`, { method: 'DELETE' }).catch(() => {});
    }
    notify('تم حذف المحادثة');
  };

  const handleBulkAction = (chatIds: string[], action: 'pin' | 'archive' | 'delete') => {
    if (action === 'delete') {
      setChats((prev) => prev.filter((c) => !chatIds.includes(c.id)));
      if (activeChatId && chatIds.includes(activeChatId)) setActiveChatId(null);
      notify(`تم حذف ${chatIds.length} محادثة`);
      return;
    }
    const flag = action === 'pin' ? 'isPinned' : 'isArchived';
    setChats((prev) => {
      const nextFlags = { ...chatFlagsRef.current };
      const updated = prev.map((c) => {
        if (!chatIds.includes(c.id)) return c;
        const val = !c[flag];
        nextFlags[c.id] = { ...(nextFlags[c.id] || {}), [flag]: val };
        return { ...c, [flag]: val };
      });
      setChatFlags(nextFlags);
      return updated;
    });
    notify(action === 'pin' ? 'تم تحديث التثبيت' : 'تم تحديث الأرشفة');
  };

  const handleLogin = async (username: string, password: string) => {
    const sb = getSupabaseClient();
    if (sb) {
      const user = await sbLogin(username, password);
      const data = await sbFetchAllData();
      setMode('supabase');
      applyBootstrap({
        user,
        users: data.users,
        chats: data.chats,
        messages: data.messages,
        stickers: data.stickers,
        stories: data.stories,
        reports: data.reports,
        settings: data.settings,
        hasDeveloper: data.users.some((u) => u.role === 'developer'),
      });
      return;
    }
    const res = await fetch('./api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'تعذر تسجيل الدخول');
    setMode('server');
    applyBootstrap(data as BootstrapPayload);
  };

  const handleRegister = async (payload: {
    name: string;
    username: string;
    password: string;
    avatarGradient: string;
    claimDeveloper: boolean;
    adminPasscode?: string;
  }) => {
    const sb = getSupabaseClient();
    if (sb) {
      const user = await sbRegister(
        payload.name,
        payload.username,
        payload.password,
        payload.avatarGradient,
        payload.claimDeveloper
      );
      const data = await sbFetchAllData();
      setMode('supabase');
      applyBootstrap({
        user,
        users: data.users,
        chats: [],
        messages: {},
        stickers: data.stickers,
        stories: data.stories,
        reports: data.reports,
        settings: data.settings,
        hasDeveloper: data.users.some((u) => u.role === 'developer'),
      });
      return;
    }
    const res = await fetch('./api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'تعذر إنشاء الحساب');
    setMode('server');
    applyBootstrap(data as BootstrapPayload);
  };

  const handleLogout = async () => {
    if (mode === 'server' && token) {
      await apiFetch('./api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    wsRef.current?.close();
    const currentId = currentUser?.id;
    const remaining = savedAccounts.filter((a) => a.id !== currentId);
    setSavedAccounts(remaining);

    if (remaining.length > 0) {
      const nextAccount = remaining[0];
      const overrides = loadProfileOverrides();
      const restored = overrides[nextAccount.id]
        ? { ...nextAccount.userSnapshot, ...overrides[nextAccount.id] }
        : nextAccount.userSnapshot;
      setCurrentUser(restored);
      setToken(nextAccount.token || null);
      setActiveChatId(null);
      setInspectProfileOpen(false);
      setActiveTab('chats');
      notify(`تم التحويل إلى حساب ${restored.name}`);
      return;
    }

    setToken(null);
    setCurrentUser(null);
    setActiveChatId(null);
    setInspectProfileOpen(false);
    setActiveTab('chats');
    setChats([]);
    setMessages({});
  };

  const touchMyPresence = useCallback(
    (force = false) => {
      if (!currentUser) return;
      const nowMs = Date.now();
      if (!force && nowMs - lastPresencePingRef.current < 4000) return;
      lastPresencePingRef.current = nowMs;
      const nowIso = new Date(nowMs).toISOString();
      setCurrentUser((prev) =>
        prev && prev.id === currentUser.id ? { ...prev, isOnline: true, lastSeen: nowIso } : prev
      );
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, isOnline: true, lastSeen: nowIso } : u))
      );
      if (mode === 'supabase') {
        const sb = getSupabaseClient();
        sb?.from('sg_users')
          .update({ is_online: true, last_seen: nowIso })
          .eq('id', currentUser.id)
          .then(() => {}, () => {});
        sbChannelRef.current?.send({
          type: 'broadcast',
          event: 'presence_ping',
          payload: { userId: currentUser.id, lastSeen: nowIso, isOnline: true },
        });
      }
    },
    [currentUser, mode]
  );

  const handleSelectChat = (chatId: string) => {
    setActiveChatId(chatId);
    setInspectProfileOpen(false);
    setActiveTab('chats');
    setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, unreadCount: 0 } : c)));
    touchMyPresence(true);
    if (!currentUser || privacy.hideReadReceipts) return;
    const list = messages[chatId] || [];
    const unreadIncoming = list.filter(
      (m) => m.senderId !== currentUser.id && !m.readBy.includes(currentUser.id)
    );
    if (unreadIncoming.length === 0) return;
    setMessages((prev) => ({
      ...prev,
      [chatId]: (prev[chatId] || []).map((m) =>
        m.senderId !== currentUser.id && !m.readBy.includes(currentUser.id)
          ? { ...m, readBy: [...m.readBy, currentUser.id], deliveryStatus: 'read' }
          : m
      ),
    }));
    if (mode === 'supabase') {
      const sb = getSupabaseClient();
      unreadIncoming.slice(-40).forEach((m) => {
        if (markedReadIdsRef.current.has(m.id)) return;
        markedReadIdsRef.current.add(m.id);
        const nextRead = Array.from(new Set([...m.readBy, currentUser.id]));
        sb?.from('sg_messages')
          .update({ read_by: nextRead })
          .eq('id', m.id)
          .then(() => {}, () => {});
      });
    }
  };

  const handleOpenSaved = async () => {
    if (!currentUser) return;
    const existing = chats.find((c) => c.type === 'saved');
    if (existing) {
      handleSelectChat(existing.id);
      return;
    }
    if (mode === 'supabase') {
      const sb = getSupabaseClient();
      const savedChat: SGChat = {
        id: `saved-${currentUser.id}`,
        type: 'saved',
        title: 'الرسائل المحفوظة',
        description: 'مساحتك الخاصة لحفظ الرسائل والملصقات.',
        avatarGradient: 'from-sky-500 to-blue-600',
        badge: 'none',
        memberIds: [currentUser.id],
        adminIds: [currentUser.id],
        ownerId: currentUser.id,
        isPinned: true,
        unreadCount: 0,
        lastMessageAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      await sb?.from('sg_chats').upsert({
        id: savedChat.id,
        type: 'saved',
        title: savedChat.title,
        owner_id: currentUser.id,
        member_ids: [currentUser.id],
        admin_ids: [currentUser.id],
      });
      upsertChat(savedChat);
      handleSelectChat(savedChat.id);
      return;
    }
    const created = (await apiFetch('./api/chats', {
      method: 'POST',
      body: JSON.stringify({ type: 'saved' }),
    })) as SGChat;
    upsertChat(created);
    handleSelectChat(created.id);
  };

  const handleStartPrivate = async (targetUserId: string) => {
    if (!currentUser || targetUserId === currentUser.id) return;
    setNewChatMode(null);
    const pairKey = [currentUser.id, targetUserId].sort().join('__');
    const dmId = `dm-${pairKey}`;
    const existing = chats.find((c) => c.id === dmId);
    if (existing) {
      handleSelectChat(existing.id);
      return;
    }

    const allAvailable = [BOTMAKER_USER, SUPPORT_BOT_USER, GIFTS_BOT_USER, ...userBots, ...users];
    const targetBot = allAvailable.find((u) => u.id === targetUserId && u.isBot);
    if (targetBot) {
      const now = new Date().toISOString();
      const botChat: SGChat = {
        id: dmId,
        type: 'private',
        title: targetBot.name,
        username: targetBot.username,
        description: targetBot.bio,
        avatarUrl: targetBot.avatarUrl,
        avatarGradient: targetBot.avatarGradient,
        badge: targetBot.badge,
        memberIds: [currentUser.id, targetBot.id],
        adminIds: [currentUser.id, targetBot.id],
        ownerId: targetBot.botOwnerId || targetBot.id,
        unreadCount: 0,
        lastMessageText:
          targetBot.id === SUPPORT_BOT_ID
            ? language === 'en'
              ? 'Ask your question here'
              : 'اكتب سؤالك هنا'
            : targetBot.botKind === 'maker'
              ? 'أرسل /start للبدء'
              : 'بوت جاهز',
        lastMessageAt: now,
        createdAt: now,
      };
      upsertChat(botChat);
      if (targetBot.id === SUPPORT_BOT_ID && !messages[dmId]?.length) {
        upsertMessage({
          id: `sup-welcome-${Date.now()}`,
          chatId: dmId,
          senderId: SUPPORT_BOT_ID,
          senderName: SUPPORT_BOT_USER.name,
          senderBadge: SUPPORT_BOT_USER.badge,
          kind: 'text',
          text:
            language === 'en'
              ? 'Welcome to SumerGram Support! Send your question here for an instant answer or live reply from our team.'
              : 'أهلاً بك في الدعم الرسمي لسومرگرام. أرسل سؤالك هنا وسنجيبك فوراً أو عبر فريق الدعم.',
          reactions: [],
          readBy: [SUPPORT_BOT_ID],
          createdAt: now,
        });
      } else if (targetBot.id === GIFTS_BOT_ID && !messages[dmId]?.length) {
        const welcome = getGiftsBotReply('/start', {
          user: currentUser,
          isOwner:
            currentUser.username.trim().toLowerCase() === 'bmw' || currentUser.role === 'developer',
          catalog: fullGiftCatalog,
        });
        upsertMessage({
          id: `gb-welcome-${Date.now()}`,
          chatId: dmId,
          senderId: GIFTS_BOT_ID,
          senderName: GIFTS_BOT_USER.name,
          senderBadge: GIFTS_BOT_USER.badge,
          kind: 'text',
          text: welcome.text,
          inlineButtons: welcome.inlineButtons,
          reactions: [],
          readBy: [GIFTS_BOT_ID],
          createdAt: now,
        });
      } else if (targetBot.botKind === 'maker' && !messages[dmId]?.length) {
        upsertMessage({
          id: `bm-welcome-${Date.now()}`,
          chatId: dmId,
          senderId: targetBot.id,
          senderName: targetBot.name,
          senderBadge: targetBot.badge,
          kind: 'text',
          text: 'أهلاً بك في صانع البوتات الرسمي لسومرگرام.\nاضغط على أحد الأزرار أدناه أو أرسل /start للبدء:',
          inlineButtons: BOTMAKER_MAIN_BUTTONS,
          reactions: [],
          readBy: [targetBot.id],
          createdAt: now,
        });
      }
      handleSelectChat(dmId);
      return;
    }

    if (mode === 'supabase') {
      const sb = getSupabaseClient();
      const target = users.find((u) => u.id === targetUserId);
      if (!target || !sb) return;
      const chat: SGChat = {
        id: dmId,
        type: 'private',
        title: target.name,
        username: target.username,
        avatarUrl: target.avatarUrl,
        avatarGradient: target.avatarGradient,
        badge: target.badge,
        memberIds: [currentUser.id, target.id],
        adminIds: [currentUser.id, target.id],
        ownerId: currentUser.id,
        unreadCount: 0,
        lastMessageAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      await sb.from('sg_chats').upsert({
        id: chat.id,
        type: 'private',
        title: chat.title,
        username: chat.username,
        avatar_gradient: chat.avatarGradient,
        badge: chat.badge,
        owner_id: currentUser.id,
        member_ids: chat.memberIds,
        admin_ids: chat.adminIds,
      });
      upsertChat(chat);
      handleSelectChat(chat.id);
      return;
    }
    const created = (await apiFetch('./api/chats', {
      method: 'POST',
      body: JSON.stringify({ type: 'private', targetUserId }),
    })) as SGChat;
    upsertChat(created);
    handleSelectChat(created.id);
  };

  const handleOpenMention = async (rawHandle: string) => {
    if (!currentUser) return;
    const clean = rawHandle
      .trim()
      .replace(/^@+/, '')
      .replace(/^(?:https?:\/\/)?sg\.me\//i, '')
      .toLowerCase();
    if (!clean) return;

    if (clean === currentUser.username.toLowerCase()) {
      setActiveTab('profile');
      setInspectProfileOpen(false);
      return;
    }

    const matchedChat = chats.find((c) => c.username && c.username.toLowerCase() === clean);
    if (matchedChat) {
      setActiveTab('chats');
      handleSelectChat(matchedChat.id);
      setInspectProfileOpen(false);
      return;
    }

    const allKnownUsers = [BOTMAKER_USER, SUPPORT_BOT_USER, GIFTS_BOT_USER, ...userBots, ...users];
    const matchedUser = allKnownUsers.find((u) => u.username.toLowerCase() === clean && !u.isBanned);
    if (matchedUser) {
      setActiveTab('chats');
      await handleStartPrivate(matchedUser.id);
      if (!matchedUser.isBot) setInspectProfileOpen(true);
      return;
    }

    notify(`لم يتم العثور على @${clean}`);
  };

  const handleJoinChannel = async (chatId: string) => {
    if (!currentUser) return;
    const target = chats.find((c) => c.id === chatId);
    if (!target || target.memberIds.includes(currentUser.id)) return;
    const nextMembers = [...target.memberIds, currentUser.id];
    upsertChat({ ...target, memberIds: nextMembers });
    appendChannelLog({
      chatId,
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'join',
      summary: 'انضم إلى القناة',
    });
    setChannelLogsTick((v) => v + 1);
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_chats').update({ member_ids: nextMembers }).eq('id', chatId);
    }
    notify('تم الانضمام إلى القناة');
  };

  const handleLeaveChannel = async (chatId: string) => {
    if (!currentUser) return;
    const target = chats.find((c) => c.id === chatId);
    if (!target || target.ownerId === currentUser.id) return;
    const nextMembers = target.memberIds.filter((id) => id !== currentUser.id);
    const nextAdmins = target.adminIds.filter((id) => id !== currentUser.id);
    upsertChat({ ...target, memberIds: nextMembers, adminIds: nextAdmins });
    appendChannelLog({
      chatId,
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'leave',
      summary: 'غادر القناة',
    });
    setChannelLogsTick((v) => v + 1);
    if (mode === 'supabase') {
      await getSupabaseClient()
        ?.from('sg_chats')
        .update({ member_ids: nextMembers, admin_ids: nextAdmins })
        .eq('id', chatId);
    }
    setInspectProfileOpen(false);
    notify('تمت مغادرة القناة');
  };

  const handleSaveChannelInfo = async (chatId: string, patch: ChannelInfoPatch) => {
    if (!currentUser) return;
    const target = chats.find((c) => c.id === chatId);
    if (!target) return;
    saveChannelMeta(chatId, patch);
    upsertChat({ ...target, ...patch });
    appendChannelLog({
      chatId,
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'edit',
      summary: `حدّث إعدادات القناة (${patch.title})`,
    });
    setChannelLogsTick((v) => v + 1);
    if (mode === 'supabase') {
      await getSupabaseClient()
        ?.from('sg_chats')
        .update({
          title: patch.title,
          description: patch.description,
          username: patch.username || null,
        })
        .eq('id', chatId);
    }
  };

  const handleAddChannelSubscriber = async (chatId: string, userId: string) => {
    if (!currentUser) return;
    const target = chats.find((c) => c.id === chatId);
    if (!target) return;
    const nextMembers = Array.from(new Set([...target.memberIds, userId]));
    const nextRemoved = (target.removedUserIds || []).filter((id) => id !== userId);
    const nextJoined = { ...(target.memberJoinedAt || {}), [userId]: new Date().toISOString() };
    saveChannelMeta(chatId, { removedUserIds: nextRemoved, memberJoinedAt: nextJoined });
    upsertChat({
      ...target,
      memberIds: nextMembers,
      removedUserIds: nextRemoved,
      memberJoinedAt: nextJoined,
    });
    const u = users.find((x) => x.id === userId);
    appendChannelLog({
      chatId,
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'join',
      summary: `أضاف المشترك ${u?.name || userId}`,
    });
    setChannelLogsTick((v) => v + 1);
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_chats').update({ member_ids: nextMembers }).eq('id', chatId);
    }
    notify('تمت إضافة المشترك');
  };

  const handleRemoveChannelSubscriber = async (chatId: string, userId: string) => {
    if (!currentUser) return;
    const target = chats.find((c) => c.id === chatId);
    if (!target) return;
    const nextMembers = target.memberIds.filter((id) => id !== userId);
    const nextAdmins = target.adminIds.filter((id) => id !== userId);
    const nextRemoved = Array.from(new Set([...(target.removedUserIds || []), userId]));
    saveChannelMeta(chatId, { adminIds: nextAdmins, removedUserIds: nextRemoved });
    upsertChat({
      ...target,
      memberIds: nextMembers,
      adminIds: nextAdmins,
      removedUserIds: nextRemoved,
    });
    const u = users.find((x) => x.id === userId);
    appendChannelLog({
      chatId,
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'leave',
      summary: `أزال المستخدم ${u?.name || userId}`,
    });
    setChannelLogsTick((v) => v + 1);
    if (mode === 'supabase') {
      await getSupabaseClient()
        ?.from('sg_chats')
        .update({ member_ids: nextMembers, admin_ids: nextAdmins })
        .eq('id', chatId);
    }
    notify('تمت إزالة المستخدم');
  };

  const handleRestoreChannelSubscriber = async (chatId: string, userId: string) => {
    if (!currentUser) return;
    const target = chats.find((c) => c.id === chatId);
    if (!target) return;
    const nextRemoved = (target.removedUserIds || []).filter((id) => id !== userId);
    const nextMembers = Array.from(new Set([...target.memberIds, userId]));
    saveChannelMeta(chatId, { removedUserIds: nextRemoved });
    upsertChat({ ...target, removedUserIds: nextRemoved, memberIds: nextMembers });
    const u = users.find((x) => x.id === userId);
    appendChannelLog({
      chatId,
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'join',
      summary: `فك الحظر عن ${u?.name || userId}`,
    });
    setChannelLogsTick((v) => v + 1);
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_chats').update({ member_ids: nextMembers }).eq('id', chatId);
    }
    notify('تم فك الحظر وإعادة المستخدم');
  };

  const handleSetChannelAdmin = async (
    chatId: string,
    userId: string,
    permissions: ChannelAdminPermissions | null
  ) => {
    if (!currentUser) return;
    const target = chats.find((c) => c.id === chatId);
    if (!target) return;
    const actorTarget = [BOTMAKER_USER, ...userBots, ...users].find((u) => u.id === userId);
    const nextAdminIds = permissions
      ? Array.from(new Set([...target.adminIds, userId]))
      : target.adminIds.filter((id) => id !== userId);
    const nextPerms: Record<string, ChannelAdminPermissions> = { ...(target.adminPermissions || {}) };
    if (permissions) nextPerms[userId] = permissions;
    else delete nextPerms[userId];
    saveChannelMeta(chatId, { adminIds: nextAdminIds, adminPermissions: nextPerms });
    upsertChat({ ...target, adminIds: nextAdminIds, adminPermissions: nextPerms });
    appendChannelLog({
      chatId,
      actorId: currentUser.id,
      actorName: currentUser.name,
      action: 'admin',
      summary: permissions
        ? `عيّن/عدّل صلاحيات المشرف ${actorTarget?.name || userId}`
        : `أزال المشرف ${actorTarget?.name || userId}`,
    });
    setChannelLogsTick((v) => v + 1);
  };

  const runBotReply = (chatId: string, inputText: string, action?: string) => {
    if (!currentUser) return;
    const session = loadBotSession(currentUser.id);
    const existingUsernames = [
      BOTMAKER_USER.username,
      ...userBots.map((b) => b.username),
      ...users.map((u) => u.username),
      ...chats.map((c) => c.username || '').filter(Boolean),
    ];
    const ownerBots = userBots.filter((b) => b.botOwnerId === currentUser.id);
    const res = processBotMakerInput({
      input: inputText,
      action,
      session,
      ownerId: currentUser.id,
      existingUsernames,
      ownerBots,
    });
    saveBotSession(currentUser.id, res.nextSession);

    if (res.createdBot) {
      const nextBots = [...userBots, res.createdBot];
      setUserBots(nextBots);
      saveUserBots(nextBots);
    }

    if (res.openSettingsBotId) {
      setSettingsBotId(res.openSettingsBotId);
    }

    const now = new Date().toISOString();
    setTimeout(() => {
      upsertMessage({
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        chatId,
        senderId: BOTMAKER_USER.id,
        senderName: BOTMAKER_USER.name,
        senderBadge: BOTMAKER_USER.badge,
        kind: 'text',
        text: res.text,
        inlineButtons: res.inlineButtons,
        reactions: [],
        readBy: [BOTMAKER_USER.id, currentUser.id],
        createdAt: now,
      });
      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                lastMessageText: res.text.split('\n')[0],
                lastMessageAt: now,
                lastMessageSenderId: BOTMAKER_USER.id,
              }
            : c
        )
      );
    }, 180);
  };

  const handleUpdateBot = (botId: string, patch: Partial<SGUser>) => {
    const next = userBots.map((b) => (b.id === botId ? { ...b, ...patch } : b));
    setUserBots(next);
    saveUserBots(next);
  };

  const handleDeleteBot = (botId: string) => {
    const next = userBots.filter((b) => b.id !== botId);
    setUserBots(next);
    saveUserBots(next);
    setSettingsBotId((cur) => (cur === botId ? null : cur));
    notify('تم حذف البوت');
  };

  const handlePublishViaBot = (
    channelId: string,
    payload: { text: string; inlineButtons?: InlineBotButton[]; poll?: PollData }
  ) => {
    if (!currentUser) return;
    const bot = userBots.find((b) => b.id === settingsBotId);
    const now = new Date().toISOString();
    const msg: SGMessage = {
      id: `botpub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      chatId: channelId,
      senderId: bot?.id || currentUser.id,
      senderName: bot?.name || currentUser.name,
      senderBadge: bot?.badge || 'none',
      kind: 'text',
      text: payload.text,
      inlineButtons: payload.inlineButtons,
      poll: payload.poll,
      reactions: [],
      readBy: [currentUser.id],
      viewsCount: 1,
      createdAt: now,
    };
    upsertMessage(msg);
    setChats((prev) =>
      prev.map((c) =>
        c.id === channelId
          ? {
              ...c,
              lastMessageText: payload.poll ? `استطلاع: ${payload.poll.question}` : payload.text,
              lastMessageAt: now,
              lastMessageSenderId: msg.senderId,
            }
          : c
      )
    );
    appendChannelLog({
      chatId: channelId,
      actorId: bot?.id || currentUser.id,
      actorName: bot?.name || currentUser.name,
      action: 'post',
      summary: payload.poll
        ? `نشر استطلاع: ${payload.poll.question.slice(0, 48)}`
        : `نشر عبر البوت: ${payload.text.slice(0, 48)}`,
    });
    setChannelLogsTick((v) => v + 1);
  };

  const handleVotePoll = (chatId: string, messageId: string, optionId: string) => {
    if (!currentUser) return;
    setMessages((prev) => {
      const list = prev[chatId] || [];
      return {
        ...prev,
        [chatId]: list.map((m) => {
          if (m.id !== messageId || !m.poll) return m;
          return {
            ...m,
            poll: {
              ...m.poll,
              options: m.poll.options.map((opt) => {
                const withoutMe = opt.voterIds.filter((uid) => uid !== currentUser.id);
                if (opt.id === optionId) {
                  return {
                    ...opt,
                    voterIds: opt.voterIds.includes(currentUser.id)
                      ? withoutMe
                      : [...withoutMe, currentUser.id],
                  };
                }
                return { ...opt, voterIds: withoutMe };
              }),
            },
          };
        }),
      };
    });
  };

  const handleBotButtonClick = (action: string, label: string) => {
    if (!activeChatId || !currentUser) return;
    if (action === 'open_dev_gifts') {
      setDevInitialTab('gifts');
      setDevOpen(true);
      return;
    }
    if (action === 'open_stars_settings') {
      setActiveTab('settings');
      setInspectProfileOpen(false);
      notify('افتح قسم نجوم سومرگرام لشحن النجوم عبر TON');
      return;
    }
    if (action.startsWith('gifts_cmd:')) {
      const cmd = action.replace('gifts_cmd:', '');
      const reply = getGiftsBotReply(cmd, {
        user: currentUser,
        isOwner:
          currentUser.username.trim().toLowerCase() === 'bmw' || currentUser.role === 'developer',
        catalog: fullGiftCatalog,
      });
      const nowIso = new Date().toISOString();
      upsertMessage({
        id: `gb-rep-${Date.now()}`,
        chatId: activeChatId,
        senderId: GIFTS_BOT_ID,
        senderName: GIFTS_BOT_USER.name,
        senderBadge: GIFTS_BOT_USER.badge,
        kind: 'text',
        text: reply.text,
        inlineButtons: reply.inlineButtons,
        reactions: [],
        readBy: [GIFTS_BOT_ID, currentUser.id],
        createdAt: nowIso,
      });
      return;
    }
    if (action.startsWith('manage_bot:')) {
      const bid = action.replace('manage_bot:', '');
      if (userBots.some((b) => b.id === bid && b.botOwnerId === currentUser.id)) {
        setSettingsBotId(bid);
        return;
      }
    }
    const targetChatObj = chats.find((c) => c.id === activeChatId);
    if (targetChatObj?.type === 'channel') {
      notify(`تم اختيار: ${label}`);
      return;
    }
    const now = new Date().toISOString();
    upsertMessage({
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      chatId: activeChatId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderBadge: currentUser.badge,
      kind: 'text',
      text: label,
      reactions: [],
      readBy: [currentUser.id],
      deliveryStatus: 'sent',
      createdAt: now,
    });
    const otherBotId =
      targetChatObj?.type === 'private'
        ? targetChatObj.memberIds.find((id) => id !== currentUser.id)
        : undefined;
    const otherBot = otherBotId ? userBots.find((b) => b.id === otherBotId && b.isBot) : undefined;
    if (otherBot) {
      const matchedCmd = (otherBot.botCommands || []).find(
        (c) => `/${c.command}` === action || c.command === action
      );
      const replyText =
        matchedCmd?.replyText ||
        (otherBot.botAutoReplies || []).find(
          (ar) =>
            ar.keyword.toLowerCase() === action.toLowerCase() ||
            ar.keyword.toLowerCase() === label.toLowerCase()
        )?.reply ||
        `تم تنفيذ: ${label}`;
      setTimeout(() => {
        upsertMessage({
          id: `bot-btn-${Date.now()}`,
          chatId: activeChatId,
          senderId: otherBot.id,
          senderName: otherBot.name,
          kind: 'text',
          text: replyText,
          inlineButtons: otherBot.botButtons?.length ? otherBot.botButtons : undefined,
          reactions: [],
          readBy: [otherBot.id, currentUser.id],
          createdAt: new Date().toISOString(),
        });
      }, 140);
      return;
    }
    runBotReply(activeChatId, label, action);
  };

  const handleCreateGroupOrChannel = async (payload: {
    type: 'group' | 'channel';
    title: string;
    username?: string;
    description?: string;
    avatarUrl?: string;
    avatarGradient: string;
    memberIds: string[];
    isPrivateChannel?: boolean;
  }) => {
    if (!currentUser) return;
    if (mode === 'supabase') {
      const sb = getSupabaseClient();
      if (!sb) return;
      const cid = `${payload.type === 'channel' ? 'ch' : 'grp'}-${crypto.randomUUID().slice(0, 8)}`;
      const members = Array.from(new Set([currentUser.id, ...payload.memberIds]));
      const now = new Date().toISOString();
      await sb.from('sg_chats').insert({
        id: cid,
        type: payload.type,
        title: payload.title,
        username: payload.username || null,
        description: payload.description || '',
        avatar_url: payload.avatarUrl || null,
        avatar_gradient: payload.avatarGradient,
        badge: 'none',
        owner_id: currentUser.id,
        member_ids: members,
        admin_ids: [currentUser.id],
        last_message_text: `تم إنشاء ${payload.type === 'channel' ? 'القناة' : 'المجموعة'}`,
        last_message_at: now,
      });
      const chat: SGChat = {
        id: cid,
        type: payload.type,
        title: payload.title,
        username: payload.username,
        description: payload.description,
        avatarUrl: payload.avatarUrl,
        avatarGradient: payload.avatarGradient,
        badge: 'none',
        ownerId: currentUser.id,
        memberIds: members,
        adminIds: [currentUser.id],
        isPrivateChannel: payload.isPrivateChannel,
        unreadCount: 0,
        lastMessageText: `تم إنشاء ${payload.type === 'channel' ? 'القناة' : 'المجموعة'}`,
        lastMessageAt: now,
        createdAt: now,
      };
      if (payload.avatarUrl) {
        saveChannelMeta(cid, { avatarUrl: payload.avatarUrl });
      }
      upsertChat(chat);
      handleSelectChat(chat.id);
      return;
    }
    const created = (await apiFetch('./api/chats', {
      method: 'POST',
      body: JSON.stringify(payload),
    })) as SGChat;
    upsertChat({
      ...created,
      avatarUrl: payload.avatarUrl || created.avatarUrl,
      isPrivateChannel: payload.isPrivateChannel,
    });
    handleSelectChat(created.id);
  };

  const handleSendMessage = async (
    payload: {
      kind: SGMessage['kind'];
      text: string;
      mediaUrl?: string;
      fileName?: string;
      fileSize?: number;
      audioTitle?: string;
      audioArtist?: string;
      latitude?: number;
      longitude?: number;
      stickerId?: string;
      stickerEmoji?: string;
      stickerLabel?: string;
      stickerPackId?: string;
      stickerPackName?: string;
      voiceDuration?: number;
      replyTo?: SGMessage | null;
      forwardedFrom?: string;
    },
    targetChatId?: string
  ) => {
    const cid = targetChatId || activeChatId;
    if (!cid || !currentUser) return;

    if (payload.kind === 'sticker' && payload.stickerId) {
      const sid = payload.stickerId;
      setRecentStickerIds((prev) => [sid, ...prev.filter((id) => id !== sid)].slice(0, 20));
    }

    const msgId = `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date().toISOString();
    const optimistic: SGMessage = {
      id: msgId,
      chatId: cid,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderBadge: currentUser.badge,
      kind: payload.kind,
      text: payload.text,
      mediaUrl: payload.mediaUrl,
      fileName: payload.fileName,
      fileSize: payload.fileSize,
      audioTitle: payload.audioTitle,
      audioArtist: payload.audioArtist,
      latitude: payload.latitude,
      longitude: payload.longitude,
      stickerId: payload.stickerId,
      stickerEmoji: payload.stickerEmoji,
      stickerLabel: payload.stickerLabel,
      stickerPackId: payload.stickerPackId,
      stickerPackName: payload.stickerPackName,
      voiceDuration: payload.voiceDuration,
      replyToId: payload.replyTo?.id ?? null,
      replyToSender: payload.replyTo?.senderName,
      replyToText:
        payload.replyTo?.text ||
        (payload.replyTo?.kind === 'image'
          ? 'صورة'
          : payload.replyTo?.kind === 'video'
            ? 'فيديو'
            : payload.replyTo?.kind === 'sticker'
              ? 'ملصق'
              : payload.replyTo?.giftCard
                ? payload.replyTo.giftCard.title
                : 'وسائط'),
      replyToKind: payload.replyTo?.kind,
      replyToMediaUrl: payload.replyTo?.mediaUrl,
      replyToGiftIconKey: payload.replyTo?.giftCard?.iconKey,
      forwardedFrom: payload.forwardedFrom,
      reactions: [],
      readBy: [currentUser.id],
      deliveryStatus: 'sending',
      createdAt: now,
    };

    touchMyPresence(true);
    upsertMessage(optimistic);
    const preview =
      payload.kind === 'sticker'
        ? `ملصق ${payload.stickerEmoji || ''}`
        : payload.kind === 'audio'
          ? `أغنية: ${payload.audioTitle || payload.fileName || 'مقطع صوتي'}`
          : payload.kind === 'voice'
            ? 'رسالة صوتية'
            : payload.kind === 'image'
              ? 'صورة'
              : payload.kind === 'video'
                ? 'فيديو'
                : payload.kind === 'location'
                  ? 'موقع جغرافي'
                  : payload.kind === 'file'
                    ? `ملف: ${payload.fileName || payload.text}`
                    : payload.text;

    setChats((prev) =>
      prev.map((c) =>
        c.id === cid
          ? {
              ...c,
              lastMessageText: preview,
              lastMessageAt: now,
              lastMessageSenderId: currentUser.id,
            }
          : c
      )
    );

    const targetChatObj = chats.find((c) => c.id === cid);
    if (targetChatObj?.type === 'channel') {
      appendChannelLog({
        chatId: cid,
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'post',
        summary: `نشر: ${preview.slice(0, 60)}`,
      });
      setChannelLogsTick((v) => v + 1);
    }

    const otherBotId =
      targetChatObj?.type === 'private'
        ? targetChatObj.memberIds.find((id) => id !== currentUser.id)
        : undefined;
    const targetBot = otherBotId
      ? [BOTMAKER_USER, SUPPORT_BOT_USER, GIFTS_BOT_USER, ...userBots].find(
          (b) => b.id === otherBotId && b.isBot
        )
      : undefined;

    if (targetBot) {
      upsertMessage({ ...optimistic, deliveryStatus: 'sent' });
      if (targetBot.id === GIFTS_BOT_ID) {
        const reply = getGiftsBotReply(payload.text || '', {
          user: currentUser,
          isOwner:
            currentUser.username.trim().toLowerCase() === 'bmw' || currentUser.role === 'developer',
          catalog: fullGiftCatalog,
        });
        setTimeout(() => {
          const replyIso = new Date().toISOString();
          upsertMessage({
            id: `gb-auto-${Date.now()}`,
            chatId: cid,
            senderId: GIFTS_BOT_ID,
            senderName: GIFTS_BOT_USER.name,
            senderBadge: GIFTS_BOT_USER.badge,
            kind: 'text',
            text: reply.text,
            inlineButtons: reply.inlineButtons,
            reactions: [],
            readBy: [GIFTS_BOT_ID, currentUser.id],
            createdAt: replyIso,
          });
          setChats((prev) =>
            prev.map((c) =>
              c.id === cid
                ? {
                    ...c,
                    lastMessageText: reply.text.slice(0, 72),
                    lastMessageAt: replyIso,
                    lastMessageSenderId: GIFTS_BOT_ID,
                  }
                : c
            )
          );
        }, 200);
        return;
      }
      if (targetBot.id === SUPPORT_BOT_ID) {
        const ticket = appendSupportInbox({
          userId: currentUser.id,
          userName: currentUser.name,
          userUsername: currentUser.username,
          chatId: cid,
          text: payload.text || preview,
          fromOwner: false,
        });
        setSupportInbox((prev) => [...prev, ticket]);
        const autoReply = getSupportAutoReply(payload.text, language);
        if (autoReply) {
          setTimeout(() => {
            const replyIso = new Date().toISOString();
            upsertMessage({
              id: `sup-auto-${Date.now()}`,
              chatId: cid,
              senderId: SUPPORT_BOT_ID,
              senderName: SUPPORT_BOT_USER.name,
              senderBadge: SUPPORT_BOT_USER.badge,
              kind: 'text',
              text: autoReply,
              reactions: [],
              readBy: [SUPPORT_BOT_ID, currentUser.id],
              createdAt: replyIso,
            });
            setChats((prev) =>
              prev.map((c) =>
                c.id === cid
                  ? {
                      ...c,
                      lastMessageText: autoReply.slice(0, 72),
                      lastMessageAt: replyIso,
                      lastMessageSenderId: SUPPORT_BOT_ID,
                    }
                  : c
              )
            );
          }, 260);
        }
        return;
      }
      if (targetBot.botKind === 'maker') {
        runBotReply(cid, payload.text);
        return;
      }
      if (targetBot.botDisabled) {
        if (currentUser.id === targetBot.botOwnerId) {
          setTimeout(() => {
            upsertMessage({
              id: `bot-paused-${Date.now()}`,
              chatId: cid,
              senderId: targetBot.id,
              senderName: targetBot.name,
              kind: 'text',
              text: 'هذا البوت متوقف مؤقتاً. اضغط الزر أدناه لفتح إعداداته وإعادة تفعيله.',
              inlineButtons: [
                { label: `إعدادات: ${targetBot.name}`, action: `manage_bot:${targetBot.id}` },
              ],
              reactions: [],
              readBy: [targetBot.id, currentUser.id],
              createdAt: new Date().toISOString(),
            });
          }, 140);
        } else {
          notify('هذا البوت متوقف مؤقتاً من قبل المالك');
        }
        return;
      }

      const cleanText = payload.text.trim();
      const lowerText = cleanText.toLowerCase();

      if (cleanText.startsWith('/')) {
        const cmdToken = cleanText.split(/\s+/)[0].replace(/^\/+/, '').toLowerCase();
        const matchedCmd = (targetBot.botCommands || []).find(
          (c) => c.command.toLowerCase() === cmdToken
        );
        if (matchedCmd) {
          const btns: InlineBotButton[] = [...(targetBot.botButtons || [])];
          if (
            currentUser.id === targetBot.botOwnerId &&
            (targetBot.botKind === 'channel' || targetBot.botKind === 'poll')
          ) {
            btns.push({ label: `إدارة ${targetBot.name}`, action: `manage_bot:${targetBot.id}` });
          }
          setTimeout(() => {
            upsertMessage({
              id: `bot-cmd-${Date.now()}`,
              chatId: cid,
              senderId: targetBot.id,
              senderName: targetBot.name,
              kind: 'text',
              text: matchedCmd.replyText || targetBot.bio || `أهلاً بك في ${targetBot.name}`,
              inlineButtons: btns.length > 0 ? btns : undefined,
              reactions: [],
              readBy: [targetBot.id, currentUser.id],
              createdAt: new Date().toISOString(),
            });
          }, 150);
          return;
        }
      }

      const matchedAuto = (targetBot.botAutoReplies || []).find(
        (ar) => ar.keyword.trim() && lowerText.includes(ar.keyword.trim().toLowerCase())
      );
      if (matchedAuto) {
        setTimeout(() => {
          upsertMessage({
            id: `bot-ar-${Date.now()}`,
            chatId: cid,
            senderId: targetBot.id,
            senderName: targetBot.name,
            kind: 'text',
            text: matchedAuto.reply,
            inlineButtons: targetBot.botButtons?.length ? targetBot.botButtons : undefined,
            reactions: [],
            readBy: [targetBot.id, currentUser.id],
            createdAt: new Date().toISOString(),
          });
        }, 160);
        return;
      }

      if (targetBot.botKind === 'contact' && targetBot.botOwnerId) {
        if (currentUser.id === targetBot.botOwnerId) {
          const replyTargetId = payload.replyTo?.forwardedFromUserId;
          if (replyTargetId) {
            const recipientDmId = `dm-${[replyTargetId, targetBot.id].sort().join('__')}`;
            upsertMessage({
              id: `bot-reply-${Date.now()}`,
              chatId: recipientDmId,
              senderId: targetBot.id,
              senderName: targetBot.name,
              kind: payload.kind,
              text: payload.text,
              mediaUrl: payload.mediaUrl,
              reactions: [],
              readBy: [targetBot.id],
              createdAt: now,
            });
            notify(`تم إرسال الرد عبر @${targetBot.username}`);
          } else {
            notify('للرد على مستخدم، اختر رسالته ثم اضغط «رد»');
          }
        } else {
          const ownerDmId = `dm-${[targetBot.botOwnerId, targetBot.id].sort().join('__')}`;
          upsertMessage({
            id: `bot-fwd-${Date.now()}`,
            chatId: ownerDmId,
            senderId: targetBot.id,
            senderName: targetBot.name,
            kind: payload.kind,
            text: payload.text,
            mediaUrl: payload.mediaUrl,
            forwardedFrom: `${currentUser.name} (@${currentUser.username})`,
            forwardedFromUserId: currentUser.id,
            forwardedFromUserName: currentUser.username,
            reactions: [],
            readBy: [targetBot.id],
            createdAt: now,
          });
          setTimeout(() => {
            upsertMessage({
              id: `bot-ack-${Date.now()}`,
              chatId: cid,
              senderId: targetBot.id,
              senderName: targetBot.name,
              kind: 'text',
              text: 'تم استلام رسالتك وإرسالها إلى صاحب البوت، سيصلك الرد هنا قريباً.',
              reactions: [],
              readBy: [targetBot.id, currentUser.id],
              createdAt: new Date().toISOString(),
            });
          }, 160);
        }
        return;
      }

      const isOwner = currentUser.id === targetBot.botOwnerId;
      const fallbackBtns: InlineBotButton[] = [...(targetBot.botButtons || [])];
      if (isOwner) {
        fallbackBtns.push({
          label: `فتح إعدادات ${targetBot.name}`,
          action: `manage_bot:${targetBot.id}`,
        });
      }
      setTimeout(() => {
        upsertMessage({
          id: `bot-info-${Date.now()}`,
          chatId: cid,
          senderId: targetBot.id,
          senderName: targetBot.name,
          kind: 'text',
          text: isOwner
            ? targetBot.botKind === 'poll'
              ? 'لإنشاء ونشر استطلاع رأي أو تصويت تفاعلي، افتح إعدادات البوت من الزر أدناه.'
              : targetBot.botKind === 'channel'
                ? 'لنشر منشورات تفاعلية بأزرار في قنواتك، افتح إعدادات البوت من الزر أدناه.'
                : 'لم تطابق هذه الرسالة أي كلمة مفتاحية. يمكنك إضافة أو تعديل الردود التلقائية من الإعدادات.'
            : targetBot.bio || `مرحباً بك في @${targetBot.username}`,
          inlineButtons: fallbackBtns.length > 0 ? fallbackBtns : undefined,
          reactions: [],
          readBy: [targetBot.id, currentUser.id],
          createdAt: new Date().toISOString(),
        });
      }, 150);
      return;
    }

    const { dbKind, dbText } = encodeOutgoingForDb(payload);

    const queueEntry: QueuedOutboxItem = {
      id: msgId,
      chatId: cid,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderBadge: currentUser.badge,
      dbKind,
      dbText,
      mediaUrl: payload.mediaUrl,
      stickerId: payload.stickerId,
      stickerEmoji: payload.stickerEmoji,
      stickerLabel: payload.stickerLabel,
      voiceDuration: payload.voiceDuration,
      replyToId: optimistic.replyToId,
      replyToSender: optimistic.replyToSender,
      replyToText: optimistic.replyToText,
      forwardedFrom: payload.forwardedFrom,
      preview,
      createdAt: now,
    };

    const isOfflineNow = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOfflineNow) {
      saveOutboxQueue([...loadOutboxQueue(), queueEntry]);
      return;
    }

    if (mode === 'supabase') {
      const sb = getSupabaseClient();
      if (!sb) {
        saveOutboxQueue([...loadOutboxQueue(), queueEntry]);
        return;
      }
      try {
        const { error } = await sb.from('sg_messages').insert({
          id: msgId,
          chat_id: cid,
          sender_id: currentUser.id,
          sender_name: currentUser.name,
          sender_badge: currentUser.badge,
          kind: dbKind,
          text: dbText,
          media_url: payload.mediaUrl || null,
          sticker_id: payload.stickerId || null,
          sticker_emoji: payload.stickerEmoji || null,
          sticker_label: payload.stickerLabel || null,
          voice_duration: payload.voiceDuration || null,
          reply_to_id: optimistic.replyToId,
          reply_to_sender: optimistic.replyToSender || null,
          reply_to_text: optimistic.replyToText || null,
          forwarded_from: payload.forwardedFrom || null,
          reactions: [],
          read_by: [currentUser.id],
        });
        if (!error) {
          upsertMessage({ ...optimistic, deliveryStatus: 'sent' });
          await sb
            .from('sg_chats')
            .update({
              last_message_text: preview,
              last_message_at: now,
              last_message_sender_id: currentUser.id,
            })
            .eq('id', cid);
        } else {
          saveOutboxQueue([...loadOutboxQueue(), queueEntry]);
        }
      } catch {
        saveOutboxQueue([...loadOutboxQueue(), queueEntry]);
      }
      return;
    }

    try {
      await apiFetch('./api/messages', {
        method: 'POST',
        body: JSON.stringify({
          id: msgId,
          chatId: cid,
          kind: dbKind,
          text: dbText,
          mediaUrl: payload.mediaUrl,
          stickerId: payload.stickerId,
          stickerEmoji: payload.stickerEmoji,
          stickerLabel: payload.stickerLabel,
          voiceDuration: payload.voiceDuration,
          replyToId: optimistic.replyToId,
          replyToSender: optimistic.replyToSender,
          replyToText: optimistic.replyToText,
          forwardedFrom: payload.forwardedFrom,
        }),
      });
      upsertMessage({ ...optimistic, deliveryStatus: 'sent' });
    } catch {
      saveOutboxQueue([...loadOutboxQueue(), queueEntry]);
    }
  };

  flushOutboxRef.current = async () => {
    const queue = loadOutboxQueue();
    if (queue.length === 0) return;
    const remaining: QueuedOutboxItem[] = [];
    for (const item of queue) {
      try {
        if (mode === 'supabase') {
          const sb = getSupabaseClient();
          if (!sb) {
            remaining.push(item);
            continue;
          }
          const { error } = await sb.from('sg_messages').insert({
            id: item.id,
            chat_id: item.chatId,
            sender_id: item.senderId,
            sender_name: item.senderName,
            sender_badge: item.senderBadge,
            kind: item.dbKind,
            text: item.dbText,
            media_url: item.mediaUrl || null,
            sticker_id: item.stickerId || null,
            sticker_emoji: item.stickerEmoji || null,
            sticker_label: item.stickerLabel || null,
            voice_duration: item.voiceDuration || null,
            reply_to_id: item.replyToId || null,
            reply_to_sender: item.replyToSender || null,
            reply_to_text: item.replyToText || null,
            forwarded_from: item.forwardedFrom || null,
            reactions: [],
            read_by: [item.senderId],
          });
          if (!error) {
            setMessages((prev) => ({
              ...prev,
              [item.chatId]: (prev[item.chatId] || []).map((m) =>
                m.id === item.id ? { ...m, deliveryStatus: 'sent' } : m
              ),
            }));
            await sb
              .from('sg_chats')
              .update({
                last_message_text: item.preview,
                last_message_at: item.createdAt,
                last_message_sender_id: item.senderId,
              })
              .eq('id', item.chatId);
          } else {
            remaining.push(item);
          }
        } else {
          await apiFetch('./api/messages', {
            method: 'POST',
            body: JSON.stringify({
              id: item.id,
              chatId: item.chatId,
              kind: item.dbKind,
              text: item.dbText,
              mediaUrl: item.mediaUrl,
              stickerId: item.stickerId,
              stickerEmoji: item.stickerEmoji,
              stickerLabel: item.stickerLabel,
              voiceDuration: item.voiceDuration,
              replyToId: item.replyToId,
              replyToSender: item.replyToSender,
              replyToText: item.replyToText,
              forwardedFrom: item.forwardedFrom,
            }),
          });
          setMessages((prev) => ({
            ...prev,
            [item.chatId]: (prev[item.chatId] || []).map((m) =>
              m.id === item.id ? { ...m, deliveryStatus: 'sent' } : m
            ),
          }));
        }
      } catch {
        remaining.push(item);
      }
    }
    saveOutboxQueue(remaining);
  };

  const handleEditMessage = async (messageId: string, text: string) => {
    if (!activeChatId) return;
    setMessages((prev) => ({
      ...prev,
      [activeChatId]: (prev[activeChatId] || []).map((m) =>
        m.id === messageId ? { ...m, text, isEdited: true } : m
      ),
    }));
    if (mode === 'supabase') {
      await getSupabaseClient()
        ?.from('sg_messages')
        .update({ text, is_edited: true })
        .eq('id', messageId);
      return;
    }
    await apiFetch(`./api/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ text }),
    }).catch(() => {});
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!activeChatId) return;
    const targetChatObj = chats.find((c) => c.id === activeChatId);
    const removed = (messages[activeChatId] || []).find((m) => m.id === messageId);
    setMessages((prev) => ({
      ...prev,
      [activeChatId]: (prev[activeChatId] || []).filter((m) => m.id !== messageId),
    }));
    if (targetChatObj?.type === 'channel' && currentUser) {
      appendChannelLog({
        chatId: activeChatId,
        actorId: currentUser.id,
        actorName: currentUser.name,
        action: 'delete',
        summary: `حذف منشوراً: ${(removed?.text || 'وسائط').slice(0, 50)}`,
      });
      setChannelLogsTick((v) => v + 1);
    }
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_messages').delete().eq('id', messageId);
      return;
    }
    await apiFetch(`./api/messages/${messageId}`, { method: 'DELETE' }).catch(() => {});
  };

  const handleDeleteMultipleMessages = async (messageIds: string[]) => {
    if (!activeChatId || messageIds.length === 0) return;
    const set = new Set(messageIds);
    setMessages((prev) => ({
      ...prev,
      [activeChatId]: (prev[activeChatId] || []).filter((m) => !set.has(m.id)),
    }));
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_messages').delete().in('id', messageIds);
    } else {
      await Promise.all(
        messageIds.map((id) =>
          apiFetch(`./api/messages/${id}`, { method: 'DELETE' }).catch(() => {})
        )
      );
    }
    notify(`تم حذف ${messageIds.length} رسالة`);
  };

  const handleReactMessage = async (messageId: string, emoji: string) => {
    if (!activeChatId || !currentUser) return;
    let nextReactions: SGMessage['reactions'] = [];
    setMessages((prev) => {
      const list = prev[activeChatId] || [];
      return {
        ...prev,
        [activeChatId]: list.map((m) => {
          if (m.id !== messageId) return m;
          const copy = m.reactions.map((r) => ({ ...r, userIds: [...r.userIds] }));
          const found = copy.find((r) => r.emoji === emoji);
          if (!found) copy.push({ emoji, userIds: [currentUser.id] });
          else if (found.userIds.includes(currentUser.id)) {
            found.userIds = found.userIds.filter((id) => id !== currentUser.id);
          } else {
            found.userIds.push(currentUser.id);
          }
          nextReactions = copy.filter((r) => r.userIds.length > 0);
          return { ...m, reactions: nextReactions };
        }),
      };
    });
    if (mode === 'supabase') {
      await getSupabaseClient()
        ?.from('sg_messages')
        .update({ reactions: nextReactions })
        .eq('id', messageId);
      return;
    }
    await apiFetch(`./api/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ toggleReaction: emoji }),
    }).catch(() => {});
  };

  const handlePinMessage = async (messageId: string, pin: boolean) => {
    if (!activeChatId) return;
    setChats((prev) =>
      prev.map((c) =>
        c.id === activeChatId ? { ...c, pinnedMessageId: pin ? messageId : null } : c
      )
    );
    if (mode === 'supabase') {
      await getSupabaseClient()
        ?.from('sg_chats')
        .update({ pinned_message_id: pin ? messageId : null })
        .eq('id', activeChatId);
      return;
    }
    await apiFetch(`./api/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ pin }),
    }).catch(() => {});
  };

  const handleTyping = (isTyping: boolean, activity: 'typing' | 'recording' = 'typing') => {
    if (!activeChatId || !currentUser) return;
    if (isTyping) touchMyPresence(false);
    if (mode === 'supabase') {
      sbChannelRef.current?.send({
        type: 'broadcast',
        event: 'typing',
        payload: {
          chatId: activeChatId,
          userId: currentUser.id,
          userName: currentUser.name,
          isTyping,
          activity,
        },
      });
      return;
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ event: 'typing', payload: { chatId: activeChatId, isTyping, activity } })
      );
    }
  };

  const handleUpdateProfile = async (patch: {
    name?: string;
    username?: string;
    bio?: string;
    birthday?: string;
    avatarGradient?: string;
    avatarUrl?: string;
    profileMusic?: AudioTrack | null;
    wearableGiftIconKey?: SGUser['wearableGiftIconKey'];
    wearableGiftTitle?: SGUser['wearableGiftTitle'];
    profileHeaderAccent?: string | null;
    customBadgeStyle?: SGUser['customBadgeStyle'];
  }) => {
    if (!currentUser) return;
    saveProfileOverride(currentUser.id, patch);
    upsertUser({ ...currentUser, ...patch });

    if (mode === 'supabase') {
      const sb = getSupabaseClient();
      if (!sb) return;
      const { error: rpcError } = await sb.rpc('sg_update_profile', {
        p_user_id: currentUser.id,
        p_name: patch.name ?? null,
        p_username: patch.username ?? null,
        p_bio: patch.bio ?? null,
        p_avatar_url: patch.avatarUrl ?? null,
        p_avatar_gradient: patch.avatarGradient ?? null,
      });
      if (!rpcError) {
        notify('تم حفظ التغييرات ومزامنتها');
        return;
      }
      const msg = rpcError.message.toLowerCase();
      if (
        msg.includes('could not find the function') ||
        msg.includes('does not exist') ||
        msg.includes('permission denied')
      ) {
        notify('تم حفظ التعديلات محلياً — نفّذ تحديث SQL مرة واحدة لمزامنتها لكل الأجهزة');
        return;
      }
      notify(rpcError.message);
      return;
    }

    try {
      const updated = (await apiFetch('./api/profile', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      })) as SGUser;
      upsertUser({ ...updated, birthday: patch.birthday ?? updated.birthday });
      notify('تم حفظ التغييرات بنجاح');
    } catch {
      notify('تم حفظ التغييرات محلياً');
    }
  };

  const handlePublishStory = async (payload: {
    text: string;
    caption?: string;
    bgGradient: string;
    mediaType: 'text' | 'image' | 'video';
    imageUrl?: string;
    videoUrl?: string;
  }) => {
    if (!currentUser) return;
    if (!currentUser.isPremium) {
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      const recentCount = stories.filter(
        (s) => s.userId === currentUser.id && new Date(s.createdAt).getTime() >= cutoff
      ).length;
      if (recentCount >= 2) {
        notify('الحد اليومي للمجاني قصتان فقط — سومرگرام المُميز يتيح قصصاً غير محدودة');
        return;
      }
    }
    const st: SGStory = {
      id: `st-${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userBadge: currentUser.badge,
      avatarUrl: currentUser.avatarUrl,
      avatarGradient: currentUser.avatarGradient,
      text: payload.text,
      caption: payload.caption,
      mediaType: payload.mediaType,
      bgGradient: payload.bgGradient,
      imageUrl: payload.imageUrl,
      videoUrl: payload.videoUrl,
      viewerIds: [currentUser.id],
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
    };
    if (mode === 'supabase') {
      const dbText = payload.mediaType === 'video' ? `[SG_VID] ${st.text || ''}`.trim() : st.text;
      await getSupabaseClient()?.from('sg_stories').insert({
        id: st.id,
        user_id: st.userId,
        user_name: st.userName,
        user_badge: st.userBadge,
        avatar_url: st.avatarUrl || null,
        avatar_gradient: st.avatarGradient,
        text: dbText,
        bg_gradient: st.bgGradient,
        image_url: payload.mediaType === 'video' ? st.videoUrl || null : st.imageUrl || null,
        viewer_ids: st.viewerIds,
        expires_at: st.expiresAt,
      });
      setStories((prev) => [st, ...prev]);
      notify('تم نشر القصة بنجاح');
      return;
    }
    try {
      const created = (await apiFetch('./api/stories', {
        method: 'POST',
        body: JSON.stringify({
          text: st.text,
          bgGradient: st.bgGradient,
          imageUrl: st.imageUrl,
        }),
      })) as SGStory;
      setStories((prev) => [
        { ...created, mediaType: st.mediaType, videoUrl: st.videoUrl, caption: st.caption },
        ...prev,
      ]);
      notify('تم نشر القصة بنجاح');
    } catch {
      setStories((prev) => [st, ...prev]);
    }
  };

  const handleReplyToStory = async (story: SGStory, replyText: string) => {
    await handleStartPrivate(story.userId);
    const pairKey = [currentUser!.id, story.userId].sort().join('__');
    await handleSendMessage(
      { kind: 'text', text: `رد على قصتك ("${story.text.slice(0, 40)}"): ${replyText}` },
      `dm-${pairKey}`
    );
    notify('تم إرسال الرد على القصة');
  };

  const handleAdminUpdateUser = async (
    userId: string,
    patch: {
      badge?: VerificationBadge;
      role?: UserRole;
      isBanned?: boolean;
      addStars?: number;
      grantGift?: { emoji: string; title: string; starsCost: number };
      isPremium?: boolean;
    }
  ) => {
    const target = users.find((u) => u.id === userId);
    if (patch.addStars || patch.grantGift || typeof patch.isPremium === 'boolean') {
      const nextStars = (target?.starsBalance || 0) + (patch.addStars || 0);
      const nextGifts = patch.grantGift
        ? [
            {
              id: `gift-${Date.now()}`,
              emoji: patch.grantGift.emoji,
              title: patch.grantGift.title,
              starsCost: patch.grantGift.starsCost,
              fromUserName: currentUser?.name || 'مطور سومرگرام',
              createdAt: new Date().toISOString(),
            },
            ...(target?.gifts || []),
          ]
        : target?.gifts;
      const localPatch: Partial<SGUser> = {
        starsBalance: nextStars,
        ...(nextGifts ? { gifts: nextGifts } : {}),
        ...(typeof patch.isPremium === 'boolean' ? { isPremium: patch.isPremium } : {}),
      };
      saveProfileOverride(userId, localPatch);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...localPatch } : u)));
      setCurrentUser((cur) => (cur && cur.id === userId ? { ...cur, ...localPatch } : cur));
      void syncUserGiftsToSupabase(userId, {
        starsBalance: nextStars,
        ...(nextGifts ? { gifts: nextGifts } : {}),
        ...(typeof patch.isPremium === 'boolean' ? { isPremium: patch.isPremium } : {}),
      });
      if (!patch.badge && !patch.role && typeof patch.isBanned !== 'boolean') return;
    }

    if (mode === 'supabase') {
      const sb = getSupabaseClient();
      const dbPatch = {
        ...(patch.badge !== undefined ? { badge: patch.badge } : {}),
        ...(patch.role !== undefined ? { role: patch.role } : {}),
        ...(typeof patch.isBanned === 'boolean' ? { isBanned: patch.isBanned } : {}),
      };
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...dbPatch } : u)));
      const { error } = await sb!.rpc('sg_admin_update_user', {
        p_target_id: userId,
        p_badge: patch.badge ?? null,
        p_role: patch.role ?? null,
        p_is_banned: typeof patch.isBanned === 'boolean' ? patch.isBanned : null,
      });
      if (error) {
        notify('تم التحديث محلياً — نفّذ دالة sg_admin_update_user في Supabase للمزامنة الكاملة');
      }
      return;
    }
    const u = (await apiFetch(`./api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })) as SGUser;
    upsertUser(u);
  };

  const handleAdminUpdateChat = async (
    chatId: string,
    patch: { badge?: VerificationBadge; title?: string }
  ) => {
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_chats').update(patch).eq('id', chatId);
      setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, ...patch } : c)));
      return;
    }
    const c = (await apiFetch(`./api/admin/chats/${chatId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })) as SGChat;
    upsertChat(c);
  };

  const handleAddSticker = async (stk: Omit<SGSticker, 'id'>) => {
    const created: SGSticker = {
      ...stk,
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setCustomStickers((prev) => [...prev, created]);
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_stickers').insert({
        id: created.id,
        pack_id: created.packId,
        pack_name: created.packName,
        emoji: created.emoji,
        label: created.label,
        image_url: created.imageUrl || null,
        bg_color: created.bgColor || '#007aff',
      });
      return;
    }
    await apiFetch('./api/admin/stickers', {
      method: 'POST',
      body: JSON.stringify(stk),
    }).catch(() => {});
  };

  const handleCreateStickerPack = async (packName: string, images: string[]) => {
    const packId = `pack-${Date.now()}`;
    const items: SGSticker[] = images.map((url, idx) => ({
      id: `stk-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      packId,
      packName,
      emoji: '🔥',
      label: '',
      imageUrl: url,
      bgColor: '#007aff',
    }));
    setCustomStickers((prev) => [...prev, ...items]);
    if (mode === 'supabase') {
      const sb = getSupabaseClient();
      if (sb) {
        await sb.from('sg_stickers').insert(
          items.map((it) => ({
            id: it.id,
            pack_id: it.packId,
            pack_name: it.packName,
            emoji: it.emoji,
            label: it.label,
            image_url: it.imageUrl || null,
            bg_color: it.bgColor || '#007aff',
          }))
        );
      }
    }
  };

  const handleAddStickerToPack = async (packId: string, packName: string, imageUrl: string) => {
    await handleAddSticker({
      packId,
      packName,
      emoji: '🔥',
      label: '',
      imageUrl,
      bgColor: '#007aff',
    });
  };

  const handleDeleteSticker = async (id: string) => {
    setCustomStickers((prev) => prev.filter((s) => s.id !== id));
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_stickers').delete().eq('id', id);
      return;
    }
    await apiFetch(`./api/admin/stickers/${id}`, { method: 'DELETE' }).catch(() => {});
  };

  const handleDeleteStickerPack = async (packId: string) => {
    setCustomStickers((prev) => prev.filter((s) => s.packId !== packId));
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_stickers').delete().eq('pack_id', packId);
    }
    notify('تم حذف حزمة الملصقات');
  };

  const handleSaveStickerPack = async (packId: string, packName: string, items: SGSticker[]) => {
    if (!items.length) return;
    let addedItems: SGSticker[] = [];
    setCustomStickers((prev) => {
      const existingIds = new Set(prev.map((s) => s.id));
      const hasPack = prev.some((s) => s.packId === packId);
      if (hasPack) return prev;
      addedItems = items
        .filter((it) => !existingIds.has(it.id))
        .map((it) => ({ ...it, packId, packName }));
      return addedItems.length > 0 ? [...prev, ...addedItems] : prev;
    });
    if (mode === 'supabase' && addedItems.length > 0) {
      await getSupabaseClient()?.from('sg_stickers').upsert(
        addedItems.map((it) => ({
          id: it.id,
          pack_id: it.packId,
          pack_name: it.packName,
          emoji: it.emoji,
          label: it.label,
          image_url: it.imageUrl || null,
          bg_color: it.bgColor || '#007aff',
        }))
      );
    }
  };

  const handlePinProfileMusic = useCallback(
    (track: AudioTrack) => {
      if (!currentUser) return;
      saveProfileOverride(currentUser.id, { profileMusic: track });
      upsertUser({ ...currentUser, profileMusic: track });
      notify(`تم تثبيت «${track.title}» في ملفك الشخصي`);
    },
    [currentUser, upsertUser, notify]
  );

  const handleAskSupport = useCallback(() => {
    void handleStartPrivate(SUPPORT_BOT_ID);
  }, [handleStartPrivate]);

  const handleReplySupport = useCallback(
    async (ticket: SupportInboxItem, replyText: string) => {
      const entry = appendSupportInbox({
        userId: ticket.userId,
        userName: SUPPORT_BOT_USER.name,
        userUsername: SUPPORT_BOT_USER.username,
        chatId: ticket.chatId,
        text: replyText,
        fromOwner: true,
      });
      setSupportInbox((prev) => [...prev, entry]);
      const nowIso = new Date().toISOString();
      upsertMessage({
        id: `sup-owner-${Date.now()}`,
        chatId: ticket.chatId,
        senderId: SUPPORT_BOT_ID,
        senderName: SUPPORT_BOT_USER.name,
        senderBadge: SUPPORT_BOT_USER.badge,
        kind: 'text',
        text: replyText,
        reactions: [],
        readBy: [SUPPORT_BOT_ID],
        createdAt: nowIso,
      });
      setChats((prev) =>
        prev.map((c) =>
          c.id === ticket.chatId
            ? {
                ...c,
                lastMessageText: replyText.slice(0, 72),
                lastMessageAt: nowIso,
                lastMessageSenderId: SUPPORT_BOT_ID,
              }
            : c
        )
      );
    },
    [upsertMessage]
  );

  const handleSendGift = useCallback(
    async (targetUserId: string, gift: GiftCatalogItem, note: string): Promise<boolean> => {
      if (!currentUser) return false;
      const myBal = currentUser.starsBalance || 0;
      if (myBal < gift.starsCost) {
        notify(`رصيدك غير كافٍ — تحتاج ${gift.starsCost} نجمة`);
        return false;
      }
      const targetUser = users.find((u) => u.id === targetUserId);
      if (!targetUser) return false;

      const nextMyBal = myBal - gift.starsCost;
      saveProfileOverride(currentUser.id, { starsBalance: nextMyBal });
      upsertUser({ ...currentUser, starsBalance: nextMyBal });

      const serialNumber =
        gift.rarity === 'rare' || gift.rarity === 'upgraded'
          ? generateGiftSerial(gift.serialPrefix || 'SG')
          : undefined;
      const nowIso = new Date().toISOString();
      const newGift: UserGift = {
        id: `gf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        giftId: gift.id,
        iconKey: gift.iconKey,
        emoji: gift.emoji,
        title: gift.title,
        starsCost: gift.starsCost,
        rarity: gift.rarity,
        serialNumber,
        pattern: gift.pattern,
        backdropGradient: gift.gradient,
        customImageUrl: gift.customImageUrl,
        customEmoji: gift.customEmoji,
        fromUserId: currentUser.id,
        fromUserName: currentUser.name,
        note: note || undefined,
        showOnProfile: true,
        createdAt: nowIso,
      };
      if (gift.isCustom && typeof gift.stockLimit === 'number') {
        const nextCustom = incrementCustomGiftStockSold(gift.id);
        setCustomGifts(nextCustom);
      }
      const nextTargetGifts = [newGift, ...(targetUser.gifts || [])];
      saveProfileOverride(targetUser.id, { gifts: nextTargetGifts });
      upsertUser({ ...targetUser, gifts: nextTargetGifts });

      const pairKey = [currentUser.id, targetUser.id].sort().join('__');
      const dmId = `dm-${pairKey}`;
      upsertMessage({
        id: `giftmsg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        chatId: dmId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderBadge: currentUser.badge,
        kind: 'text',
        text: note || `أرسل لك هدية «${gift.title}»`,
        giftCard: {
          giftId: newGift.id,
          iconKey: gift.iconKey,
          title: gift.title,
          starsCost: gift.starsCost,
          rarity: gift.rarity,
          serialNumber,
          backdropGradient: gift.gradient,
          customImageUrl: gift.customImageUrl,
          customEmoji: gift.customEmoji,
          kind: 'gift',
          note: note || undefined,
        },
        reactions: [],
        readBy: [currentUser.id],
        deliveryStatus: 'sent',
        createdAt: nowIso,
      });
      setChats((prev) =>
        prev.map((c) =>
          c.id === dmId
            ? {
                ...c,
                lastMessageText: `هدية: ${gift.title}`,
                lastMessageAt: nowIso,
                lastMessageSenderId: currentUser.id,
              }
            : c
        )
      );

      void syncUserGiftsToSupabase(currentUser.id, { starsBalance: nextMyBal });
      void syncUserGiftsToSupabase(targetUser.id, { gifts: nextTargetGifts });
      notify(`تم إرسال «${gift.title}» إلى ${targetUser.name}`);
      return true;
    },
    [currentUser, users, upsertUser, upsertMessage, syncUserGiftsToSupabase, notify]
  );

  const handleSendChannelGift = useCallback(
    async (chatId: string, gift: GiftCatalogItem, note: string): Promise<boolean> => {
      if (!currentUser) return false;
      const myBal = currentUser.starsBalance || 0;
      if (myBal < gift.starsCost) {
        notify(`رصيدك غير كافٍ — تحتاج ${gift.starsCost} نجمة`);
        return false;
      }
      const targetChat = chats.find((c) => c.id === chatId);
      if (!targetChat) return false;

      const nextMyBal = myBal - gift.starsCost;
      saveProfileOverride(currentUser.id, { starsBalance: nextMyBal });
      upsertUser({ ...currentUser, starsBalance: nextMyBal });

      const serialNumber =
        gift.rarity === 'rare' || gift.rarity === 'upgraded'
          ? generateGiftSerial(gift.serialPrefix || 'CH')
          : undefined;
      const nowIso = new Date().toISOString();
      const newGift: UserGift = {
        id: `cgf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        giftId: gift.id,
        iconKey: gift.iconKey,
        emoji: gift.emoji,
        title: gift.title,
        starsCost: gift.starsCost,
        rarity: gift.rarity,
        serialNumber,
        pattern: gift.pattern,
        backdropGradient: gift.gradient,
        customImageUrl: gift.customImageUrl,
        customEmoji: gift.customEmoji,
        fromUserId: currentUser.id,
        fromUserName: currentUser.name,
        note: note || undefined,
        showOnProfile: true,
        createdAt: nowIso,
      };
      if (gift.isCustom && typeof gift.stockLimit === 'number') {
        const nextCustom = incrementCustomGiftStockSold(gift.id);
        setCustomGifts(nextCustom);
      }
      const nextGifts = [newGift, ...(targetChat.gifts || [])];
      saveChannelGiftMeta(chatId, { gifts: nextGifts });
      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                gifts: nextGifts,
                lastMessageText: `هدية للقناة: ${gift.title}`,
                lastMessageAt: nowIso,
              }
            : c
        )
      );
      upsertMessage({
        id: `cgiftmsg-${Date.now()}`,
        chatId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderBadge: currentUser.badge,
        kind: 'text',
        text: note || `هدية من ${currentUser.name}`,
        giftCard: {
          giftId: newGift.id,
          iconKey: gift.iconKey,
          title: gift.title,
          starsCost: gift.starsCost,
          rarity: gift.rarity,
          serialNumber,
          backdropGradient: gift.gradient,
          customImageUrl: gift.customImageUrl,
          customEmoji: gift.customEmoji,
          kind: 'gift',
          note: note || undefined,
        },
        reactions: [],
        readBy: [currentUser.id],
        deliveryStatus: 'sent',
        createdAt: nowIso,
      });
      void syncUserGiftsToSupabase(currentUser.id, { starsBalance: nextMyBal });
      notify(`تم إرسال «${gift.title}» إلى قناة ${targetChat.title}`);
      return true;
    },
    [currentUser, chats, upsertUser, upsertMessage, syncUserGiftsToSupabase, notify]
  );

  const handleBoostChannel = useCallback(
    async (chatId: string): Promise<boolean> => {
      if (!currentUser) return false;
      if (!currentUser.isPremium) {
        notify('تعزيز القنوات ميزة حصرية لمشتركي سومرگرام المُميز');
        return false;
      }
      const BOOST_COST = 0;
      const targetChat = chats.find((c) => c.id === chatId);
      if (!targetChat) return false;

      const nextCount = (targetChat.boostCount || 0) + 1;
      const nextLevel = Math.floor(nextCount / 3) + 1;
      const nowIso = new Date().toISOString();
      saveChannelGiftMeta(chatId, { boostCount: nextCount, boostLevel: nextLevel });
      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                boostCount: nextCount,
                boostLevel: nextLevel,
                lastMessageAt: nowIso,
              }
            : c
        )
      );
      upsertMessage({
        id: `boost-${Date.now()}`,
        chatId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderBadge: currentUser.badge,
        kind: 'text',
        text: `تم تعزيز القناة إلى المستوى ${nextLevel}`,
        giftCard: {
          title: `تعزيز القناة · المستوى ${nextLevel}`,
          starsCost: BOOST_COST,
          kind: 'boost',
          note: `${currentUser.name} عزّز القناة (${nextCount} تعزيز)`,
        },
        reactions: [],
        readBy: [currentUser.id],
        deliveryStatus: 'sent',
        createdAt: nowIso,
      });
      notify(`تم تعزيز القناة بنجاح · المستوى ${nextLevel}`);
      return true;
    },
    [currentUser, chats, upsertMessage, notify]
  );

  const handleWearGift = useCallback(
    async (giftId: string) => {
      if (!currentUser) return;
      if (!currentUser.isPremium) {
        notify('ارتداء الهدايا كشارة بجانب الاسم ميزة حصرية لسومرگرام المُميز');
        return;
      }
      const targetGift = (currentUser.gifts || []).find((g) => g.id === giftId);
      if (!targetGift) return;
      const turningOff = Boolean(targetGift.isWorn);
      const nextGifts = (currentUser.gifts || []).map((g) => ({
        ...g,
        isWorn: turningOff ? false : g.id === giftId,
      }));
      const patch: ProfileOverride = {
        gifts: nextGifts,
        wearableGiftIconKey: turningOff ? null : targetGift.iconKey || 'crown',
        wearableGiftTitle: turningOff ? null : targetGift.title,
      };
      saveProfileOverride(currentUser.id, patch);
      upsertUser({ ...currentUser, ...patch });
      void syncUserGiftsToSupabase(currentUser.id, patch);
      notify(
        turningOff
          ? 'تمت إزالة الشارة من بجانب اسمك'
          : `تم ارتداء «${targetGift.title}» كشارة بجانب اسمك`
      );
    },
    [currentUser, upsertUser, syncUserGiftsToSupabase, notify]
  );

  const handleConvertGiftToStars = useCallback(
    async (giftId: string) => {
      if (!currentUser) return;
      const targetGift = (currentUser.gifts || []).find((g) => g.id === giftId);
      if (!targetGift) return;
      const nextGifts = (currentUser.gifts || []).filter((g) => g.id !== giftId);
      const nextBal = (currentUser.starsBalance || 0) + targetGift.starsCost;
      const patch: ProfileOverride = {
        gifts: nextGifts,
        starsBalance: nextBal,
        ...(targetGift.isWorn ? { wearableGiftIconKey: null, wearableGiftTitle: null } : {}),
      };
      saveProfileOverride(currentUser.id, patch);
      upsertUser({ ...currentUser, ...patch });
      void syncUserGiftsToSupabase(currentUser.id, patch);
      notify(`تم تحويل الهدية إلى ${targetGift.starsCost} نجمة`);
    },
    [currentUser, upsertUser, syncUserGiftsToSupabase, notify]
  );

  const handleToggleGiftDisplay = useCallback(
    async (giftId: string) => {
      if (!currentUser) return;
      const nextGifts = (currentUser.gifts || []).map((g) =>
        g.id === giftId ? { ...g, showOnProfile: g.showOnProfile === false } : g
      );
      saveProfileOverride(currentUser.id, { gifts: nextGifts });
      upsertUser({ ...currentUser, gifts: nextGifts });
      void syncUserGiftsToSupabase(currentUser.id, { gifts: nextGifts });
      notify('تم تحديث عرض الهدية في ملفك الشخصي');
    },
    [currentUser, upsertUser, syncUserGiftsToSupabase, notify]
  );

  const handleUpgradeGift = useCallback(
    async (giftId: string) => {
      if (!currentUser) return;
      const list = currentUser.gifts || [];
      const target = list.find((g) => g.id === giftId);
      if (!target || target.rarity === 'upgraded') return;
      const serial =
        target.serialNumber || `#${String(list.indexOf(target) + 1).padStart(3, '0')}`;
      const nextGifts = list.map((g) =>
        g.id === giftId ? { ...g, rarity: 'upgraded' as const, serialNumber: serial } : g
      );
      saveProfileOverride(currentUser.id, { gifts: nextGifts });
      upsertUser({ ...currentUser, gifts: nextGifts });
      void syncUserGiftsToSupabase(currentUser.id, { gifts: nextGifts });
      notify(`تمت ترقية «${target.title}» إلى إصدار هولوغرافي نادر ${serial}`);
    },
    [currentUser, upsertUser, syncUserGiftsToSupabase, notify]
  );

  const handleListGiftOnMarket = useCallback(
    async (gift: UserGift, currency: MarketCurrency, price: number) => {
      if (!currentUser) return;
      const cleanPrice = Number(price);
      if (!Number.isFinite(cleanPrice) || cleanPrice <= 0) {
        notify('يرجى إدخال سعر صحيح');
        return;
      }
      const listing: GiftMarketListing = {
        id: `mkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        gift: { ...gift, isWorn: false },
        sellerId: currentUser.id,
        sellerName: currentUser.name,
        sellerHandle: currentUser.username,
        currency,
        priceStars: currency === 'stars' ? Math.round(cleanPrice) : 0,
        priceTon: currency === 'ton' ? Number(cleanPrice.toFixed(2)) : 0,
        createdAt: Date.now(),
      };
      const nextListings = await createMarketListing(listing);
      setMarketListings(nextListings);
      const nextGifts = (currentUser.gifts || []).filter((g) => g.id !== gift.id);
      const patch: ProfileOverride = {
        gifts: nextGifts,
        ...(gift.isWorn ? { wearableGiftIconKey: null, wearableGiftTitle: null } : {}),
      };
      saveProfileOverride(currentUser.id, patch);
      upsertUser({ ...currentUser, ...patch });
      void syncUserGiftsToSupabase(currentUser.id, patch);
      notify(`تم عرض «${gift.title}» للبيع في سوق الهدايا`);
    },
    [currentUser, upsertUser, syncUserGiftsToSupabase, notify]
  );

  const handleCancelMarketListing = useCallback(
    async (listingId: string) => {
      if (!currentUser) return;
      const listing = marketListings.find((l) => l.id === listingId);
      if (!listing) return;
      const nextListings = await removeMarketListing(listingId);
      setMarketListings(nextListings);
      if (listing.sellerId === currentUser.id) {
        const nextGifts = [listing.gift, ...(currentUser.gifts || [])];
        saveProfileOverride(currentUser.id, { gifts: nextGifts });
        upsertUser({ ...currentUser, gifts: nextGifts });
        void syncUserGiftsToSupabase(currentUser.id, { gifts: nextGifts });
      }
      notify('تم إلغاء العرض واسترجاع الهدية');
    },
    [currentUser, marketListings, upsertUser, syncUserGiftsToSupabase, notify]
  );

  const handleBuyMarketGift = useCallback(
    async (listing: GiftMarketListing): Promise<boolean> => {
      if (!currentUser) return false;
      if (listing.sellerId === currentUser.id) return false;
      if (listing.currency === 'ton') {
        notify(`لشراء هذه الهدية بـ ${listing.priceTon} TON أرسل طلباً من صفحة نجوم سومرگرام`);
        return false;
      }
      const myBal = currentUser.starsBalance || 0;
      if (myBal < listing.priceStars) {
        notify(`رصيدك غير كافٍ — تحتاج ${listing.priceStars} نجمة`);
        return false;
      }
      const nextMyBal = myBal - listing.priceStars;
      const transferredGift: UserGift = {
        ...listing.gift,
        fromUserId: listing.sellerId,
        fromUserName: listing.sellerName,
        isWorn: false,
        showOnProfile: true,
        createdAt: new Date().toISOString(),
      };
      const nextMyGifts = [transferredGift, ...(currentUser.gifts || [])];
      saveProfileOverride(currentUser.id, { starsBalance: nextMyBal, gifts: nextMyGifts });
      upsertUser({ ...currentUser, starsBalance: nextMyBal, gifts: nextMyGifts });
      void syncUserGiftsToSupabase(currentUser.id, { starsBalance: nextMyBal, gifts: nextMyGifts });

      const seller = users.find((u) => u.id === listing.sellerId);
      const nextSellerBal = (seller?.starsBalance || 0) + listing.priceStars;
      if (seller) {
        saveProfileOverride(seller.id, { starsBalance: nextSellerBal });
        upsertUser({ ...seller, starsBalance: nextSellerBal });
        void syncUserGiftsToSupabase(seller.id, { starsBalance: nextSellerBal });
      }

      const nextListings = await removeMarketListing(listing.id);
      setMarketListings(nextListings);
      notify(`تم شراء «${listing.gift.title}» من سوق الهدايا وإضافتها لملفك`);
      return true;
    },
    [currentUser, users, upsertUser, syncUserGiftsToSupabase, notify]
  );

  const handleReactStory = useCallback(
    (storyId: string, emoji: string) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      setStories((prev) =>
        prev.map((st) => {
          if (st.id !== storyId) return st;
          const copy = (st.reactions || []).map((r) => ({ ...r, userIds: [...r.userIds] }));
          const found = copy.find((r) => r.emoji === emoji);
          let activeEmoji: string | undefined = emoji;
          if (!found) copy.push({ emoji, userIds: [currentUser.id] });
          else if (found.userIds.includes(currentUser.id)) {
            found.userIds = found.userIds.filter((id) => id !== currentUser.id);
            activeEmoji = undefined;
          } else {
            found.userIds.push(currentUser.id);
          }
          const nextReactions = copy.filter((r) => r.userIds.length > 0);
          const nextViewerMeta = {
            ...(st.viewerMeta || {}),
            [currentUser.id]: {
              viewedAt: st.viewerMeta?.[currentUser.id]?.viewedAt || nowIso,
              reaction: activeEmoji,
            },
          };
          saveStoryMeta(storyId, { reactions: nextReactions, viewerMeta: nextViewerMeta });
          return { ...st, reactions: nextReactions, viewerMeta: nextViewerMeta };
        })
      );
    },
    [currentUser]
  );

  const handleTogglePinStory = useCallback(
    (storyId: string) => {
      setStories((prev) =>
        prev.map((st) => {
          if (st.id !== storyId) return st;
          const nextPinned = !st.isPinned;
          saveStoryMeta(storyId, {
            isPinned: nextPinned,
            isArchived: nextPinned ? true : st.isArchived,
          });
          notify(nextPinned ? 'تم تثبيت القصة في ملفك الشخصي' : 'تم إلغاء تثبيت القصة');
          return { ...st, isPinned: nextPinned, isArchived: nextPinned ? true : st.isArchived };
        })
      );
    },
    [notify]
  );

  const handleToggleArchiveStory = useCallback(
    (storyId: string) => {
      setStories((prev) =>
        prev.map((st) => {
          if (st.id !== storyId) return st;
          const nextArchived = !st.isArchived;
          saveStoryMeta(storyId, { isArchived: nextArchived });
          notify(nextArchived ? 'تم حفظ القصة في الأرشيف' : 'تمت إزالة القصة من الأرشيف');
          return { ...st, isArchived: nextArchived };
        })
      );
    },
    [notify]
  );

  const handleDeleteStory = useCallback(
    async (storyId: string) => {
      setStories((prev) => prev.filter((st) => st.id !== storyId));
      setActiveStoryIndex(null);
      if (mode === 'supabase') {
        await getSupabaseClient()?.from('sg_stories').delete().eq('id', storyId);
      }
      notify('تم حذف القصة نهائياً');
    },
    [mode, notify]
  );

  const handleOpenStoryByObj = useCallback(
    (st: SGStory) => {
      const idx = stories.findIndex((x) => x.id === st.id);
      if (idx !== -1) setActiveStoryIndex(idx);
    },
    [stories]
  );

  const handleBroadcast = async (text: string) => {
    if (mode === 'supabase') {
      await handleSendMessage({ kind: 'text', text }, 'channel-sumergram');
      return;
    }
    await apiFetch('./api/admin/broadcast', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  };

  const handleUpdateSettings = async (patch: Partial<SGAppSettings>) => {
    if (mode === 'supabase') {
      await getSupabaseClient()
        ?.from('sg_app_settings')
        .update({
          allow_registration: patch.allowRegistration,
          welcome_notice: patch.welcomeNotice,
          maintenance_mode: patch.maintenanceMode,
        })
        .eq('id', 1);
      setSettings((s) => ({ ...s, ...patch }));
      return;
    }
    const updated = (await apiFetch('./api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })) as SGAppSettings;
    setSettings(updated);
  };

  const handleResolveReport = async (id: string, status: 'open' | 'resolved') => {
    if (mode === 'supabase') {
      await getSupabaseClient()?.from('sg_reports').update({ status }).eq('id', id);
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      return;
    }
    await apiFetch(`./api/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  };

  const allStickers = useMemo(() => [...DEFAULT_STICKERS, ...customStickers], [customStickers]);

  const effectiveUsers = useMemo(() => {
    const map = new Map<string, SGUser>();
    map.set(BOTMAKER_USER.id, BOTMAKER_USER);
    map.set(SUPPORT_BOT_USER.id, SUPPORT_BOT_USER);
    map.set(GIFTS_BOT_USER.id, GIFTS_BOT_USER);
    userBots.forEach((b) => map.set(b.id, b));
    users.forEach((u) => map.set(u.id, u));
    return Array.from(map.values());
  }, [users, userBots]);

  const handleSaveCustomGift = useCallback(async (gift: CustomGiftRecord) => {
    const next = await saveCustomGift(gift);
    setCustomGifts(next);
  }, []);

  const handleDeleteCustomGift = useCallback(async (giftId: string) => {
    const next = await deleteCustomGift(giftId);
    setCustomGifts(next);
  }, []);

  const handleSendSpecialGiftViaBot = useCallback(
    async (targetUserId: string, gift: GiftCatalogItem, note: string) => {
      const targetUser = users.find((u) => u.id === targetUserId);
      if (!targetUser) return;
      const serialNumber = generateGiftSerial(gift.serialPrefix || 'VIP');
      const nowIso = new Date().toISOString();
      const newGift: UserGift = {
        id: `bgf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        giftId: gift.id,
        iconKey: gift.iconKey,
        emoji: gift.emoji,
        title: gift.title,
        starsCost: gift.starsCost,
        rarity: gift.rarity,
        serialNumber,
        pattern: gift.pattern,
        backdropGradient: gift.gradient,
        customImageUrl: gift.customImageUrl,
        customEmoji: gift.customEmoji,
        fromUserId: GIFTS_BOT_ID,
        fromUserName: GIFTS_BOT_USER.name,
        note: note || 'إصدار خاص من إدارة سومرگرام',
        showOnProfile: true,
        createdAt: nowIso,
      };
      const nextGifts = [newGift, ...(targetUser.gifts || [])];
      saveProfileOverride(targetUser.id, { gifts: nextGifts });
      upsertUser({ ...targetUser, gifts: nextGifts });
      void syncUserGiftsToSupabase(targetUser.id, { gifts: nextGifts });
      if (gift.isCustom && typeof gift.stockLimit === 'number') {
        setCustomGifts(incrementCustomGiftStockSold(gift.id));
      }
      const pairKey = [targetUser.id, GIFTS_BOT_ID].sort().join('__');
      const dmId = `dm-${pairKey}`;
      upsertMessage({
        id: `botgiftmsg-${Date.now()}`,
        chatId: dmId,
        senderId: GIFTS_BOT_ID,
        senderName: GIFTS_BOT_USER.name,
        senderBadge: GIFTS_BOT_USER.badge,
        kind: 'text',
        text: note || `مبروك! حصلت على إصدار خاص: ${gift.title}`,
        giftCard: {
          giftId: newGift.id,
          iconKey: gift.iconKey,
          title: gift.title,
          starsCost: gift.starsCost,
          rarity: gift.rarity,
          serialNumber,
          backdropGradient: gift.gradient,
          customImageUrl: gift.customImageUrl,
          customEmoji: gift.customEmoji,
          kind: 'gift',
          note: note || undefined,
        },
        reactions: [],
        readBy: [GIFTS_BOT_ID],
        createdAt: nowIso,
      });
      notify(`تم إرسال «${gift.title}» إلى ${targetUser.name} عبر @SumerGiftsBot`);
    },
    [users, upsertUser, upsertMessage, syncUserGiftsToSupabase, notify]
  );

  const handleUpdateTonWallet = useCallback(async (address: string) => {
    saveTonOwnerWallet(address);
    setTonWalletAddress(address);
  }, []);

  const handleSubmitTonOrder = useCallback(
    async (payload: {
      type: TonOrderType;
      packageId: string;
      packageLabel: string;
      tonAmount: number;
      starsAmount?: number;
      premiumMonths?: number;
      txHashOrNote: string;
    }) => {
      if (!currentUser) return;
      const order: TonPaymentOrder = {
        id: `ton-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: currentUser.id,
        userName: currentUser.name,
        userHandle: currentUser.username,
        type: payload.type,
        packageId: payload.packageId,
        packageLabel: payload.packageLabel,
        tonAmount: payload.tonAmount,
        starsAmount: payload.starsAmount,
        premiumMonths: payload.premiumMonths,
        memo: `SG-${currentUser.username}-${payload.packageId}`,
        txHashOrNote: payload.txHashOrNote,
        status: 'pending',
        createdAt: Date.now(),
      };
      const next = appendTonOrder(order);
      setTonOrders(next);
      notify('تم إرسال طلب التحويل للمراجعة — سيتم التفعيل فور التأكيد');
    },
    [currentUser, notify]
  );

  const handleResolveTonOrder = useCallback(
    async (orderId: string, status: 'approved' | 'rejected') => {
      const { orders: next, updated } = updateTonOrderStatus(orderId, status);
      setTonOrders(next);
      if (status === 'approved' && updated) {
        const targetUser = users.find((u) => u.id === updated.userId);
        if (targetUser) {
          if (updated.type === 'stars' && updated.starsAmount) {
            const nextStars = (targetUser.starsBalance || 0) + updated.starsAmount;
            saveProfileOverride(targetUser.id, { starsBalance: nextStars });
            upsertUser({ ...targetUser, starsBalance: nextStars });
            void syncUserGiftsToSupabase(targetUser.id, { starsBalance: nextStars });
          } else if (updated.type === 'premium') {
            saveProfileOverride(targetUser.id, { isPremium: true });
            upsertUser({ ...targetUser, isPremium: true });
            void syncUserGiftsToSupabase(targetUser.id, { isPremium: true });
          }
        }
      }
    },
    [users, upsertUser, syncUserGiftsToSupabase]
  );

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) || null,
    [chats, activeChatId]
  );

  const inspectedUser = useMemo(() => {
    if (!activeChat || activeChat.type !== 'private') return null;
    const oid = activeChat.memberIds.find((id) => id !== currentUser?.id) || activeChat.memberIds[0];
    return effectiveUsers.find((u) => u.id === oid) || null;
  }, [activeChat, effectiveUsers, currentUser?.id]);

  const canManageActiveChannel = useMemo(() => {
    if (
      !activeChat ||
      (activeChat.type !== 'channel' && activeChat.type !== 'group') ||
      !currentUser
    ) {
      return false;
    }
    return (
      activeChat.ownerId === currentUser.id ||
      activeChat.adminIds.includes(currentUser.id) ||
      currentUser.role === 'developer'
    );
  }, [activeChat, currentUser]);

  const activeChannelLogs = useMemo(
    () =>
      activeChat && (activeChat.type === 'channel' || activeChat.type === 'group')
        ? loadChannelLogs(activeChat.id)
        : [],
    [activeChat?.id, activeChat?.type, channelLogsTick]
  );

  const hydratedStories = useMemo(() => {
    const meta = loadStoryMeta();
    const allowedStories = !currentUser
      ? []
      : stories.filter(
          (s) =>
            s.userId === currentUser.id ||
            Boolean(contactAliases[s.userId]) ||
            chats.some(
              (c) =>
                c.memberIds.includes(s.userId) &&
                (c.type !== 'private' || Boolean(c.lastMessageText))
            )
        );
    return allowedStories.map((st) => {
      const m = meta[st.id];
      if (!m) return st;
      return {
        ...st,
        isPinned: m.isPinned ?? st.isPinned,
        isArchived: m.isArchived ?? st.isArchived,
        reactions: m.reactions ?? st.reactions,
        viewerMeta: m.viewerMeta ?? st.viewerMeta,
      };
    });
  }, [stories, currentUser, contactAliases, chats]);

  const visibleChatsFiltered = useMemo(
    () =>
      chats.filter((c) => {
        if (currentUser && !c.memberIds.includes(currentUser.id) && c.ownerId !== currentUser.id)
          return false;
        if (c.type !== 'private') return true;
        const oid = c.memberIds.find((id) => id !== currentUser?.id);
        return !oid || !privacy.blockedUserIds.includes(oid);
      }),
    [chats, currentUser?.id, privacy.blockedUserIds]
  );

  const unreadTotal = useMemo(
    () =>
      visibleChatsFiltered
        .filter((c) => !c.isArchived && !c.isMuted)
        .reduce((acc, c) => acc + (c.unreadCount || 0), 0),
    [visibleChatsFiltered]
  );

  const myMessagesAll = useMemo(() => {
    if (!currentUser) return [];
    const list: SGMessage[] = [];
    Object.values(messages).forEach((arr) => {
      arr.forEach((m) => {
        if (m.senderId === currentUser.id) list.push(m);
      });
    });
    return list;
  }, [messages, currentUser?.id]);

  if (isLocked && privacy.passcodeHash) {
    return (
      <PasscodeLock expectedHash={privacy.passcodeHash} onUnlock={() => setIsLocked(false)} />
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthScreen
          mode={mode}
          hasDeveloper={hasDeveloper}
          hasAdminEnvPasscode={hasAdminEnvPasscode}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onOpenSupabaseSetup={() => setSettingsOpen({ open: true, tab: 'supabase' })}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          theme={theme}
        />
        {settingsOpen.open && (
          <SettingsModal
            currentUser={null}
            initialTab={settingsOpen.tab}
            theme={theme}
            wallpaper={wallpaper}
            fontSize={fontSize}
            privacy={privacy}
            onChangeTheme={setTheme}
            onChangeWallpaper={setWallpaper}
            onChangeFontSize={setFontSize}
            onChangePrivacy={setPrivacy}
            onLockNow={() => setIsLocked(true)}
            onSupabaseConfigSaved={refreshMeta}
            onClose={() => setSettingsOpen((s) => ({ ...s, open: false }))}
          />
        )}
      </>
    );
  }

  const showSidebarOnMobile = !activeChat || activeTab !== 'chats';

  return (
    <div className="relative flex h-full w-full overflow-hidden">
      <div
        className={`relative h-full w-full shrink-0 flex-col lg:flex lg:w-[390px] ${
          showSidebarOnMobile ? 'flex' : 'hidden'
        }`}
      >
        <div className="h-full w-full flex-1 overflow-hidden">
          {activeTab === 'chats' && (
            <ChatListSidebar
              currentUser={currentUser}
              users={effectiveUsers}
              chats={visibleChatsFiltered}
              messages={messages}
              stories={hydratedStories}
              folders={folders}
              activeChatId={activeChatId}
              typingMap={typingMap}
              hideLastSeen={privacy.hideLastSeen}
              isOnlineNetwork={isOnlineNetwork}
              isSyncing={isSyncing}
              contactAliases={contactAliases}
              onSelectChat={handleSelectChat}
              onStartPrivate={handleStartPrivate}
              onToggleChatFlag={handleToggleChatFlag}
              onDeleteChat={handleDeleteChat}
              onBulkAction={handleBulkAction}
              onOpenNewModal={(t) => setNewChatMode(t)}
              onOpenSaved={handleOpenSaved}
              onOpenFoldersManager={() => setFoldersModalOpen(true)}
              onOpenStoryAtIndex={(idx) => setActiveStoryIndex(idx)}
              onAddStory={() => setAddStoryOpen(true)}
            />
          )}

          {activeTab === 'contacts' && (
            <ContactsView
              currentUser={currentUser}
              users={users}
              contactAliases={contactAliases}
              hideLastSeen={privacy.hideLastSeen}
              onStartChat={handleStartPrivate}
              onSaveContactAlias={handleSaveContactAlias}
              onNotify={notify}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              currentUser={currentUser}
              users={users}
              theme={theme}
              themeId={themeId}
              wallpaper={wallpaper}
              customWallpaper={customWallpaper}
              language={language}
              fontSize={fontSize}
              bubbleStyle={bubbleStyle}
              privacy={privacy}
              notifications={notifications}
              savedAccounts={savedAccounts.map((a) => ({
                id: a.id,
                name: a.name,
                username: a.username,
                avatarUrl: a.avatarUrl,
                avatarGradient: a.avatarGradient,
              }))}
              onSwitchAccount={handleSwitchAccount}
              onAddAccount={handleAddAccount}
              onChangeTheme={setTheme}
              onChangeThemeId={setThemeId}
              onChangeWallpaper={setWallpaper}
              onChangeCustomWallpaper={setCustomWallpaper}
              onChangeLanguage={setLanguage}
              onChangeFontSize={setFontSize}
              onChangeBubbleStyle={setBubbleStyle}
              onChangePrivacy={setPrivacy}
              onChangeNotifications={setNotifications}
              onOpenSaved={handleOpenSaved}
              onOpenFolders={() => setFoldersModalOpen(true)}
              onOpenDeveloper={() => {
                setDevInitialTab('users');
                setDevOpen(true);
              }}
              onOpenMyProfile={() => setActiveTab('profile')}
              onAskSupport={handleAskSupport}
              tonWalletAddress={tonWalletAddress}
              myTonOrders={tonOrders.filter((o) => o.userId === currentUser.id)}
              onSubmitTonOrder={handleSubmitTonOrder}
              marketListings={marketListings}
              onListGiftOnMarket={handleListGiftOnMarket}
              onBuyMarketGift={handleBuyMarketGift}
              onCancelMarketListing={handleCancelMarketListing}
              onLockNow={() => setIsLocked(true)}
              onLogout={handleLogout}
              onNotify={notify}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              isSelf
              currentUserId={currentUser.id}
              user={currentUser}
              messages={myMessagesAll}
              userStories={hydratedStories.filter((s) => s.userId === currentUser.id)}
              hideLastSeen={privacy.hideLastSeen}
              activeAudioTrackId={audioTrack?.id || null}
              isAudioPlaying={isAudioPlaying}
              onPlayAudio={handlePlayAudio}
              onOpenStory={handleOpenStoryByObj}
              onTogglePinStory={handleTogglePinStory}
              onDeleteStory={handleDeleteStory}
              onEditSelf={handleUpdateProfile}
              myStarsBalance={currentUser.starsBalance || 0}
              giftCatalog={fullGiftCatalog}
              onAddStory={() => setAddStoryOpen(true)}
              onConvertGiftToStars={handleConvertGiftToStars}
              onToggleGiftDisplay={handleToggleGiftDisplay}
              onWearGift={handleWearGift}
              onUpgradeGift={handleUpgradeGift}
              marketListings={marketListings}
              onListGiftOnMarket={handleListGiftOnMarket}
              onBuyMarketGift={handleBuyMarketGift}
              onCancelMarketListing={handleCancelMarketListing}
              onOpenImage={(url) => setLightboxUrl(url)}
              onNotify={notify}
            />
          )}
        </div>

        <FloatingTabBar
          activeTab={activeTab}
          unreadTotal={unreadTotal}
          onChangeTab={(tab) => {
            setActiveTab(tab);
            setInspectProfileOpen(false);
          }}
        />
      </div>

      <main
        className={`h-full min-w-0 flex-1 ${
          activeChat && activeTab === 'chats' ? 'flex' : 'hidden lg:flex'
        }`}
      >
        {activeChat && inspectProfileOpen ? (
          <ProfileView
            currentUserId={currentUser.id}
            user={inspectedUser}
            chat={activeChat}
            users={effectiveUsers}
            messages={messages[activeChat.id] || []}
            userStories={
              inspectedUser
                ? hydratedStories.filter((s) => s.userId === inspectedUser.id)
                : []
            }
            hideLastSeen={privacy.hideLastSeen}
            canManageChannel={canManageActiveChannel}
            activeAudioTrackId={audioTrack?.id || null}
            isAudioPlaying={isAudioPlaying}
            onPlayAudio={handlePlayAudio}
            onOpenStory={handleOpenStoryByObj}
            canEditBot={Boolean(
              inspectedUser?.isBot &&
                inspectedUser.botKind !== 'maker' &&
                (inspectedUser.botOwnerId === currentUser.id || currentUser.role === 'developer')
            )}
            contactAlias={inspectedUser ? contactAliases[inspectedUser.id] || '' : ''}
            isBlocked={inspectedUser ? privacy.blockedUserIds.includes(inspectedUser.id) : false}
            onBack={() => setInspectProfileOpen(false)}
            onMessage={() => setInspectProfileOpen(false)}
            onToggleMute={() => handleToggleChatFlag(activeChat.id, 'isMuted')}
            onToggleBlock={
              inspectedUser ? () => handleToggleBlockUser(inspectedUser.id) : undefined
            }
            onSaveContactAlias={
              inspectedUser
                ? (alias) => handleSaveContactAlias(inspectedUser.id, alias)
                : undefined
            }
            onSearchInChat={() => setInspectProfileOpen(false)}
            onOpenManage={() => setChannelManageOpen(true)}
            onEditBot={inspectedUser ? () => setSettingsBotId(inspectedUser.id) : undefined}
            myStarsBalance={currentUser.starsBalance || 0}
            giftCatalog={fullGiftCatalog}
            onAddStory={() => setAddStoryOpen(true)}
            onSendGift={handleSendGift}
            onSendChannelGift={handleSendChannelGift}
            onBoostChannel={handleBoostChannel}
            marketListings={marketListings}
            onListGiftOnMarket={handleListGiftOnMarket}
            onBuyMarketGift={handleBuyMarketGift}
            onCancelMarketListing={handleCancelMarketListing}
            onJoinChannel={() => handleJoinChannel(activeChat.id)}
            onLeaveChannel={() => handleLeaveChannel(activeChat.id)}
            onOpenImage={(url) => setLightboxUrl(url)}
            onNotify={notify}
          />
        ) : activeChat ? (
          <ChatWindow
            chat={activeChat}
            currentUser={currentUser}
            users={effectiveUsers}
            messages={messages[activeChat.id] || []}
            stickers={allStickers}
            recentStickerIds={recentStickerIds}
            typingText={typingMap[activeChat.id]}
            theme={theme}
            wallpaper={wallpaper}
            customWallpaper={customWallpaper}
            fontSize={fontSize}
            bubbleStyle={bubbleStyle}
            privacy={privacy}
            activeAudioTrackId={audioTrack?.id || null}
            isAudioPlaying={isAudioPlaying}
            audioCurrentTime={audioCurrentTime}
            audioDuration={audioDuration}
            onPlayAudio={handlePlayAudio}
            onSeekAudio={handleSeekAudio}
            onPinProfileMusic={handlePinProfileMusic}
            onBack={() => setActiveChatId(null)}
            onOpenInfo={() => setInspectProfileOpen(true)}
            onToggleMuteChat={() => handleToggleChatFlag(activeChat.id, 'isMuted')}
            onSendMessage={(p) => handleSendMessage(p)}
            onCreateStickerPack={handleCreateStickerPack}
            onAddStickerToPack={handleAddStickerToPack}
            onDeleteStickerPack={handleDeleteStickerPack}
            onSaveStickerPack={handleSaveStickerPack}
            onEditMessage={handleEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onDeleteMultipleMessages={handleDeleteMultipleMessages}
            onReactMessage={handleReactMessage}
            onPinMessage={handlePinMessage}
            onForwardMessage={(m) => setForwardBatch([m])}
            onForwardMultiple={(msgs) => setForwardBatch(msgs)}
            onTyping={handleTyping}
            onOpenImage={(url) => setLightboxUrl(url)}
            onOpenMention={handleOpenMention}
            onJoinChannel={() => handleJoinChannel(activeChat.id)}
            onBotButtonClick={handleBotButtonClick}
            onVotePoll={(mid, optId) => handleVotePoll(activeChat.id, mid, optId)}
            onNotify={notify}
          />
        ) : (
          <div className="flex h-full flex-1 flex-col items-center justify-center p-8 text-center">
            <div className="sg-glass-strong flex max-w-md flex-col items-center rounded-[32px] p-8 shadow-xl">
              <img
                src={APP_LOGO_SVG_DATA}
                alt="سومرگرام"
                referrerPolicy="no-referrer"
                className="mb-4 h-20 w-20 rounded-[24px] shadow-xl shadow-sky-500/20"
              />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                أهلاً بك في سومرگرام
              </h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                اختر محادثة من القائمة أو ابدأ دردشة، مجموعة، أو قناة جديدة الآن.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewChatMode('private')}
                  className="h-10 rounded-2xl bg-[#007aff] px-5 text-xs font-semibold text-white"
                >
                  محادثة جديدة
                </button>
                <button
                  type="button"
                  onClick={() => setFoldersModalOpen(true)}
                  className="h-10 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/50 px-5 text-xs font-semibold dark:bg-white/10"
                >
                  تخصيص المجلدات
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {newChatMode && (
        <NewChatModal
          mode={newChatMode}
          currentUser={currentUser}
          users={users}
          onStartPrivate={handleStartPrivate}
          onCreateGroupOrChannel={handleCreateGroupOrChannel}
          onClose={() => setNewChatMode(null)}
        />
      )}

      {foldersModalOpen && (
        <FoldersManagerModal
          folders={folders}
          chats={chats}
          onSaveFolders={(next) => {
            setFolders(next);
            notify('تم حفظ المجلدات المخصصة');
          }}
          onClose={() => setFoldersModalOpen(false)}
        />
      )}

      {channelManageOpen &&
        activeChat &&
        (activeChat.type === 'channel' || activeChat.type === 'group') &&
        canManageActiveChannel && (
          <ChannelManageModal
            chat={activeChat}
            currentUser={currentUser}
            users={effectiveUsers}
            allChats={chats}
            messages={messages[activeChat.id] || []}
            recentActions={activeChannelLogs}
            onClose={() => setChannelManageOpen(false)}
            onSaveInfo={(patch) => handleSaveChannelInfo(activeChat.id, patch)}
            onSetAdmin={(uid, perms) => handleSetChannelAdmin(activeChat.id, uid, perms)}
            onAddSubscriber={(uid) => handleAddChannelSubscriber(activeChat.id, uid)}
            onRemoveSubscriber={(uid) => handleRemoveChannelSubscriber(activeChat.id, uid)}
            onRestoreSubscriber={(uid) => handleRestoreChannelSubscriber(activeChat.id, uid)}
            onDeleteChannel={async () => {
              await handleDeleteChat(activeChat.id);
              setChannelManageOpen(false);
              setInspectProfileOpen(false);
              notify(
                activeChat.type === 'group' ? 'تم حذف المجموعة نهائياً' : 'تم حذف القناة نهائياً'
              );
            }}
            onNotify={notify}
          />
        )}

      {settingsBotId && userBots.find((b) => b.id === settingsBotId) && (
        <BotSettingsModal
          bot={userBots.find((b) => b.id === settingsBotId)!}
          ownedChannels={chats.filter(
            (c) =>
              c.type === 'channel' &&
              (c.ownerId === currentUser.id ||
                c.adminIds.includes(currentUser.id) ||
                currentUser.role === 'developer')
          )}
          onClose={() => setSettingsBotId(null)}
          onUpdateBot={handleUpdateBot}
          onDeleteBot={handleDeleteBot}
          onPublishToChannel={handlePublishViaBot}
          onNotify={notify}
        />
      )}

      {forwardBatch && (
        <ForwardModal
          chats={chats}
          onForwardTo={(cid) => {
            forwardBatch.forEach((m) => {
              handleSendMessage(
                {
                  kind: m.kind,
                  text: m.text,
                  mediaUrl: m.mediaUrl,
                  fileName: m.fileName,
                  fileSize: m.fileSize,
                  audioTitle: m.audioTitle,
                  audioArtist: m.audioArtist,
                  latitude: m.latitude,
                  longitude: m.longitude,
                  stickerId: m.stickerId,
                  stickerEmoji: m.stickerEmoji,
                  stickerLabel: m.stickerLabel,
                  stickerPackId: m.stickerPackId,
                  stickerPackName: m.stickerPackName,
                  voiceDuration: m.voiceDuration,
                  forwardedFrom: m.senderName,
                },
                cid
              );
            });
            setForwardBatch(null);
            notify(`تم تحويل ${forwardBatch.length} رسالة`);
          }}
          onClose={() => setForwardBatch(null)}
        />
      )}

      {settingsOpen.open && (
        <SettingsModal
          currentUser={currentUser}
          initialTab={settingsOpen.tab}
          theme={theme}
          wallpaper={wallpaper}
          fontSize={fontSize}
          privacy={privacy}
          onChangeTheme={setTheme}
          onChangeWallpaper={setWallpaper}
          onChangeFontSize={setFontSize}
          onChangePrivacy={setPrivacy}
          onLockNow={() => setIsLocked(true)}
          onUpdateProfile={handleUpdateProfile}
          onSupabaseConfigSaved={refreshMeta}
          onClose={() => setSettingsOpen((s) => ({ ...s, open: false }))}
        />
      )}

      {devOpen && (
        <DeveloperPanel
          currentUser={currentUser}
          users={users}
          chats={chats}
          messages={messages}
          stickers={allStickers}
          reports={reports}
          settings={settings}
          supportInbox={supportInbox}
          onReplySupport={handleReplySupport}
          initialTab={devInitialTab}
          customGifts={customGifts}
          giftCatalog={fullGiftCatalog}
          onSaveCustomGift={handleSaveCustomGift}
          onDeleteCustomGift={handleDeleteCustomGift}
          onSendSpecialGiftViaBot={handleSendSpecialGiftViaBot}
          tonWalletAddress={tonWalletAddress}
          tonOrders={tonOrders}
          onUpdateTonWallet={handleUpdateTonWallet}
          onResolveTonOrder={handleResolveTonOrder}
          onClose={() => setDevOpen(false)}
          onUpdateUser={handleAdminUpdateUser}
          onUpdateChat={handleAdminUpdateChat}
          onDeleteChat={handleDeleteChat}
          onAddSticker={handleAddSticker}
          onDeleteSticker={handleDeleteSticker}
          onBroadcast={handleBroadcast}
          onUpdateSettings={handleUpdateSettings}
          onResolveReport={handleResolveReport}
        />
      )}

      {activeStoryIndex !== null && hydratedStories[activeStoryIndex] && (
        <StoryViewerModal
          stories={hydratedStories}
          initialIndex={activeStoryIndex}
          currentUserId={currentUser.id}
          users={effectiveUsers}
          onMarkViewed={(storyId) => {
            const nowIso = new Date().toISOString();
            const viewKey = `${currentUser.id}:${storyId}`;
            const alreadySent = markedStoryViewsRef.current.has(viewKey);
            if (!alreadySent) markedStoryViewsRef.current.add(viewKey);

            setStories((prev) =>
              prev.map((x) => {
                if (x.id !== storyId) return x;
                const nextViewerIds = x.viewerIds.includes(currentUser.id)
                  ? x.viewerIds
                  : [...x.viewerIds, currentUser.id];
                const nextViewerMeta = {
                  ...(x.viewerMeta || {}),
                  [currentUser.id]: {
                    ...(x.viewerMeta?.[currentUser.id] || {}),
                    viewedAt: x.viewerMeta?.[currentUser.id]?.viewedAt || nowIso,
                  },
                };
                saveStoryMeta(storyId, { viewerMeta: nextViewerMeta });
                if (mode === 'supabase' && !privacy.hideReadReceipts && !alreadySent) {
                  getSupabaseClient()
                    ?.from('sg_stories')
                    .update({ viewer_ids: nextViewerIds })
                    .eq('id', storyId)
                    .then(() => {}, () => {});
                }
                return { ...x, viewerIds: nextViewerIds, viewerMeta: nextViewerMeta };
              })
            );
          }}
          onReact={handleReactStory}
          onTogglePin={handleTogglePinStory}
          onToggleArchive={handleToggleArchiveStory}
          onDelete={handleDeleteStory}
          onOpenMention={handleOpenMention}
          onReply={handleReplyToStory}
          onClose={() => setActiveStoryIndex(null)}
        />
      )}

      {addStoryOpen && (
        <AddStoryModal onPublish={handlePublishStory} onClose={() => setAddStoryOpen(false)} />
      )}

      {lightboxUrl && (
        <ImageLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} onNotify={notify} />
      )}

      <audio
        ref={audioElRef}
        className="hidden"
        onTimeUpdate={(e) => setAudioCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setAudioDuration(e.currentTarget.duration);
          }
        }}
        onEnded={() => {
          setIsAudioPlaying(false);
          setAudioCurrentTime(0);
        }}
      />

      {audioTrack && (
        <MiniAudioPlayer
          track={audioTrack}
          isPlaying={isAudioPlaying}
          currentTime={audioCurrentTime}
          duration={audioDuration}
          speed={audioSpeed}
          onTogglePlay={handleToggleAudioPlay}
          onSeek={handleSeekAudio}
          onCycleSpeed={handleCycleAudioSpeed}
          onClose={handleCloseAudio}
        />
      )}

      {toast && (
        <div className="sg-glass-strong sg-pop fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-2 text-xs font-semibold text-slate-900 shadow-xl dark:text-white">
          {toast}
        </div>
      )}
    </div>
  );
}
