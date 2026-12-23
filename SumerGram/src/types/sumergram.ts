export type VerificationBadge = 'none' | 'blue' | 'gold' | 'developer';

export type UserRole = 'user' | 'moderator' | 'developer';

export type GiftIconKey =
  | 'iraq_flag'
  | 'palm'
  | 'ziggurat'
  | 'dallah'
  | 'cigarette'
  | 'teddy'
  | 'rose'
  | 'heart'
  | 'butterfly'
  | 'strawberry'
  | 'lips'
  | 'headphones'
  | 'trophy'
  | 'rocket'
  | 'diamond'
  | 'crown'
  | 'cake';

export interface UserGift {
  id: string;
  giftId?: string;
  iconKey?: GiftIconKey;
  emoji: string;
  title: string;
  starsCost: number;
  rarity?: 'normal' | 'rare' | 'upgraded';
  serialNumber?: string;
  pattern?: string;
  backdropGradient?: string;
  fromUserId?: string;
  fromUserName: string;
  note?: string;
  showOnProfile?: boolean;
  isWorn?: boolean;
  customImageUrl?: string;
  customEmoji?: string;
  createdAt: string;
}

export interface SGUser {
  id: string;
  name: string;
  username: string;
  bio: string;
  birthday?: string;
  avatarUrl?: string;
  avatarGradient: string;
  badge: VerificationBadge;
  role: UserRole;
  isBanned: boolean;
  isOnline: boolean;
  lastSeen: string;
  createdAt: string;
  isBot?: boolean;
  botKind?: 'maker' | 'contact' | 'channel' | 'autoreply' | 'poll' | 'custom';
  botOwnerId?: string;
  botDescription?: string;
  botDisabled?: boolean;
  botCommands?: BotCommand[];
  botButtons?: InlineBotButton[];
  botAutoReplies?: BotAutoReply[];
  profileMusic?: AudioTrack | null;
  starsBalance?: number;
  gifts?: UserGift[];
  isPremium?: boolean;
  wearableGiftIconKey?: GiftIconKey | null;
  wearableGiftTitle?: string | null;
  profileHeaderAccent?: string | null;
  customBadgeStyle?: 'default' | 'gold' | 'gradient';
}

export interface BotCommand {
  command: string;
  description: string;
  replyText?: string;
}

export interface BotAutoReply {
  id: string;
  keyword: string;
  reply: string;
}

export interface PollOption {
  id: string;
  label: string;
  voterIds: string[];
}

export interface PollData {
  id: string;
  question: string;
  options: PollOption[];
}

export interface ChannelAdminPermissions {
  canChangeInfo?: boolean;
  canPost: boolean;
  canEditMessages?: boolean;
  canDelete: boolean;
  canInviteUsers?: boolean;
  canAddAdmins: boolean;
}

export interface ChannelRecentAction {
  id: string;
  chatId: string;
  actorId: string;
  actorName: string;
  action: 'join' | 'leave' | 'post' | 'delete' | 'admin' | 'edit';
  summary: string;
  createdAt: string;
}

export interface InlineBotButton {
  label: string;
  action: string;
}

export type ChatType = 'private' | 'group' | 'channel' | 'saved';

export interface SGChat {
  id: string;
  type: ChatType;
  title: string;
  username?: string;
  description?: string;
  avatarUrl?: string;
  avatarGradient: string;
  badge: VerificationBadge;
  memberIds: string[];
  adminIds: string[];
  adminPermissions?: Record<string, ChannelAdminPermissions>;
  ownerId: string;
  isPinned?: boolean;
  isMuted?: boolean;
  isFavorite?: boolean;
  isArchived?: boolean;
  isPrivateChannel?: boolean;
  inviteCode?: string;
  pinnedMessageId?: string | null;
  lastMessageText?: string;
  lastMessageAt?: string;
  lastMessageSenderId?: string;
  unreadCount: number;
  starsBalance?: number;
  welcomeMessage?: string;
  welcomeEnabled?: boolean;
  allowComments?: boolean;
  discussionChatId?: string | null;
  allowDirectMessages?: boolean;
  autoTranslate?: boolean;
  allowedReactions?: string[];
  reactionsEnabled?: boolean;
  signMessages?: boolean;
  removedUserIds?: string[];
  memberJoinedAt?: Record<string, string>;
  themeAccent?: string;
  boostCount?: number;
  boostLevel?: number;
  gifts?: UserGift[];
  createdAt: string;
}

export type MessageKind = 'text' | 'sticker' | 'image' | 'video' | 'voice' | 'audio' | 'file' | 'location' | 'system';

export interface AudioTrack {
  id: string;
  url: string;
  title: string;
  artist: string;
  duration?: number;
  isVoice?: boolean;
}

export interface MessageReaction {
  emoji: string;
  userIds: string[];
}

export interface SGMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderBadge?: VerificationBadge;
  kind: MessageKind;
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
  replyToId?: string | null;
  replyToSender?: string;
  replyToText?: string;
  replyToKind?: MessageKind;
  replyToMediaUrl?: string;
  replyToGiftIconKey?: GiftIconKey;
  forwardedFrom?: string;
  forwardedFromUserId?: string;
  forwardedFromUserName?: string;
  inlineButtons?: InlineBotButton[];
  poll?: PollData;
  giftCard?: {
    giftId?: string;
    iconKey?: GiftIconKey;
    title: string;
    starsCost: number;
    rarity?: 'normal' | 'rare' | 'upgraded';
    serialNumber?: string;
    backdropGradient?: string;
    customImageUrl?: string;
    customEmoji?: string;
    kind: 'gift' | 'stars' | 'boost';
    note?: string;
  };
  reactions: MessageReaction[];
  readBy: string[];
  viewsCount?: number;
  deliveryStatus?: 'sending' | 'sent' | 'read';
  isEdited?: boolean;
  isDeleted?: boolean;
  createdAt: string;
}

export interface SGSticker {
  id: string;
  packId: string;
  packName: string;
  emoji: string;
  label: string;
  imageUrl?: string;
  svgCode?: string;
  bgColor?: string;
  accentColor?: string;
}

export interface SGStory {
  id: string;
  userId: string;
  userName: string;
  userBadge: VerificationBadge;
  avatarUrl?: string;
  avatarGradient: string;
  text: string;
  caption?: string;
  mediaType?: 'text' | 'image' | 'video';
  bgGradient: string;
  imageUrl?: string;
  videoUrl?: string;
  viewerIds: string[];
  viewerMeta?: Record<string, { viewedAt: string; reaction?: string }>;
  reactions?: MessageReaction[];
  isPinned?: boolean;
  isArchived?: boolean;
  createdAt: string;
  expiresAt: string;
}

export interface SGReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: 'user' | 'chat' | 'message';
  targetId: string;
  reason: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface SGAppSettings {
  allowRegistration: boolean;
  welcomeNotice: string;
  appName: string;
  maintenanceMode: boolean;
  tonWallet?: string;
}

export interface CustomFolder {
  id: string;
  name: string;
  icon: string;
  chatIds: string[];
  includeTypes?: ChatType[];
  onlyUnread?: boolean;
  isDefault?: boolean;
}

export type PrivacyAudience = 'everyone' | 'contacts' | 'nobody' | 'selected';

export interface PrivacySettings {
  hideLastSeen: boolean;
  hideReadReceipts: boolean;
  passcodeHash: string | null;
  blockedUserIds: string[];
  lastSeenAudience?: PrivacyAudience;
  photoAudience?: PrivacyAudience;
  forwardsAudience?: PrivacyAudience;
  callsAudience?: PrivacyAudience;
  groupInvitesAudience?: PrivacyAudience;
  messagesAudience?: PrivacyAudience;
  selectedMessageUserIds?: string[];
}

export type AppLanguage = 'ar' | 'en';

export interface CustomWallpaperConfig {
  dataUrl: string;
  blur: number;
  brightness: number;
}

export interface NotificationSettings {
  soundEnabled: boolean;
  previewEnabled: boolean;
  vibrateEnabled: boolean;
}

export type BubbleStyle = 'ios' | 'rounded' | 'classic';

export type MainTab = 'contacts' | 'chats' | 'settings' | 'profile';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export type FolderFilter = string;

export type ConnectionMode = 'server' | 'supabase' | 'local';

export interface BootstrapPayload {
  user: SGUser;
  token?: string;
  users: SGUser[];
  chats: SGChat[];
  messages: Record<string, SGMessage[]>;
  stickers: SGSticker[];
  stories: SGStory[];
  reports: SGReport[];
  settings: SGAppSettings;
  hasDeveloper: boolean;
}

export type ThemeMode = 'dark' | 'light';

export type AppThemeId =
  | 'telegram-dark'
  | 'babylon-gold'
  | 'midnight-blue'
  | 'amoled-black'
  | 'emerald-night'
  | 'royal-purple'
  | 'telegram-light';

export interface AppThemeOption {
  id: AppThemeId;
  name: string;
  nameEn: string;
  mode: ThemeMode;
  headerHex: string;
  bgHex: string;
  accentHex: string;
  bubbleOutHex: string;
}

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'telegram-dark',
    name: 'سومر الليلي',
    nameEn: 'Sumer Dark',
    mode: 'dark',
    headerHex: '#17212B',
    bgHex: '#0E1621',
    accentHex: '#2AABEE',
    bubbleOutHex: '#2B5278',
  },
  {
    id: 'babylon-gold',
    name: 'بابل الذهبي',
    nameEn: 'Babylon Gold',
    mode: 'dark',
    headerHex: '#1F1A10',
    bgHex: '#14110A',
    accentHex: '#F59E0B',
    bubbleOutHex: '#6B4E16',
  },
  {
    id: 'midnight-blue',
    name: 'دجلة الأزرق',
    nameEn: 'Tigris Deep',
    mode: 'dark',
    headerHex: '#0D1B2A',
    bgHex: '#08111D',
    accentHex: '#38BDF8',
    bubbleOutHex: '#1D4E7A',
  },
  {
    id: 'emerald-night',
    name: 'أور الزمردي',
    nameEn: 'Ur Emerald',
    mode: 'dark',
    headerHex: '#10211C',
    bgHex: '#0A1512',
    accentHex: '#34D399',
    bubbleOutHex: '#1B4B3E',
  },
  {
    id: 'royal-purple',
    name: 'بنفسجي ملكي',
    nameEn: 'Royal Violet',
    mode: 'dark',
    headerHex: '#1B1429',
    bgHex: '#120D1C',
    accentHex: '#A78BFA',
    bubbleOutHex: '#432C6E',
  },
  {
    id: 'amoled-black',
    name: 'أسود أموليد',
    nameEn: 'AMOLED Black',
    mode: 'dark',
    headerHex: '#0A0A0C',
    bgHex: '#000000',
    accentHex: '#2AABEE',
    bubbleOutHex: '#1F3B5C',
  },
  {
    id: 'telegram-light',
    name: 'الوضع النهاري',
    nameEn: 'iOS Light',
    mode: 'light',
    headerHex: '#F1F5FA',
    bgHex: '#DCE9F8',
    accentHex: '#007AFF',
    bubbleOutHex: '#D4ECFF',
  },
];

export type WallpaperStyle = 'sumer' | 'aurora' | 'minimal' | 'midnight';
