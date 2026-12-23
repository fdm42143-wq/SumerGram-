import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellOff,
  Camera,
  Check,
  CheckCheck,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Forward,
  Gift,
  Image as ImageIcon,
  MapPin,
  Mic,
  Music,
  Paperclip,
  Pause,
  Pin,
  Play,
  Reply,
  Search,
  Send,
  Share2,
  Smile,
  Star,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { getRarityLabel } from '../data/gifts';
import { AppleEmoji, AppleEmojiText } from '../lib/appleEmoji';
import { WALLPAPER_DARK_DOODLE_URI, WALLPAPER_LIGHT_DOODLE_URI } from '../lib/brandAssets';
import {
  compressImageFile,
  formatCompactCount,
  formatDateSeparator,
  formatFileSize,
  formatLastSeenArabic,
  formatTime12h,
  getSuggestedMediaFilename,
  isUserCurrentlyOnline,
  saveMediaFile,
} from '../lib/mediaUtils';
import { uploadAudioToSupabaseStorage } from '../lib/supabaseClient';
import type {
  AudioTrack,
  BubbleStyle,
  CustomWallpaperConfig,
  PollData,
  PrivacySettings,
  SGChat,
  SGMessage,
  SGSticker,
  SGUser,
  WallpaperStyle,
} from '../types/sumergram';
import { AudioSendModal } from './AudioSendModal';
import { Avatar } from './Avatar';
import { GiftArt } from './GiftArt';
import { StickerArt } from './StickerArt';
import { StickerEmojiPanel } from './StickerEmojiPanel';
import { StickerPackSheet } from './StickerPackSheet';
import { VerifiedBadge } from './VerifiedBadge';

interface ChatWindowProps {
  chat: SGChat;
  currentUser: SGUser;
  users: SGUser[];
  messages: SGMessage[];
  stickers: SGSticker[];
  recentStickerIds?: string[];
  typingText?: string;
  theme: 'dark' | 'light';
  wallpaper: WallpaperStyle;
  customWallpaper?: CustomWallpaperConfig | null;
  fontSize: number;
  bubbleStyle: BubbleStyle;
  privacy: PrivacySettings;
  dmBlockedReason?: string | null;
  activeAudioTrackId?: string | null;
  isAudioPlaying?: boolean;
  audioCurrentTime?: number;
  audioDuration?: number;
  onPlayAudio?: (track: AudioTrack) => void;
  onSeekAudio?: (pct: number) => void;
  onPinProfileMusic?: (track: AudioTrack) => void;
  onBack: () => void;
  onOpenInfo: () => void;
  onToggleMuteChat: () => void;
  onSendMessage: (payload: {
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
  }) => void;
  onCreateStickerPack?: (packName: string, images: string[]) => Promise<void>;
  onAddStickerToPack?: (packId: string, packName: string, imageUrl: string) => Promise<void>;
  onDeleteStickerPack?: (packId: string) => Promise<void>;
  onSaveStickerPack?: (packId: string, packName: string, items: SGSticker[]) => void;
  onEditMessage: (messageId: string, text: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onDeleteMultipleMessages: (messageIds: string[]) => void;
  onReactMessage: (messageId: string, emoji: string) => void;
  onPinMessage: (messageId: string, pin: boolean) => void;
  onForwardMessage: (msg: SGMessage) => void;
  onForwardMultiple?: (msgs: SGMessage[]) => void;
  onTyping: (isTyping: boolean, activity?: 'typing' | 'recording') => void;
  onOpenImage: (url: string) => void;
  onOpenMention?: (handle: string) => void;
  onJoinChannel?: () => void;
  onBotButtonClick?: (action: string, label: string) => void;
  onVotePoll?: (messageId: string, optionId: string) => void;
  onNotify: (msg: string) => void;
}

function fmtMsgTime(iso: string): string {
  return formatTime12h(iso);
}

function fmtDuration(sec?: number): string {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

const SENDER_NAME_COLORS = [
  'text-sky-600 dark:text-sky-300',
  'text-emerald-600 dark:text-emerald-300',
  'text-violet-600 dark:text-violet-300',
  'text-amber-600 dark:text-amber-300',
  'text-rose-600 dark:text-rose-300',
  'text-cyan-600 dark:text-cyan-300',
];

function senderColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h + id.charCodeAt(i)) % SENDER_NAME_COLORS.length;
  return SENDER_NAME_COLORS[h];
}

function safeMapsUrl(lat?: number, lng?: number): string | null {
  if (typeof lat !== 'number' || typeof lng !== 'number' || Number.isNaN(lat) || Number.isNaN(lng)) {
    return null;
  }
  return `https://www.openstreetmap.org/?mlat=${encodeURIComponent(String(lat))}&mlon=${encodeURIComponent(String(lng))}#map=15/${encodeURIComponent(String(lat))}/${encodeURIComponent(String(lng))}`;
}

const CONTEXT_REACTIONS = ['❤️', '👍', '😂', '🔥', '😮', '😢'];

const MENTION_RX = /((?:https?:\/\/)?sg\.me\/[a-zA-Z0-9_]+|@[a-zA-Z0-9_]{3,})/g;

function renderRichMessageText(text: string, onOpenMention?: (handle: string) => void): React.ReactNode {
  if (!text) return null;
  const parts = text.split(MENTION_RX);
  if (parts.length <= 1) return <AppleEmojiText text={text} />;
  return parts.map((part, i) => {
    const isSgLink = /^(?:https?:\/\/)?sg\.me\/[a-zA-Z0-9_]+$/i.test(part);
    const isAt = /^@[a-zA-Z0-9_]{3,}$/.test(part);
    if (!isSgLink && !isAt) return <React.Fragment key={i}><AppleEmojiText text={part} /></React.Fragment>;
    const handle = isSgLink
      ? part.replace(/^(?:https?:\/\/)?sg\.me\//i, '').toLowerCase()
      : part.slice(1).toLowerCase();
    return (
      <button
        key={i}
        type="button"
        dir="ltr"
        onClick={(e) => {
          e.stopPropagation();
          onOpenMention?.(handle);
        }}
        className="inline font-medium text-[#007aff] underline decoration-[#007aff]/35 underline-offset-2 transition hover:opacity-80 dark:text-sky-400"
      >
        {part}
      </button>
    );
  });
}

function buildWaveformBars(seed: string, count = 28): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    h = Math.imul(h ^ (i * 2654435761), 1597334677);
    const norm = ((h >>> 0) % 100) / 100;
    const envelope = 0.45 + 0.55 * Math.sin(((i + 1) / (count + 1)) * Math.PI);
    out.push(Math.round(22 + norm * 78 * envelope));
  }
  return out;
}

const VoicePlayer: React.FC<{
  seed?: string;
  url?: string;
  duration?: number;
  fileSize?: number;
  isOut: boolean;
  isGlobalActive?: boolean;
  globalPlaying?: boolean;
  globalCurrentTime?: number;
  globalDuration?: number;
  onGlobalToggle?: () => void;
  onGlobalSeek?: (pct: number) => void;
}> = ({
  seed = 'voice',
  url,
  duration,
  fileSize,
  isOut,
  isGlobalActive = false,
  globalPlaying = false,
  globalCurrentTime = 0,
  globalDuration = 0,
  onGlobalToggle,
  onGlobalSeek,
}) => {
  const [localPlaying, setLocalPlaying] = useState(false);
  const [localProgress, setLocalProgress] = useState(0);
  const [localCurrent, setLocalCurrent] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bars = useMemo(() => buildWaveformBars(seed, 28), [seed]);

  const useGlobal = Boolean(onGlobalToggle);
  const isPlaying = useGlobal ? isGlobalActive && globalPlaying : localPlaying;
  const totalSec = useGlobal
    ? isGlobalActive && globalDuration > 0
      ? globalDuration
      : duration || 0
    : duration || 0;
  const elapsedSec = useGlobal ? (isGlobalActive ? globalCurrentTime : 0) : localCurrent;
  const progress = useGlobal
    ? isGlobalActive && totalSec > 0
      ? Math.min(100, (globalCurrentTime / totalSec) * 100)
      : 0
    : localProgress;

  const cycleSpeed = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next: 1 | 1.5 | 2 = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!url) return;
    if (useGlobal && speed === 1) {
      onGlobalToggle?.();
      return;
    }
    if (!audioRef.current) {
      audioRef.current = new Audio(url);
      audioRef.current.playbackRate = speed;
      audioRef.current.ontimeupdate = () => {
        if (audioRef.current?.duration) {
          setLocalCurrent(audioRef.current.currentTime);
          setLocalProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
        }
      };
      audioRef.current.onended = () => {
        setLocalPlaying(false);
        setLocalProgress(0);
        setLocalCurrent(0);
      };
    }
    audioRef.current.playbackRate = speed;
    if (localPlaying) {
      audioRef.current.pause();
      setLocalPlaying(false);
    } else {
      audioRef.current.play().catch(() => setLocalPlaying(false));
      setLocalPlaying(true);
    }
  };

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (rect.right - e.clientX) / rect.width));
    const pct = ratio * 100;
    if (useGlobal) {
      if (!isGlobalActive) onGlobalToggle?.();
      onGlobalSeek?.(pct);
      return;
    }
    if (audioRef.current?.duration) {
      audioRef.current.currentTime = ratio * audioRef.current.duration;
      setLocalCurrent(audioRef.current.currentTime);
      setLocalProgress(pct);
    }
  };

  useEffect(() => () => audioRef.current?.pause(), []);

  const displaySize = fileSize && fileSize > 0 ? formatFileSize(fileSize) : undefined;

  return (
    <div className="sg-no-select flex min-w-[230px] max-w-[300px] items-center gap-3 py-0.5">
      <button
        type="button"
        onClick={toggle}
        aria-label={isPlaying ? 'إيقاف البصمة' : 'تشغيل البصمة'}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#007aff] shadow-sm transition hover:scale-[1.03] active:scale-95"
      >
        {isPlaying ? (
          <Pause className="h-5 w-5 fill-[#007aff]" />
        ) : (
          <Play className="h-5 w-5 translate-x-[1px] fill-[#007aff]" />
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div
          role="slider"
          aria-label="التقدم في الرسالة الصوتية"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          onClick={handleSeekClick}
          className="flex h-7 cursor-pointer items-center gap-[2px]"
        >
          {bars.map((h, i) => {
            const barPct = ((i + 0.5) / bars.length) * 100;
            const filled = barPct <= progress;
            return (
              <span
                key={i}
                className={`w-[2.6px] flex-1 rounded-full transition-colors duration-100 ${
                  filled
                    ? isOut
                      ? 'bg-[#007aff] dark:bg-white'
                      : 'bg-[#007aff] dark:bg-sky-400'
                    : isOut
                      ? 'bg-[#007aff]/28 dark:bg-white/35'
                      : 'bg-slate-400/45 dark:bg-white/25'
                }`}
                style={{ height: `${h}%` }}
              />
            );
          })}
        </div>

        <div className="sg-tabular flex items-center justify-between gap-2 text-[11px] font-medium opacity-85">
          <div className="flex items-center gap-1.5">
            <span>{isPlaying ? fmtDuration(elapsedSec) : fmtDuration(totalSec)}</span>
            {displaySize && <span className="opacity-70">• {displaySize}</span>}
          </div>
          <button
            type="button"
            onClick={cycleSpeed}
            aria-label="تغيير سرعة التشغيل"
            className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-bold leading-none transition active:scale-95"
          >
            {speed}x
          </button>
        </div>
      </div>
    </div>
  );
};

const AudioTrackCard = memo<{
  title: string;
  artist?: string;
  duration?: number;
  isPlaying: boolean;
  isOut: boolean;
  caption?: string;
  onTogglePlay: () => void;
}>(({ title, artist, duration, isPlaying, isOut, caption, onTogglePlay }) => (
  <div className="min-w-[225px] max-w-[320px] space-y-1.5 py-0.5">
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onTogglePlay();
        }}
        aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#007aff] text-white shadow-sm transition active:scale-95"
      >
        {isPlaying ? <Pause className="h-4.5 w-4.5" /> : <Play className="h-4.5 w-4.5 translate-x-[1px]" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-bold leading-tight">{title || 'مقطع صوتي'}</div>
        <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] opacity-75">
          {artist && <span className="truncate">{artist}</span>}
          {duration ? (
            <span className={`sg-tabular shrink-0 ${isOut ? 'opacity-80' : ''}`}>
              {fmtDuration(duration)}
            </span>
          ) : null}
        </div>
      </div>
      <Music className="h-4.5 w-4.5 shrink-0 opacity-50" />
    </div>
    {caption && <p className="text-[13px] leading-snug opacity-90">{caption}</p>}
  </div>
));

AudioTrackCard.displayName = 'AudioTrackCard';

const PollCard = memo<{
  poll: PollData;
  currentUserId: string;
  isOut?: boolean;
  onVote?: (optionId: string) => void;
}>(({ poll, currentUserId, isOut = false, onVote }) => {
  const totalVotes = poll.options.reduce((sum, o) => sum + o.voterIds.length, 0);
  const myVoteOptId = poll.options.find((o) => o.voterIds.includes(currentUserId))?.id;

  return (
    <div className="min-w-[230px] max-w-[340px] space-y-2 py-0.5">
      <div className="text-[14px] font-bold leading-snug">{poll.question}</div>
      <div className="text-[11px] opacity-65">استطلاع رأي</div>
      <div className="space-y-1.5">
        {poll.options.map((opt) => {
          const votes = opt.voterIds.length;
          const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const selected = opt.id === myVoteOptId;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onVote?.(opt.id);
              }}
              className={`relative flex w-full items-center justify-between gap-2 overflow-hidden rounded-xl border px-3 py-2 text-right text-[13px] font-semibold transition active:scale-[0.985] ${
                selected
                  ? 'border-[#007aff] bg-[#007aff]/12 text-[#007aff] dark:border-sky-400 dark:text-sky-300'
                  : isOut
                    ? 'border-black/10 bg-black/5 dark:border-white/15 dark:bg-white/10'
                    : 'border-slate-900/10 bg-slate-900/4 dark:border-white/12 dark:bg-white/6'
              }`}
            >
              {totalVotes > 0 && (
                <div
                  className={`pointer-events-none absolute inset-y-0 right-0 transition-all duration-300 ${
                    selected ? 'bg-[#007aff]/18 dark:bg-sky-400/20' : 'bg-slate-900/7 dark:bg-white/8'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5 truncate">
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    selected
                      ? 'border-[#007aff] bg-[#007aff] text-white'
                      : 'border-slate-400/60 dark:border-white/30'
                  }`}
                >
                  {selected && <Check className="h-2.5 w-2.5" />}
                </span>
                <span className="truncate">{opt.label}</span>
              </span>
              {totalVotes > 0 && (
                <span className="sg-tabular relative z-10 shrink-0 text-[11px] opacity-80">
                  {pct}% ({votes})
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="sg-tabular text-[11px] opacity-65">
        {totalVotes === 0 ? 'لا توجد أصوات بعد — اضغط للتصويت' : `${totalVotes} صوت`}
      </div>
    </div>
  );
});

PollCard.displayName = 'PollCard';

const GiftCardBubble = memo<{
  giftCard: NonNullable<SGMessage['giftCard']>;
  onViewGift?: () => void;
}>(({ giftCard, onViewGift }) => {
  const isBoost = giftCard.kind === 'boost';
  const isStars = giftCard.kind === 'stars';
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onViewGift?.();
      }}
      className="flex min-w-[210px] max-w-[280px] flex-col items-center gap-2 rounded-2xl bg-gradient-to-b from-white/10 to-black/20 p-3.5 text-center ring-1 ring-white/15"
    >
      {isBoost ? (
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-lg shadow-violet-500/35">
          <Zap className="h-8 w-8 fill-white" />
        </div>
      ) : isStars ? (
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-lg shadow-amber-500/35">
          <Star className="h-8 w-8 fill-white" />
        </div>
      ) : (
        <GiftArt
          iconKey={giftCard.iconKey}
          rarity={giftCard.rarity}
          size="lg"
          backdropGradient={giftCard.backdropGradient}
          customImageUrl={giftCard.customImageUrl}
          customEmoji={giftCard.customEmoji}
        />
      )}
      <div className="space-y-0.5">
        <div className="text-[14px] font-bold">{giftCard.title}</div>
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10.5px] font-semibold">
          {!isBoost && !isStars && (
            <span className="rounded-full bg-white/12 px-2 py-0.5 text-sky-300">
              {getRarityLabel(giftCard.rarity)}
            </span>
          )}
          {giftCard.serialNumber && (
            <span dir="ltr" className="sg-tabular rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-300">
              {giftCard.serialNumber}
            </span>
          )}
        </div>
      </div>
      {giftCard.note && (
        <p className="w-full rounded-xl bg-black/20 px-2.5 py-1.5 text-[11.5px] leading-snug opacity-90">
          <AppleEmojiText text={giftCard.note} />
        </p>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onViewGift?.();
        }}
        className="flex h-8 w-full items-center justify-center gap-1.5 rounded-xl bg-[#2AABEE] px-3 text-[11.5px] font-bold text-white shadow transition active:scale-95"
      >
        {isBoost ? <Zap className="h-3.5 w-3.5" /> : <Gift className="h-3.5 w-3.5" />}
        <span>{isBoost ? 'عرض القناة' : 'عرض الهدية'}</span>
      </button>
    </div>
  );
});

GiftCardBubble.displayName = 'GiftCardBubble';

const ChannelPostCard = memo<{
  msg: SGMessage;
  channel: SGChat;
  stickerObj?: SGSticker;
  currentUserId: string;
  fontSize: number;
  isPinned: boolean;
  selectMode: boolean;
  isSelected: boolean;
  onToggleSelect: () => void;
  onOpenContextMenu: () => void;
  onReact: (emoji: string) => void;
  onShare: () => void;
  onOpenImage: (url: string) => void;
  onOpenMention?: (handle: string) => void;
  onBotButtonClick?: (action: string, label: string) => void;
  onVotePoll?: (optionId: string) => void;
  onStickerTap?: (msg: SGMessage) => void;
  onOpenGiftView?: () => void;
  activeAudioTrackId?: string | null;
  isAudioPlaying?: boolean;
  audioCurrentTime?: number;
  audioDuration?: number;
  onPlayAudio?: (track: AudioTrack) => void;
  onSeekAudio?: (pct: number) => void;
}>(
  ({
    msg,
    channel,
    stickerObj,
    currentUserId,
    fontSize,
    isPinned,
    selectMode,
    isSelected,
    onToggleSelect,
    onOpenContextMenu,
    onReact,
    onShare,
    onOpenImage,
    onOpenMention,
    onBotButtonClick,
    onVotePoll,
    onStickerTap,
    onOpenGiftView,
    activeAudioTrackId,
    isAudioPlaying,
    audioCurrentTime,
    audioDuration,
    onPlayAudio,
    onSeekAudio,
  }) => {
    if (msg.kind === 'system') {
      return (
        <div className="my-2 flex justify-center">
          <span className="sg-date-pill rounded-full px-3.5 py-1 text-[11.5px] font-medium">
            {msg.text}
          </span>
        </div>
      );
    }

    const mapLink = msg.kind === 'location' ? safeMapsUrl(msg.latitude, msg.longitude) : null;

    return (
      <div className="mx-auto my-2 flex w-full max-w-2xl items-start gap-2.5">
        {selectMode && (
          <button
            type="button"
            onClick={onToggleSelect}
            className={`mt-4 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
              isSelected ? 'border-[#007aff] bg-[#007aff] text-white' : 'border-slate-400/70'
            }`}
          >
            {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </button>
        )}

        <article
          onClick={() => (selectMode ? onToggleSelect() : onOpenContextMenu())}
          onContextMenu={(e) => {
            e.preventDefault();
            onOpenContextMenu();
          }}
          className="sg-card-solid sg-no-select w-full cursor-pointer overflow-hidden rounded-[22px] shadow-sm transition active:scale-[0.995]"
        >
          <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
            <div className="flex min-w-0 items-center gap-2">
              <Avatar
                name={channel.title}
                imageUrl={channel.avatarUrl}
                gradient={channel.avatarGradient}
                size="xs"
                kind="channel"
              />
              <div className="flex min-w-0 items-center gap-1">
                <span className="truncate text-[13.5px] font-bold text-[#007aff] dark:text-sky-400">
                  {channel.title}
                </span>
                <VerifiedBadge badge={channel.badge} size="sm" />
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-slate-400">
              {isPinned && <Pin className="h-3 w-3 text-[#007aff]" />}
              {msg.forwardedFrom && <span className="text-sky-500">محوّل</span>}
            </div>
          </div>

          {msg.kind === 'image' && msg.mediaUrl && (
            <img
              src={msg.mediaUrl}
              alt={msg.text || 'منشور'}
              referrerPolicy="no-referrer"
              loading="lazy"
              onClick={(e) => {
                e.stopPropagation();
                onOpenImage(msg.mediaUrl!);
              }}
              className="max-h-96 w-full object-cover"
            />
          )}

          {msg.kind === 'video' && msg.mediaUrl && (
            <video
              src={msg.mediaUrl}
              controls
              playsInline
              preload="metadata"
              onClick={(e) => e.stopPropagation()}
              className="max-h-96 w-full bg-black object-contain"
            />
          )}

          <div className="px-4 py-2.5">
            {msg.kind === 'sticker' ? (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  onStickerTap?.(msg);
                }}
                className="flex cursor-pointer justify-center py-2"
              >
                <StickerArt
                  sticker={
                    stickerObj || {
                      emoji: msg.stickerEmoji || '🔥',
                      label: msg.stickerLabel || '',
                      bgColor: '#007aff',
                    }
                  }
                  size="lg"
                />
              </div>
            ) : msg.kind === 'audio' && msg.mediaUrl ? (
              <AudioTrackCard
                title={msg.audioTitle || msg.fileName || 'مقطع صوتي'}
                artist={msg.audioArtist || channel.title}
                duration={msg.voiceDuration}
                caption={msg.text}
                isOut={false}
                isPlaying={Boolean(activeAudioTrackId === msg.id && isAudioPlaying)}
                onTogglePlay={() =>
                  onPlayAudio?.({
                    id: msg.id,
                    url: msg.mediaUrl!,
                    title: msg.audioTitle || msg.fileName || 'مقطع صوتي',
                    artist: msg.audioArtist || channel.title,
                    duration: msg.voiceDuration,
                  })
                }
              />
            ) : msg.kind === 'voice' ? (
              <VoicePlayer
                seed={msg.id}
                url={msg.mediaUrl}
                duration={msg.voiceDuration}
                fileSize={msg.fileSize}
                isOut={false}
                isGlobalActive={activeAudioTrackId === msg.id}
                globalPlaying={Boolean(isAudioPlaying)}
                globalCurrentTime={audioCurrentTime}
                globalDuration={audioDuration}
                onGlobalToggle={
                  onPlayAudio && msg.mediaUrl
                    ? () =>
                        onPlayAudio({
                          id: msg.id,
                          url: msg.mediaUrl!,
                          title: 'رسالة صوتية',
                          artist: channel.title,
                          duration: msg.voiceDuration,
                          isVoice: true,
                        })
                    : undefined
                }
                onGlobalSeek={onSeekAudio}
              />
            ) : msg.kind === 'file' ? (
              <a
                href={msg.mediaUrl}
                download={msg.fileName || 'file'}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-3 rounded-2xl bg-slate-900/5 p-3 dark:bg-white/8"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#007aff] text-white">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold">{msg.fileName || 'ملف مرفق'}</div>
                  <div className="sg-tabular text-xs opacity-65">{formatFileSize(msg.fileSize)}</div>
                </div>
                <Download className="h-4.5 w-4.5 opacity-70" />
              </a>
            ) : msg.kind === 'location' && mapLink ? (
              <a
                href={mapLink}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-3 rounded-2xl bg-emerald-500/10 p-3 text-emerald-700 dark:text-emerald-300"
              >
                <MapPin className="h-6 w-6 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold">{msg.text || 'موقع مشترك'}</div>
                  <div className="sg-ltr sg-tabular text-right text-[11px] opacity-75">
                    {msg.latitude?.toFixed(5)}, {msg.longitude?.toFixed(5)}
                  </div>
                </div>
              </a>
            ) : msg.giftCard ? (
              <div className="flex justify-center py-1">
                <GiftCardBubble giftCard={msg.giftCard} onViewGift={onOpenGiftView} />
              </div>
            ) : msg.poll ? (
              <PollCard poll={msg.poll} currentUserId={currentUserId} onVote={onVotePoll} />
            ) : (
              msg.text && (
                <p
                  className="whitespace-pre-wrap break-words leading-relaxed"
                  style={{ fontSize: `${fontSize}px` }}
                >
                  {renderRichMessageText(msg.text, onOpenMention)}
                </p>
              )
            )}

            {msg.inlineButtons && msg.inlineButtons.length > 0 && (
              <div className="mt-2.5 flex flex-col gap-1.5">
                {msg.inlineButtons.map((btn) => (
                  <button
                    key={btn.action}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onBotButtonClick?.(btn.action, btn.label);
                    }}
                    className="flex h-9 w-full items-center justify-center rounded-xl bg-[#007aff]/10 px-3 text-[13px] font-bold text-[#007aff] transition hover:bg-[#007aff]/18 active:scale-[0.985] dark:bg-sky-500/15 dark:text-sky-300"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            )}

            {msg.reactions && msg.reactions.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {msg.reactions.map((r) => {
                  const mine = r.userIds.includes(currentUserId);
                  return (
                    <button
                      key={r.emoji}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onReact(r.emoji);
                      }}
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition active:scale-95 ${
                        mine
                          ? 'bg-[#007aff] text-white'
                          : 'bg-slate-900/6 text-slate-800 dark:bg-white/10 dark:text-slate-100'
                      }`}
                    >
                      <AppleEmoji emoji={r.emoji} size={15} />
                      <span className="sg-tabular">{r.userIds.length}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sg-glass-hairline)] pt-2 text-[11.5px] text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onShare();
                  }}
                  className="flex items-center gap-1 rounded-lg px-2 py-1 font-semibold text-[#2AABEE] transition hover:bg-sky-500/10"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>مشاركة</span>
                </button>
                {channel.reactionsEnabled !== false && (
                  <div className="flex items-center gap-0.5 pr-1">
                    {(channel.allowedReactions && channel.allowedReactions.length > 0
                      ? channel.allowedReactions.slice(0, 4)
                      : ['❤️', '🔥', '👍']
                    ).map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReact(em);
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-slate-900/6 active:scale-90 dark:hover:bg-white/10"
                      >
                        <AppleEmoji emoji={em} size={17} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {channel.signMessages && msg.senderName && (
                  <span className="truncate font-semibold text-[#2AABEE]/90">{msg.senderName}</span>
                )}
                {msg.isEdited && <span>معدّلة</span>}
                <span className="sg-tabular inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" />
                  {Math.max(1, msg.viewsCount || msg.readBy.length || 1)}
                </span>
                <span className="sg-tabular">{fmtMsgTime(msg.createdAt)}</span>
              </div>
            </div>
          </div>
        </article>
      </div>
    );
  }
);

ChannelPostCard.displayName = 'ChannelPostCard';

interface MessageItemProps {
  msg: SGMessage;
  sender?: SGUser;
  stickerObj?: SGSticker;
  isOut: boolean;
  isGroup: boolean;
  bubbleStyle: BubbleStyle;
  showTail: boolean;
  showAvatar: boolean;
  showSenderName: boolean;
  currentUserId: string;
  fontSize: number;
  isPinned: boolean;
  hideReadReceipts: boolean;
  selectMode: boolean;
  isSelected: boolean;
  onToggleSelect: () => void;
  onReply: () => void;
  onOpenContextMenu: () => void;
  onReact: (emoji: string) => void;
  onOpenImage: (url: string) => void;
  onOpenMention?: (handle: string) => void;
  onBotButtonClick?: (action: string, label: string) => void;
  onVotePoll?: (optionId: string) => void;
  onStickerTap?: (msg: SGMessage) => void;
  onOpenGiftView?: () => void;
  activeAudioTrackId?: string | null;
  isAudioPlaying?: boolean;
  audioCurrentTime?: number;
  audioDuration?: number;
  onPlayAudio?: (track: AudioTrack) => void;
  onSeekAudio?: (pct: number) => void;
  replyTarget?: SGMessage;
}

const MessageItem = memo<MessageItemProps>(
  ({
    msg,
    sender,
    stickerObj,
    isOut,
    isGroup,
    bubbleStyle,
    showTail,
    showAvatar,
    showSenderName,
    currentUserId,
    fontSize,
    isPinned,
    hideReadReceipts,
    selectMode,
    isSelected,
    onToggleSelect,
    onReply,
    onOpenContextMenu,
    onReact,
    onOpenImage,
    onOpenMention,
    onBotButtonClick,
    onVotePoll,
    onStickerTap,
    onOpenGiftView,
    activeAudioTrackId,
    isAudioPlaying,
    audioCurrentTime,
    audioDuration,
    onPlayAudio,
    onSeekAudio,
    replyTarget,
  }) => {
    const startXRef = useRef<number | null>(null);
    const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [swipeX, setSwipeX] = useState(0);

    if (msg.kind === 'system') {
      return (
        <div className="my-2 flex justify-center">
          <span className="sg-date-pill rounded-full px-3.5 py-1 text-[11.5px] font-medium">
            {msg.text}
          </span>
        </div>
      );
    }

    const isSticker = msg.kind === 'sticker';
    const isRead =
      !hideReadReceipts &&
      (msg.deliveryStatus === 'read' || msg.readBy.some((id) => id !== msg.senderId));
    const isSending = msg.deliveryStatus === 'sending';
    const mapLink = msg.kind === 'location' ? safeMapsUrl(msg.latitude, msg.longitude) : null;

    const radiusClass =
      bubbleStyle === 'rounded'
        ? 'rounded-[24px]'
        : bubbleStyle === 'classic'
          ? 'rounded-[14px]'
          : 'rounded-[18px]';
    const withTail = bubbleStyle !== 'rounded' && showTail && !isSticker;

    const clearPress = () => {
      if (pressTimerRef.current) {
        clearTimeout(pressTimerRef.current);
        pressTimerRef.current = null;
      }
    };

    const handleTouchStart = (e: React.TouchEvent) => {
      if (selectMode) return;
      startXRef.current = e.touches[0].clientX;
      pressTimerRef.current = setTimeout(() => onOpenContextMenu(), 450);
    };

    const handleTouchMove = (e: React.TouchEvent) => {
      if (selectMode || startXRef.current === null) return;
      const dx = e.touches[0].clientX - startXRef.current;
      if (Math.abs(dx) > 10) clearPress();
      const clamped = Math.max(-72, Math.min(72, dx));
      if (Math.abs(dx) > 8) setSwipeX(clamped);
    };

    const handleTouchEnd = () => {
      clearPress();
      if (Math.abs(swipeX) > 48) onReply();
      setSwipeX(0);
      startXRef.current = null;
    };

    return (
      <div
        className={`sg-message-row relative flex w-full items-end gap-2 ${
          isOut ? 'justify-start' : 'justify-end'
        } ${showTail ? 'mb-1.5' : 'mb-0.5'}`}
      >
        {selectMode && (
          <button
            type="button"
            onClick={onToggleSelect}
            className={`mb-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
              isSelected ? 'border-[#007aff] bg-[#007aff] text-white' : 'border-slate-400/70'
            }`}
          >
            {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
          </button>
        )}

        {!isOut && isGroup && (
          <div className="w-8 shrink-0">
            {showAvatar && (
              <Avatar
                name={sender?.name || msg.senderName}
                imageUrl={sender?.avatarUrl}
                gradient={sender?.avatarGradient || 'from-sky-500 to-indigo-600'}
                size="xs"
              />
            )}
          </div>
        )}

        <div
          className={`relative flex max-w-[82%] flex-col sm:max-w-[68%] ${
            isOut ? 'items-start' : 'items-end'
          }`}
        >
          {Math.abs(swipeX) > 18 && (
            <div
              className={`absolute top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/45 text-white ${
                swipeX > 0 ? '-left-10' : '-right-10'
              }`}
              style={{ opacity: Math.min(1, Math.abs(swipeX) / 48) }}
            >
              <Reply className="h-4 w-4" />
            </div>
          )}

          <div
            onClick={(e) => {
              e.stopPropagation();
              if (selectMode) onToggleSelect();
              else onOpenContextMenu();
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              onOpenContextMenu();
            }}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            style={{
              transform: swipeX !== 0 ? `translateX(${swipeX}px)` : undefined,
              transition: swipeX === 0 ? 'transform 160ms ease-out' : 'none',
            }}
            className={`relative cursor-pointer ${
              isSticker
                ? 'sg-sticker-enter'
                : `${radiusClass} px-3.5 py-2 ${
                    isOut
                      ? `sg-bubble-out ${withTail ? 'rounded-br-[5px]' : ''}`
                      : `sg-bubble-in ${withTail ? 'rounded-bl-[5px]' : ''}`
                  }`
            }`}
          >
            {withTail && (
              <svg
                width="10"
                height="14"
                viewBox="0 0 10 14"
                className={`pointer-events-none absolute bottom-0 ${
                  isOut
                    ? '-right-[6px] text-[var(--sg-bubble-out)]'
                    : '-left-[6px] -scale-x-100 text-[var(--sg-bubble-in)]'
                }`}
              >
                <path d="M0 0 C1 8 4 12 10 14 L0 14 Z" fill="currentColor" />
              </svg>
            )}

            {msg.forwardedFrom && !isSticker && (
              <div className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-300">
                <Forward className="h-3 w-3" />
                <span>محوّلة من {msg.forwardedFrom}</span>
              </div>
            )}

            {showSenderName && !isOut && !isSticker && (
              <div
                className={`mb-0.5 flex items-center gap-1 text-[12px] font-bold ${senderColor(msg.senderId)}`}
              >
                <span>{msg.senderName}</span>
                <VerifiedBadge badge={msg.senderBadge} size="sm" />
              </div>
            )}

            {msg.replyToId && !isSticker && (() => {
              const rKind = msg.replyToKind || replyTarget?.kind;
              const rMediaUrl = msg.replyToMediaUrl || replyTarget?.mediaUrl;
              const rGiftIcon = msg.replyToGiftIconKey || replyTarget?.giftCard?.iconKey;
              const rGiftImg = replyTarget?.giftCard?.customImageUrl;
              const isMediaImg = rKind === 'image' && Boolean(rMediaUrl);
              const isMediaVid = rKind === 'video' && Boolean(rMediaUrl);
              const isGiftReply = Boolean(rGiftIcon || rGiftImg || replyTarget?.giftCard);
              const caption =
                msg.replyToText ||
                (isMediaImg
                  ? 'صورة'
                  : isMediaVid
                    ? 'فيديو'
                    : isGiftReply
                      ? replyTarget?.giftCard?.title || 'هدية'
                      : 'رسالة');
              return (
                <div className="mb-1.5 flex items-center gap-2 rounded-xl border-r-2 border-[#2AABEE] bg-sky-500/12 px-2 py-1.5 text-[11.5px]">
                  {(isMediaImg || isMediaVid || isGiftReply) && (
                    <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/25">
                      {isMediaImg ? (
                        <img
                          src={rMediaUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 object-cover"
                        />
                      ) : isMediaVid ? (
                        <>
                          <video
                            src={rMediaUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-9 w-9 object-cover"
                          />
                          <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                            <Play className="h-3.5 w-3.5 fill-white text-white" />
                          </span>
                        </>
                      ) : (
                        <GiftArt
                          iconKey={rGiftIcon}
                          rarity={replyTarget?.giftCard?.rarity}
                          size="xs"
                          customImageUrl={rGiftImg}
                          animated={false}
                        />
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-sky-600 dark:text-sky-300">
                      {msg.replyToSender || replyTarget?.senderName || 'رد'}
                    </div>
                    <div className="truncate opacity-80">{caption}</div>
                  </div>
                </div>
              );
            })()}

            {isSticker ? (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (selectMode) onToggleSelect();
                  else onStickerTap?.(msg);
                }}
                className="flex cursor-pointer flex-col items-center"
              >
                <StickerArt
                  sticker={
                    stickerObj || {
                      emoji: msg.stickerEmoji || '🔥',
                      label: msg.stickerLabel || '',
                      bgColor: '#007aff',
                    }
                  }
                  size="lg"
                />
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-slate-900/60 px-2 py-0.5 text-[10.5px] text-white">
                  <span className="sg-tabular">{fmtMsgTime(msg.createdAt)}</span>
                  {isOut &&
                    (isSending ? (
                      <Clock className="h-3 w-3" />
                    ) : isRead ? (
                      <CheckCheck className="h-3.5 w-3.5 text-[#38BDF8]" />
                    ) : (
                      <Check className="h-3 w-3" />
                    ))}
                </span>
              </div>
            ) : msg.kind === 'audio' && msg.mediaUrl ? (
              <AudioTrackCard
                title={msg.audioTitle || msg.fileName || 'مقطع صوتي'}
                artist={msg.audioArtist || msg.senderName}
                duration={msg.voiceDuration}
                caption={msg.text}
                isOut={isOut}
                isPlaying={Boolean(activeAudioTrackId === msg.id && isAudioPlaying)}
                onTogglePlay={() =>
                  onPlayAudio?.({
                    id: msg.id,
                    url: msg.mediaUrl!,
                    title: msg.audioTitle || msg.fileName || 'مقطع صوتي',
                    artist: msg.audioArtist || msg.senderName,
                    duration: msg.voiceDuration,
                  })
                }
              />
            ) : msg.kind === 'image' && msg.mediaUrl ? (
              <div>
                <img
                  src={msg.mediaUrl}
                  alt={msg.text || 'صورة'}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenImage(msg.mediaUrl!);
                  }}
                  className="mb-1.5 max-h-72 w-full rounded-2xl object-cover"
                />
                {msg.text && (
                  <p
                    className="whitespace-pre-wrap break-words leading-relaxed"
                    style={{ fontSize: `${fontSize}px` }}
                  >
                    {renderRichMessageText(msg.text, onOpenMention)}
                  </p>
                )}
              </div>
            ) : msg.kind === 'video' && msg.mediaUrl ? (
              <div>
                <video
                  src={msg.mediaUrl}
                  controls
                  playsInline
                  preload="metadata"
                  onClick={(e) => e.stopPropagation()}
                  className="mb-1.5 max-h-72 w-full rounded-2xl bg-black object-contain"
                />
                {msg.text && (
                  <p
                    className="whitespace-pre-wrap break-words leading-relaxed"
                    style={{ fontSize: `${fontSize}px` }}
                  >
                    {renderRichMessageText(msg.text, onOpenMention)}
                  </p>
                )}
              </div>
            ) : msg.kind === 'file' ? (
              <a
                href={msg.mediaUrl}
                download={msg.fileName || 'file'}
                onClick={(e) => e.stopPropagation()}
                className="flex min-w-[205px] items-center gap-3 rounded-xl bg-slate-900/6 p-2 dark:bg-white/8"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#007aff] text-white">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold">{msg.fileName || 'ملف مرفق'}</div>
                  <div className="sg-tabular text-[11px] opacity-70">
                    {formatFileSize(msg.fileSize)}
                  </div>
                </div>
                <Download className="h-4 w-4 shrink-0 opacity-70" />
              </a>
            ) : msg.kind === 'location' && mapLink ? (
              <a
                href={mapLink}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex min-w-[200px] items-center gap-2.5 rounded-xl bg-emerald-500/12 p-2.5 text-emerald-700 dark:text-emerald-300"
              >
                <MapPin className="h-5 w-5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold">{msg.text || 'موقعي الحالي'}</div>
                  <div className="sg-ltr sg-tabular text-right text-[10.5px] opacity-75">
                    {msg.latitude?.toFixed(4)}, {msg.longitude?.toFixed(4)}
                  </div>
                </div>
              </a>
            ) : msg.kind === 'voice' ? (
              <VoicePlayer
                seed={msg.id}
                url={msg.mediaUrl}
                duration={msg.voiceDuration}
                fileSize={msg.fileSize}
                isOut={isOut}
                isGlobalActive={activeAudioTrackId === msg.id}
                globalPlaying={Boolean(isAudioPlaying)}
                globalCurrentTime={audioCurrentTime}
                globalDuration={audioDuration}
                onGlobalToggle={
                  onPlayAudio && msg.mediaUrl
                    ? () =>
                        onPlayAudio({
                          id: msg.id,
                          url: msg.mediaUrl!,
                          title: 'رسالة صوتية',
                          artist: msg.senderName,
                          duration: msg.voiceDuration,
                          isVoice: true,
                        })
                    : undefined
                }
                onGlobalSeek={onSeekAudio}
              />
            ) : msg.giftCard ? (
              <GiftCardBubble giftCard={msg.giftCard} onViewGift={onOpenGiftView} />
            ) : msg.poll ? (
              <PollCard
                poll={msg.poll}
                currentUserId={currentUserId}
                isOut={isOut}
                onVote={onVotePoll}
              />
            ) : (
              <p
                className="whitespace-pre-wrap break-words leading-relaxed"
                style={{ fontSize: `${fontSize}px` }}
              >
                {renderRichMessageText(msg.text, onOpenMention)}
              </p>
            )}

            {!isSticker && (
              <div className="mt-1 flex items-center justify-end gap-1.5 text-[10.5px] opacity-65">
                {isPinned && <Pin className="h-3 w-3" />}
                {msg.isEdited && <span>معدّلة</span>}
                <span className="sg-tabular">{fmtMsgTime(msg.createdAt)}</span>
                {isOut &&
                  (isSending ? (
                    <Clock className="h-3 w-3" />
                  ) : isRead ? (
                    <CheckCheck className="h-3.5 w-3.5 text-[#2AABEE] dark:text-[#38BDF8]" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  ))}
              </div>
            )}
          </div>

          {msg.reactions && msg.reactions.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1 px-1">
              {msg.reactions.map((r) => {
                const mine = r.userIds.includes(currentUserId);
                return (
                  <button
                    key={r.emoji}
                    type="button"
                    onClick={() => onReact(r.emoji)}
                    className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs transition active:scale-95 ${
                      mine
                        ? 'bg-[#007aff] text-white'
                        : 'sg-chip-solid text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <AppleEmoji emoji={r.emoji} size={15} />
                    {r.userIds.length > 0 && (
                      <span className="sg-tabular text-[11px] font-semibold">
                        {r.userIds.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {msg.inlineButtons && msg.inlineButtons.length > 0 && onBotButtonClick && (
            <div className="mt-1.5 flex w-full min-w-[220px] flex-col gap-1.5">
              {msg.inlineButtons.map((btn) => (
                <button
                  key={btn.action}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onBotButtonClick(btn.action, btn.label);
                  }}
                  className="sg-chip-solid flex h-10 w-full items-center justify-center rounded-2xl px-4 text-[13.5px] font-bold text-[#007aff] shadow-sm transition hover:bg-[#007aff]/12 active:scale-[0.98] dark:text-sky-300"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
);

MessageItem.displayName = 'MessageItem';

export const ChatWindow: React.FC<ChatWindowProps> = ({
  chat,
  currentUser,
  users,
  messages,
  stickers,
  recentStickerIds = [],
  typingText,
  theme,
  wallpaper,
  customWallpaper,
  fontSize,
  bubbleStyle,
  privacy,
  dmBlockedReason,
  activeAudioTrackId,
  isAudioPlaying,
  audioCurrentTime,
  audioDuration,
  onPlayAudio,
  onSeekAudio,
  onPinProfileMusic,
  onBack,
  onOpenInfo,
  onToggleMuteChat,
  onSendMessage,
  onCreateStickerPack,
  onAddStickerToPack,
  onDeleteStickerPack,
  onSaveStickerPack,
  onEditMessage,
  onDeleteMessage,
  onDeleteMultipleMessages,
  onReactMessage,
  onPinMessage,
  onForwardMessage,
  onForwardMultiple,
  onTyping,
  onOpenImage,
  onOpenMention,
  onJoinChannel,
  onBotButtonClick,
  onVotePoll,
  onNotify,
}) => {
  const [text, setText] = useState('');
  const [showStickers, setShowStickers] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [contextMsg, setContextMsg] = useState<SGMessage | null>(null);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<SGMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<SGMessage | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);
  const [pendingAudio, setPendingAudio] = useState<{
    dataUrl: string;
    fileName: string;
    fileSize: number;
    duration?: number;
    initialTitle: string;
    initialArtist: string;
  } | null>(null);
  const [stickerSheetTarget, setStickerSheetTarget] = useState<SGMessage | null>(null);

  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recStartedAtRef = useRef<number>(0);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHoldRecordingRef = useRef<boolean>(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isChannel = chat.type === 'channel';

  const userMap = useMemo(() => {
    const m = new Map<string, SGUser>();
    users.forEach((u) => m.set(u.id, u));
    return m;
  }, [users]);

  const otherUser = useMemo(() => {
    if (chat.type !== 'private') return undefined;
    const oid = chat.memberIds.find((id) => id !== currentUser.id) || chat.memberIds[0];
    return userMap.get(oid);
  }, [chat, currentUser.id, userMap]);

  const title = otherUser ? otherUser.name : chat.title;
  const avatarUrl = otherUser ? otherUser.avatarUrl : chat.avatarUrl;
  const gradient = otherUser ? otherUser.avatarGradient : chat.avatarGradient;
  const badge = otherUser ? otherUser.badge : chat.badge;

  const isChannelMember = !isChannel || chat.memberIds.includes(currentUser.id) || chat.ownerId === currentUser.id;
  const isChannelOwner = chat.ownerId === currentUser.id || currentUser.role === 'developer';
  const myAdminPerms = chat.adminPermissions?.[currentUser.id];
  const canPost =
    !isChannel ||
    isChannelOwner ||
    (chat.adminIds.includes(currentUser.id) && (myAdminPerms?.canPost ?? true));
  const canDeleteOthers =
    isChannelOwner ||
    (chat.adminIds.includes(currentUser.id) && (myAdminPerms?.canDelete ?? true));

  const stickerMap = useMemo(() => {
    const m = new Map<string, SGSticker>();
    stickers.forEach((s) => m.set(s.id, s));
    return m;
  }, [stickers]);

  const filteredMessages = useMemo(() => {
    if (!searchQuery.trim()) return messages;
    const q = searchQuery.toLowerCase();
    return messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [messages, searchQuery]);

  const pinnedMsg = useMemo(
    () => (chat.pinnedMessageId ? messages.find((m) => m.id === chat.pinnedMessageId) : undefined),
    [chat.pinnedMessageId, messages]
  );

  const mentionSuggestions = useMemo(() => {
    if (chat.type !== 'group') return [];
    const match = text.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (!match) return [];
    const q = match[1].toLowerCase();
    return chat.memberIds
      .map((id) => userMap.get(id))
      .filter((u): u is SGUser => Boolean(u && u.id !== currentUser.id))
      .filter((u) => !q || u.username.toLowerCase().startsWith(q) || u.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [chat.type, chat.memberIds, text, userMap, currentUser.id]);

  const insertMention = (username: string) => {
    setText((prev) => prev.replace(/(^|\s)@[a-zA-Z0-9_]*$/, `$1@${username} `));
  };

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [chat.id, messages.length]);

  useEffect(() => {
    setSelectMode(false);
    setSelectedMsgIds([]);
  }, [chat.id]);

  useEffect(() => {
    return () => {
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    };
  }, []);

  const toggleSelectMsg = (id: string) => {
    setSelectedMsgIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleInputChange = (val: string) => {
    setText(val);
    onTyping(Boolean(val.trim()), 'typing');
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => onTyping(false, 'typing'), 1800);
  };

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      return;
    }
    if (editingMsg) {
      onEditMessage(editingMsg.id, trimmed);
      setEditingMsg(null);
      setText('');
      requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }
    onSendMessage({ kind: 'text', text: trimmed, replyTo });
    setText('');
    setReplyTo(null);
    onTyping(false, 'typing');
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleMediaPick = async (file?: File) => {
    if (!file) return;
    setAttachSheetOpen(false);
    if (file.type.startsWith('video/')) {
      if (file.size > 15 * 1024 * 1024) {
        onNotify('حجم الفيديو كبير جداً (الحد الأقصى 15 ميجابايت)');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onSendMessage({
            kind: 'video',
            text: text.trim(),
            mediaUrl: reader.result,
            fileName: file.name,
            fileSize: file.size,
            replyTo,
          });
          setText('');
          setReplyTo(null);
        }
      };
      reader.readAsDataURL(file);
      return;
    }
    setCompressing(true);
    try {
      const dataUrl = await compressImageFile(file, 1280, 0.78);
      onSendMessage({
        kind: 'image',
        text: text.trim(),
        mediaUrl: dataUrl,
        fileName: file.name,
        fileSize: file.size,
        replyTo,
      });
      setText('');
      setReplyTo(null);
    } finally {
      setCompressing(false);
    }
  };

  const handleGenericFile = (file?: File) => {
    if (!file) return;
    setAttachSheetOpen(false);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onSendMessage({
          kind: 'file',
          text: file.name,
          mediaUrl: reader.result,
          fileName: file.name,
          fileSize: file.size,
          replyTo,
        });
        setReplyTo(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAudioPick = (file?: File) => {
    if (!file) return;
    setAttachSheetOpen(false);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const dataUrl = reader.result;
      const baseName = file.name.replace(/\.[^.]+$/, '');
      const parts = baseName.split(/\s*-\s*/);
      const initialArtist = parts.length >= 2 ? parts[0].trim() : '';
      const initialTitle = parts.length >= 2 ? parts.slice(1).join(' - ').trim() : baseName;
      const probe = new Audio(dataUrl);
      probe.onloadedmetadata = () => {
        setPendingAudio({
          dataUrl,
          fileName: file.name,
          fileSize: file.size,
          duration: Number.isFinite(probe.duration) ? Math.round(probe.duration) : undefined,
          initialTitle,
          initialArtist,
        });
      };
      probe.onerror = () => {
        setPendingAudio({
          dataUrl,
          fileName: file.name,
          fileSize: file.size,
          initialTitle,
          initialArtist,
        });
      };
    };
    reader.readAsDataURL(file);
  };

  const handleShareLocation = () => {
    setAttachSheetOpen(false);
    if (!navigator.geolocation) {
      onNotify('المتصفح لا يدعم تحديد الموقع الجغرافي');
      return;
    }
    onNotify('جاري تحديد موقعك...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSendMessage({
          kind: 'location',
          text: 'موقعي الحالي',
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          replyTo,
        });
        setReplyTo(null);
      },
      () => onNotify('تعذر الوصول إلى الموقع — يرجى السماح بالصلاحية'),
      { timeout: 10000 }
    );
  };

  const startRecording = async () => {
    if (recording) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify('متصفحك لا يدعم تسجيل الصوت أو يتطلب إذن الميكروفون');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
      ];
      const supportedMime =
        candidates.find((m) => {
          try {
            return MediaRecorder.isTypeSupported(m);
          } catch {
            return false;
          }
        }) || '';

      const mr = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      recChunksRef.current = [];
      mediaRecRef.current = mr;
      recStartedAtRef.current = Date.now();
      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start(200);
      setRecording(true);
      setRecSec(0);
      onTyping(true, 'recording');
      if (recTimerRef.current) clearInterval(recTimerRef.current);
      recTimerRef.current = setInterval(() => {
        setRecSec(Math.max(1, Math.floor((Date.now() - recStartedAtRef.current) / 1000)));
      }, 300);
    } catch {
      setRecording(false);
      onTyping(false, 'recording');
      onNotify('يرجى السماح بصلاحية الميكروفون لتسجيل الرسائل الصوتية');
    }
  };

  const stopRecording = (send: boolean) => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    const mr = mediaRecRef.current;
    mediaRecRef.current = null;
    const dur = Math.max(1, recSec || Math.floor((Date.now() - recStartedAtRef.current) / 1000));
    setRecording(false);
    isHoldRecordingRef.current = false;
    onTyping(false, 'recording');
    if (!mr) return;

    const finalizeStream = () => {
      try {
        mr.stream?.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
    };

    if (!send) {
      mr.onstop = finalizeStream;
      try {
        if (mr.state !== 'inactive') mr.stop();
      } catch {
        finalizeStream();
      }
      return;
    }

    mr.onstop = () => {
      const mimeType = mr.mimeType || 'audio/webm';
      const chunks = recChunksRef.current;
      recChunksRef.current = [];
      finalizeStream();
      if (chunks.length === 0) {
        onNotify('التسجيل قصير جداً، حاول التحدث لفترة أطول');
        return;
      }
      const blob = new Blob(chunks, { type: mimeType });
      if (blob.size < 120) {
        onNotify('لم يتم التقاط صوت واضح، حاول مرة أخرى');
        return;
      }

      void (async () => {
        const uploadedUrl = await uploadAudioToSupabaseStorage(blob, mimeType);
        if (uploadedUrl) {
          onSendMessage({
            kind: 'voice',
            text: '',
            mediaUrl: uploadedUrl,
            voiceDuration: dur,
            fileSize: blob.size,
            replyTo,
          });
          setReplyTo(null);
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            onSendMessage({
              kind: 'voice',
              text: '',
              mediaUrl: reader.result,
              voiceDuration: dur,
              fileSize: blob.size,
              replyTo,
            });
            setReplyTo(null);
          }
        };
        reader.readAsDataURL(blob);
      })();
    };

    try {
      if (mr.state !== 'inactive') mr.stop();
    } catch {
      finalizeStream();
    }
  };

  const shareChannelPost = (msg: SGMessage) => {
    const channelLink = chat.username ? `\nsg.me/${chat.username}` : '';
    const shareText = `${chat.title}:\n${msg.text || 'منشور على سومرگرام'}${channelLink}`;
    if (navigator.share) {
      navigator.share({ title: chat.title, text: shareText }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(shareText).catch(() => {});
      onNotify('تم نسخ المنشور للمشاركة');
    }
  };

  const wallpaperBg =
    customWallpaper?.dataUrl
      ? undefined
      : wallpaper === 'sumer'
        ? {
            backgroundColor: theme === 'dark' ? '#0E1621' : '#DCE9F8',
            backgroundImage: `url("${theme === 'dark' ? WALLPAPER_DARK_DOODLE_URI : WALLPAPER_LIGHT_DOODLE_URI}")`,
            backgroundSize: '240px 240px',
            backgroundRepeat: 'repeat',
          }
        : wallpaper === 'aurora'
          ? {
              background:
                theme === 'dark'
                  ? 'radial-gradient(circle at 20% 20%, rgba(42,171,238,0.18), transparent 45%), radial-gradient(circle at 80% 80%, rgba(79,70,229,0.2), transparent 50%), #08101c'
                  : 'radial-gradient(circle at 20% 20%, rgba(56,189,248,0.25), transparent 45%), radial-gradient(circle at 80% 80%, rgba(129,140,248,0.2), transparent 50%), #edf4fc',
            }
          : undefined;

  const effectiveOtherLastSeen = useMemo(() => {
    if (!otherUser) return undefined;
    let latestMs = otherUser.lastSeen ? new Date(otherUser.lastSeen).getTime() : 0;
    let latestIso = otherUser.lastSeen;
    if (Number.isNaN(latestMs)) latestMs = 0;
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.senderId === otherUser.id && m.createdAt) {
        const ms = new Date(m.createdAt).getTime();
        if (!Number.isNaN(ms) && ms > latestMs) {
          latestMs = ms;
          latestIso = m.createdAt;
        }
        break;
      }
    }
    return latestIso;
  }, [otherUser, messages]);
  const isOtherOnline = isUserCurrentlyOnline(effectiveOtherLastSeen, otherUser?.isOnline);
  const statusLine =
    chat.type === 'saved'
      ? 'مساحتك السحابية الخاصة'
      : isChannel
        ? `${formatCompactCount(Math.max(1, chat.memberIds.length))} مشترك`
        : chat.type === 'group'
          ? `${formatCompactCount(Math.max(1, chat.memberIds.length))} عضو`
          : otherUser?.isBot
            ? 'بوت'
            : formatLastSeenArabic(effectiveOtherLastSeen, isOtherOnline, privacy.hideLastSeen);

  const renderedRows = useMemo(() => {
    const out: React.ReactNode[] = [];
    let lastDayKey = '';
    for (let i = 0; i < filteredMessages.length; i++) {
      const msg = filteredMessages[i];
      const d = new Date(msg.createdAt);
      const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (dayKey !== lastDayKey && !Number.isNaN(d.getTime())) {
        lastDayKey = dayKey;
        out.push(
          <div key={`sep-${dayKey}-${i}`} className="my-3 flex justify-center">
            <span className="sg-date-pill rounded-full px-3 py-1 text-[11px] font-semibold">
              {formatDateSeparator(msg.createdAt)}
            </span>
          </div>
        );
      }

      if (isChannel) {
        out.push(
          <ChannelPostCard
            key={msg.id}
            msg={msg}
            channel={chat}
            stickerObj={msg.stickerId ? stickerMap.get(msg.stickerId) : undefined}
            currentUserId={currentUser.id}
            fontSize={fontSize}
            isPinned={chat.pinnedMessageId === msg.id}
            selectMode={selectMode}
            isSelected={selectedMsgIds.includes(msg.id)}
            onToggleSelect={() => toggleSelectMsg(msg.id)}
            onOpenContextMenu={() => setContextMsg(msg)}
            onReact={(em) => onReactMessage(msg.id, em)}
            onShare={() => shareChannelPost(msg)}
            onOpenImage={onOpenImage}
            onOpenMention={onOpenMention}
            onBotButtonClick={onBotButtonClick}
            onVotePoll={onVotePoll ? (optId) => onVotePoll(msg.id, optId) : undefined}
            onStickerTap={(m) => setStickerSheetTarget(m)}
            onOpenGiftView={onOpenInfo}
            activeAudioTrackId={activeAudioTrackId}
            isAudioPlaying={isAudioPlaying}
            audioCurrentTime={audioCurrentTime}
            audioDuration={audioDuration}
            onPlayAudio={onPlayAudio}
            onSeekAudio={onSeekAudio}
          />
        );
        continue;
      }

      const prev = filteredMessages[i - 1];
      const next = filteredMessages[i + 1];
      const samePrev =
        prev &&
        prev.kind !== 'system' &&
        prev.senderId === msg.senderId &&
        new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() < 300000;
      const sameNext =
        next &&
        next.kind !== 'system' &&
        next.senderId === msg.senderId &&
        new Date(next.createdAt).getTime() - new Date(msg.createdAt).getTime() < 300000;

      out.push(
        <MessageItem
          key={msg.id}
          msg={msg}
          sender={userMap.get(msg.senderId)}
          stickerObj={msg.stickerId ? stickerMap.get(msg.stickerId) : undefined}
          isOut={msg.senderId === currentUser.id}
          isGroup={chat.type === 'group'}
          bubbleStyle={bubbleStyle}
          showTail={!sameNext}
          showAvatar={!sameNext}
          showSenderName={!samePrev && chat.type === 'group'}
          currentUserId={currentUser.id}
          fontSize={fontSize}
          isPinned={chat.pinnedMessageId === msg.id}
          hideReadReceipts={privacy.hideReadReceipts}
          selectMode={selectMode}
          isSelected={selectedMsgIds.includes(msg.id)}
          onToggleSelect={() => toggleSelectMsg(msg.id)}
          onReply={() => {
            setReplyTo(msg);
            setEditingMsg(null);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
          replyTarget={msg.replyToId ? messages.find((m) => m.id === msg.replyToId) : undefined}
          onOpenContextMenu={() => setContextMsg(msg)}
          onReact={(em) => onReactMessage(msg.id, em)}
          onOpenImage={onOpenImage}
          onOpenMention={onOpenMention}
          onBotButtonClick={onBotButtonClick}
          onVotePoll={onVotePoll ? (optId) => onVotePoll(msg.id, optId) : undefined}
          onStickerTap={(m) => setStickerSheetTarget(m)}
          onOpenGiftView={onOpenInfo}
          activeAudioTrackId={activeAudioTrackId}
          isAudioPlaying={isAudioPlaying}
          audioCurrentTime={audioCurrentTime}
          audioDuration={audioDuration}
          onPlayAudio={onPlayAudio}
          onSeekAudio={onSeekAudio}
        />
      );
    }
    return out;
  }, [
    filteredMessages,
    isChannel,
    chat,
    userMap,
    stickerMap,
    currentUser.id,
    bubbleStyle,
    fontSize,
    privacy.hideReadReceipts,
    selectMode,
    selectedMsgIds,
    activeAudioTrackId,
    isAudioPlaying,
    audioCurrentTime,
    audioDuration,
    onPlayAudio,
    onSeekAudio,
    onReactMessage,
    onOpenImage,
    onOpenMention,
    onBotButtonClick,
    onVotePoll,
  ]);

  const isRecordingActivity = Boolean(typingText && typingText.includes('يسجل'));

  return (
    <section
      className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden"
      style={wallpaperBg}
    >
      {customWallpaper?.dataUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-cover bg-center"
          style={{
            backgroundImage: `url("${customWallpaper.dataUrl}")`,
            filter: `blur(${customWallpaper.blur}px) brightness(${customWallpaper.brightness}%)`,
            transform: customWallpaper.blur > 0 ? 'scale(1.06)' : undefined,
          }}
        />
      )}

      <header className="pt-safe pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-3 pt-2.5 pb-1">
        <button
          type="button"
          onClick={onBack}
          aria-label="رجوع"
          className="sg-glass-strong pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-900 shadow-lg shadow-slate-900/12 transition active:scale-95 dark:text-white dark:shadow-black/35"
        >
          <ArrowRight className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onOpenInfo}
          className="sg-glass-strong pointer-events-auto flex min-w-0 max-w-[66%] flex-col items-center justify-center rounded-full px-5 py-1.5 text-center shadow-lg shadow-slate-900/12 transition active:scale-[0.98] dark:shadow-black/35"
        >
          <div className="flex max-w-full items-center justify-center gap-1">
            <h2 className="truncate text-[14.5px] font-bold leading-tight text-slate-900 dark:text-white">
              <AppleEmojiText text={title} />
            </h2>
            <VerifiedBadge badge={badge} size="sm" />
          </div>
          {typingText ? (
            <div className="flex items-center justify-center gap-1 text-[11px] font-semibold leading-tight text-[#007aff] dark:text-sky-400">
              {isRecordingActivity && <Mic className="h-3 w-3 animate-pulse" />}
              <span>{typingText}</span>
              <span className="inline-flex gap-0.5">
                <span className="sg-typing-dot-1 h-1 w-1 rounded-full bg-[#007aff] dark:bg-sky-400" />
                <span className="sg-typing-dot-2 h-1 w-1 rounded-full bg-[#007aff] dark:bg-sky-400" />
                <span className="sg-typing-dot-3 h-1 w-1 rounded-full bg-[#007aff] dark:bg-sky-400" />
              </span>
            </div>
          ) : (
            <p
              className={`max-w-full truncate text-[11px] font-medium leading-tight ${
                isOtherOnline && !privacy.hideLastSeen && !isChannel && chat.type !== 'group' && chat.type !== 'saved'
                  ? 'text-[#2AABEE]'
                  : 'text-slate-500 dark:text-[#7F91A4]'
              }`}
            >
              {statusLine}
            </p>
          )}
        </button>

        {selectMode ? (
          <button
            type="button"
            onClick={() => {
              setSelectMode(false);
              setSelectedMsgIds([]);
            }}
            className="sg-glass-strong pointer-events-auto flex h-11 shrink-0 items-center justify-center rounded-full px-3.5 text-xs font-bold text-[#007aff] shadow-lg dark:text-sky-400"
          >
            إلغاء
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenInfo}
            aria-label="عرض الملف الشخصي"
            className="pointer-events-auto shrink-0 rounded-full shadow-lg shadow-slate-900/15 transition active:scale-95 dark:shadow-black/35"
          >
            <Avatar
              name={title}
              imageUrl={avatarUrl}
              gradient={gradient}
              size="md"
              isOnline={Boolean(otherUser?.isOnline && !privacy.hideLastSeen)}
              kind={
                chat.type === 'saved'
                  ? 'saved'
                  : isChannel
                    ? 'channel'
                    : chat.type === 'group'
                      ? 'group'
                      : 'user'
              }
            />
          </button>
        )}
      </header>

      {(showSearch || pinnedMsg) && (
        <div className="pt-safe pointer-events-none absolute inset-x-0 top-[62px] z-10 flex flex-col gap-1.5 px-3">
          {showSearch && (
            <div className="sg-glass-strong pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 shadow-lg">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث داخل الرسائل..."
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  setShowSearch(false);
                  setSearchQuery('');
                }}
                className="text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {pinnedMsg && (
            <div className="sg-glass-strong pointer-events-auto flex items-center justify-between gap-2 rounded-2xl px-4 py-1.5 text-xs shadow-md">
              <div className="flex min-w-0 items-center gap-2">
                <Pin className="h-3.5 w-3.5 shrink-0 text-[#007aff]" />
                <div className="min-w-0">
                  <div className="font-semibold text-[#007aff] dark:text-sky-300">رسالة مثبتة</div>
                  <div className="truncate text-slate-600 dark:text-slate-300">
                    {pinnedMsg.kind === 'sticker'
                      ? `ملصق ${pinnedMsg.stickerEmoji || ''}`
                      : pinnedMsg.text || 'وسائط'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onPinMessage(pinnedMsg.id, false)}
                aria-label="إلغاء التثبيت"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-900/6"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      <div
        className={`sg-scrollbar relative z-10 flex-1 overflow-y-auto px-3 pb-3 sm:px-6 ${
          showSearch && pinnedMsg
            ? 'pt-44'
            : showSearch || pinnedMsg
              ? 'pt-32'
              : 'pt-20'
        }`}
      >
        {renderedRows.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            {isChannel ? (
              <span className="sg-glass-btn rounded-full px-5 py-2 text-[13px] font-semibold text-white/90 shadow-md">
                تم إنشاء القناة
              </span>
            ) : (
              <div className="sg-glass-btn rounded-3xl px-6 py-4">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  لا توجد رسائل بعد
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  اسحب أي رسالة للرد السريع أو اضغط مطولاً للخيارات
                </p>
              </div>
            )}
          </div>
        ) : (
          renderedRows
        )}
        {compressing && (
          <div className="my-2 flex justify-center">
            <span className="sg-date-pill rounded-full px-3 py-1 text-xs">
              جاري ضغط الصورة وإرسالها...
            </span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {showStickers && canPost && !selectMode && (
        <div className="z-20 mx-auto w-full max-w-2xl px-3 pb-2">
          <StickerEmojiPanel
            stickers={stickers}
            recentStickerIds={recentStickerIds}
            onPickEmoji={(em) => setText((prev) => prev + em)}
            onSendSticker={(stk) => {
              onSendMessage({
                kind: 'sticker',
                text: '',
                stickerId: stk.id,
                stickerEmoji: stk.emoji,
                stickerLabel: stk.label,
                stickerPackId: stk.packId,
                stickerPackName: stk.packName,
                replyTo,
              });
              setReplyTo(null);
              setShowStickers(false);
            }}
            onCreateStickerPack={onCreateStickerPack}
            onAddStickerToPack={onAddStickerToPack}
            onDeleteStickerPack={onDeleteStickerPack}
            onNotify={onNotify}
            onClose={() => setShowStickers(false)}
          />
        </div>
      )}

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          handleMediaPick(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={(e) => {
          handleMediaPick(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg"
        onChange={(e) => {
          handleAudioPick(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        onChange={(e) => {
          handleGenericFile(e.target.files?.[0]);
          e.target.value = '';
        }}
        className="hidden"
      />

      {selectMode ? (
        <div className="pb-safe z-20 mx-auto w-full max-w-lg shrink-0 px-3 pb-3 pt-1">
          <div className="sg-glass-strong flex items-center justify-between rounded-[26px] px-4 py-2.5 shadow-2xl">
            <button
              type="button"
              disabled={selectedMsgIds.length === 0}
              onClick={() => {
                const picked = messages.filter((m) => selectedMsgIds.includes(m.id));
                if (onForwardMultiple) onForwardMultiple(picked);
                else if (picked[0]) onForwardMessage(picked[0]);
                setSelectMode(false);
                setSelectedMsgIds([]);
              }}
              className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold text-[#007aff] disabled:opacity-40 dark:text-sky-400"
            >
              <Forward className="h-4.5 w-4.5" />
              <span>تحويل ({selectedMsgIds.length})</span>
            </button>
            <button
              type="button"
              disabled={selectedMsgIds.length === 0}
              onClick={() => {
                onDeleteMultipleMessages(selectedMsgIds);
                setSelectMode(false);
                setSelectedMsgIds([]);
              }}
              className="flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold text-rose-500 disabled:opacity-40"
            >
              <Trash2 className="h-4.5 w-4.5" />
              <span>حذف</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="pb-safe z-20 mx-auto w-full max-w-4xl shrink-0 px-3 pb-3 pt-1">
          {isChannel && !isChannelMember && onJoinChannel ? (
            <button
              type="button"
              onClick={onJoinChannel}
              className="sg-glass-strong flex h-12.5 w-full items-center justify-center rounded-[24px] bg-[#007aff]/90 text-[15.5px] font-bold text-white shadow-xl shadow-sky-500/30 transition hover:bg-[#0066d6] active:scale-[0.99]"
            >
              انضمام إلى القناة
            </button>
          ) : !canPost ? (
            <button
              type="button"
              onClick={onToggleMuteChat}
              className="sg-glass-strong flex h-12.5 w-full items-center justify-center gap-2 rounded-[24px] text-[15px] font-bold text-[#007aff] shadow-xl transition active:scale-[0.99] dark:text-sky-400"
            >
              {chat.isMuted ? (
                <>
                  <Bell className="h-4.5 w-4.5" />
                  <span>إلغاء كتم القناة</span>
                </>
              ) : (
                <>
                  <BellOff className="h-4.5 w-4.5" />
                  <span>كتم القناة</span>
                </>
              )}
            </button>
          ) : dmBlockedReason ? (
            <div className="sg-glass-strong flex h-12.5 w-full items-center justify-center rounded-[24px] px-4 text-center text-[13px] font-semibold text-slate-300 shadow-xl">
              {dmBlockedReason}
            </div>
          ) : (
            <div className="sg-glass-strong overflow-hidden rounded-[26px] shadow-xl shadow-slate-900/12">
              {mentionSuggestions.length > 0 && (
                <div className="mb-1.5 max-h-48 overflow-y-auto rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/88 p-1 shadow-lg backdrop-blur-xl dark:bg-slate-900/90">
                  {mentionSuggestions.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => insertMention(u.username)}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-right transition hover:bg-sky-500/12"
                    >
                      <Avatar name={u.name} imageUrl={u.avatarUrl} gradient={u.avatarGradient} size="xs" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] font-semibold">{u.name}</div>
                        <div dir="ltr" className="text-right text-[11px] font-medium text-[#007aff] dark:text-sky-400">
                          @{u.username}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {(replyTo || editingMsg) && (() => {
                const target = editingMsg || replyTo;
                const isImg = target?.kind === 'image' && Boolean(target.mediaUrl);
                const isVid = target?.kind === 'video' && Boolean(target.mediaUrl);
                const isGift =
                  Boolean(target?.giftCard) &&
                  Boolean(target?.giftCard?.iconKey || target?.giftCard?.customImageUrl);
                const previewText =
                  target?.text ||
                  (isImg
                    ? 'صورة'
                    : isVid
                      ? 'فيديو'
                      : isGift
                        ? target?.giftCard?.title || 'هدية'
                        : 'وسائط / ملصق');
                return (
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--sg-glass-hairline)] px-4 py-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {editingMsg ? (
                        <Edit3 className="h-4 w-4 shrink-0 text-[#007aff]" />
                      ) : (
                        <Reply className="h-4 w-4 shrink-0 text-[#007aff]" />
                      )}
                      {(isImg || isVid || isGift) && (
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/25 ring-1 ring-white/15">
                          {isImg ? (
                            <img
                              src={target?.mediaUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="h-9 w-9 object-cover"
                            />
                          ) : isVid ? (
                            <>
                              <video
                                src={target?.mediaUrl}
                                muted
                                playsInline
                                preload="metadata"
                                className="h-9 w-9 object-cover"
                              />
                              <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                                <Play className="h-3.5 w-3.5 fill-white text-white" />
                              </span>
                            </>
                          ) : (
                            <GiftArt
                              iconKey={target?.giftCard?.iconKey}
                              rarity={target?.giftCard?.rarity}
                              size="xs"
                              customImageUrl={target?.giftCard?.customImageUrl}
                              animated={false}
                            />
                          )}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold text-[#007aff] dark:text-sky-300">
                          {editingMsg ? 'تعديل الرسالة' : `رد على ${replyTo?.senderName}`}
                        </div>
                        <div className="truncate text-slate-500 dark:text-slate-400">
                          {previewText}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onTouchStart={(e) => e.preventDefault()}
                      onClick={() => {
                        setReplyTo(null);
                        setEditingMsg(null);
                        if (editingMsg) setText('');
                        inputRef.current?.focus();
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-900/6"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })()}

              {recording ? (
                <div className="flex items-center justify-between gap-3 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => stopRecording(false)}
                    className="flex h-10 items-center gap-1 rounded-xl px-3 text-xs font-semibold text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    إلغاء
                  </button>
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                    <span className="sg-tabular">{fmtDuration(recSec)}</span>
                    <span className="text-xs font-normal opacity-75">يسجل رسالة صوتية...</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => stopRecording(true)}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[#007aff] text-white shadow-md"
                  >
                    <Send className="h-4.5 w-4.5 -scale-x-100" />
                  </button>
                </div>
              ) : (
                <div className="flex items-end gap-1 px-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => setAttachSheetOpen(true)}
                    aria-label="إرفاق وسائط"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-900/6 dark:text-slate-300 dark:hover:bg-white/8"
                  >
                    <Paperclip className="h-5 w-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowStickers((v) => !v)}
                    aria-label="الملصقات والإيموجي"
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${
                      showStickers
                        ? 'bg-[#007aff]/15 text-[#007aff]'
                        : 'text-slate-500 hover:bg-slate-900/6 dark:text-slate-300 dark:hover:bg-white/8'
                    }`}
                  >
                    <Smile className="h-5.5 w-5.5" />
                  </button>

                  <textarea
                    ref={inputRef}
                    rows={1}
                    value={text}
                    onChange={(e) => handleInputChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={isChannel ? 'نشر في القناة...' : 'رسالة...'}
                    className="max-h-28 min-h-[42px] flex-1 resize-none bg-transparent py-2.5 text-[15px] leading-snug text-slate-900 outline-none placeholder:text-slate-500 dark:text-white dark:placeholder:text-slate-400"
                  />

                  {text.trim() ? (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onTouchStart={(e) => e.preventDefault()}
                      onClick={handleSend}
                      aria-label="إرسال"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#007aff] text-white shadow-lg shadow-sky-500/30 transition hover:bg-[#0066d6] active:scale-95"
                    >
                      <Send className="h-5 w-5 -scale-x-100" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onPointerDown={() => {
                        if (recording) return;
                        isHoldRecordingRef.current = false;
                        holdTimerRef.current = setTimeout(() => {
                          isHoldRecordingRef.current = true;
                          void startRecording();
                        }, 260);
                      }}
                      onPointerUp={() => {
                        if (holdTimerRef.current) {
                          clearTimeout(holdTimerRef.current);
                          holdTimerRef.current = null;
                        }
                        if (isHoldRecordingRef.current && recording) {
                          stopRecording(true);
                        } else if (!recording) {
                          void startRecording();
                        }
                      }}
                      onPointerCancel={() => {
                        if (holdTimerRef.current) {
                          clearTimeout(holdTimerRef.current);
                          holdTimerRef.current = null;
                        }
                        if (isHoldRecordingRef.current && recording) {
                          stopRecording(false);
                        }
                      }}
                      aria-label="تسجيل رسالة صوتية (اضغط أو استمر بالضغط)"
                      className="flex h-11 w-11 shrink-0 touch-none items-center justify-center rounded-full text-slate-600 transition active:scale-95 active:bg-rose-500/18 active:text-rose-500 hover:bg-slate-900/6 dark:text-slate-300 dark:hover:bg-white/8"
                    >
                      <Mic className="h-5.5 w-5.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {attachSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 backdrop-blur-xs sm:items-center"
          onClick={() => setAttachSheetOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="sg-sheet-up w-full max-w-sm space-y-2.5">
            <div className="sg-glass-strong overflow-hidden rounded-[26px] shadow-2xl">
              <div className="border-b border-[var(--sg-glass-hairline)] px-4 py-3 text-center text-xs font-semibold text-slate-500 dark:text-slate-400">
                إرفاق في المحادثة
              </div>
              <div className="divide-y divide-[var(--sg-glass-hairline)]">
                <AttachRow
                  icon={<Camera className="h-5 w-5" />}
                  color="bg-sky-500/15 text-sky-500"
                  label="الكاميرا"
                  onClick={() => cameraInputRef.current?.click()}
                />
                <AttachRow
                  icon={<ImageIcon className="h-5 w-5" />}
                  color="bg-emerald-500/15 text-emerald-500"
                  label="ألبوم الصور والفيديو"
                  onClick={() => galleryInputRef.current?.click()}
                />
                <AttachRow
                  icon={<Music className="h-5 w-5" />}
                  color="bg-violet-500/15 text-violet-500"
                  label="أغنية / ملف صوتي"
                  onClick={() => audioInputRef.current?.click()}
                />
                <AttachRow
                  icon={<FileText className="h-5 w-5" />}
                  color="bg-indigo-500/15 text-indigo-500"
                  label="ملف"
                  onClick={() => fileInputRef.current?.click()}
                />
                <AttachRow
                  icon={<MapPin className="h-5 w-5" />}
                  color="bg-rose-500/15 text-rose-500"
                  label="موقع"
                  onClick={handleShareLocation}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAttachSheetOpen(false)}
              className="sg-glass-strong flex h-13 w-full items-center justify-center rounded-[22px] text-[15px] font-bold text-[#007aff] shadow-xl dark:text-sky-400"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {pendingAudio && (
        <AudioSendModal
          fileName={pendingAudio.fileName}
          fileSize={pendingAudio.fileSize}
          duration={pendingAudio.duration}
          initialTitle={pendingAudio.initialTitle}
          initialArtist={pendingAudio.initialArtist}
          onClose={() => setPendingAudio(null)}
          onSend={({ title, artist, caption }) => {
            onSendMessage({
              kind: 'audio',
              text: caption,
              mediaUrl: pendingAudio.dataUrl,
              fileName: pendingAudio.fileName,
              fileSize: pendingAudio.fileSize,
              audioTitle: title,
              audioArtist: artist,
              voiceDuration: pendingAudio.duration,
              replyTo,
            });
            setReplyTo(null);
            setPendingAudio(null);
          }}
        />
      )}

      {stickerSheetTarget && (() => {
        const clickedStk = stickerSheetTarget.stickerId
          ? stickerMap.get(stickerSheetTarget.stickerId)
          : undefined;
        const pId = clickedStk?.packId || stickerSheetTarget.stickerPackId || 'pack-shared';
        const pName = clickedStk?.packName || stickerSheetTarget.stickerPackName || 'حزمة ملصقات';
        const packItems = stickers.filter((s) => s.packId === pId);
        const fallbackItem: SGSticker = clickedStk || {
          id: stickerSheetTarget.stickerId || `stk-${stickerSheetTarget.id}`,
          packId: pId,
          packName: pName,
          emoji: stickerSheetTarget.stickerEmoji || '🔥',
          label: stickerSheetTarget.stickerLabel || '',
          bgColor: '#007aff',
        };
        const displayItems = packItems.length > 0 ? packItems : [fallbackItem];
        const isAlreadySaved = packItems.length > 0;
        return (
          <StickerPackSheet
            packName={pName}
            stickers={displayItems}
            isAlreadySaved={isAlreadySaved}
            onAddPack={() => {
              onSaveStickerPack?.(pId, pName, displayItems);
              onNotify(`تمت إضافة حزمة «${pName}» إلى ملصقاتك`);
            }}
            onSendSticker={(stk) => {
              onSendMessage({
                kind: 'sticker',
                text: '',
                stickerId: stk.id,
                stickerEmoji: stk.emoji,
                stickerLabel: stk.label,
                stickerPackId: stk.packId,
                stickerPackName: stk.packName,
              });
            }}
            onClose={() => setStickerSheetTarget(null)}
          />
        );
      })()}

      {contextMsg && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-slate-950/38 p-5 backdrop-blur-2xl dark:bg-black/58"
          onClick={() => setContextMsg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sg-pop flex w-full max-w-[300px] flex-col items-stretch gap-2.5"
          >
            {(!isChannel || chat.reactionsEnabled !== false) && (
              <div className="sg-glass-strong flex items-center justify-between rounded-full px-2.5 py-1.5 shadow-2xl">
                {(isChannel && chat.allowedReactions && chat.allowedReactions.length > 0
                  ? chat.allowedReactions
                  : CONTEXT_REACTIONS
                ).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      onReactMessage(contextMsg.id, em);
                      setContextMsg(null);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-full transition hover:scale-120 hover:bg-slate-900/8 active:scale-95 dark:hover:bg-white/10"
                  >
                    <AppleEmoji emoji={em} size={24} />
                  </button>
                ))}
              </div>
            )}

            <div className="max-h-52 overflow-y-auto rounded-[20px] shadow-2xl">
              {contextMsg.kind === 'sticker' ? (
                <div className="flex justify-center py-2">
                  <StickerArt
                    sticker={
                      (contextMsg.stickerId ? stickerMap.get(contextMsg.stickerId) : undefined) || {
                        emoji: contextMsg.stickerEmoji || '🔥',
                        label: contextMsg.stickerLabel || '',
                        bgColor: '#007aff',
                      }
                    }
                    size="lg"
                  />
                </div>
              ) : (
                <div
                  className={`rounded-[20px] px-4 py-2.5 shadow-xl ${
                    contextMsg.senderId === currentUser.id
                      ? 'sg-bubble-out'
                      : 'sg-bubble-in'
                  }`}
                >
                  {contextMsg.kind === 'image' && contextMsg.mediaUrl && (
                    <img
                      src={contextMsg.mediaUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="mb-1.5 max-h-36 w-full rounded-xl object-cover"
                    />
                  )}
                  {contextMsg.kind === 'video' && contextMsg.mediaUrl && (
                    <video
                      src={contextMsg.mediaUrl}
                      className="mb-1.5 max-h-36 w-full rounded-xl object-cover"
                      muted
                    />
                  )}
                  {contextMsg.kind === 'voice' ? (
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <Mic className="h-4 w-4 text-[#007aff]" />
                      <span>رسالة صوتية ({fmtDuration(contextMsg.voiceDuration)})</span>
                    </div>
                  ) : contextMsg.kind === 'file' ? (
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <FileText className="h-4 w-4 text-[#007aff]" />
                      <span className="truncate">{contextMsg.fileName || 'ملف مرفق'}</span>
                    </div>
                  ) : contextMsg.kind === 'location' ? (
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <MapPin className="h-4 w-4 text-emerald-500" />
                      <span>{contextMsg.text || 'موقع مشترك'}</span>
                    </div>
                  ) : (
                    contextMsg.text && (
                      <p
                        className="whitespace-pre-wrap break-words leading-relaxed"
                        style={{ fontSize: `${fontSize}px` }}
                      >
                        {renderRichMessageText(contextMsg.text, (h) => {
                          setContextMsg(null);
                          onOpenMention?.(h);
                        })}
                      </p>
                    )
                  )}
                  <div className="mt-1 flex justify-end text-[10.5px] opacity-65">
                    <span className="sg-tabular">{fmtMsgTime(contextMsg.createdAt)}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="sg-glass-strong divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-[22px] shadow-2xl">
              <ContextAction
                icon={<Reply className="h-4.5 w-4.5" />}
                label="رد"
                onClick={() => {
                  setReplyTo(contextMsg);
                  setEditingMsg(null);
                  setContextMsg(null);
                }}
              />
              <ContextAction
                icon={<Forward className="h-4.5 w-4.5" />}
                label="تحويل"
                onClick={() => {
                  onForwardMessage(contextMsg);
                  setContextMsg(null);
                }}
              />
              {contextMsg.text && (
                <ContextAction
                  icon={<Copy className="h-4.5 w-4.5" />}
                  label="نسخ"
                  onClick={() => {
                    navigator.clipboard?.writeText(contextMsg.text).catch(() => {});
                    onNotify('تم نسخ الرسالة');
                    setContextMsg(null);
                  }}
                />
              )}
              {contextMsg.mediaUrl &&
                (contextMsg.kind === 'image' ||
                  contextMsg.kind === 'video' ||
                  contextMsg.kind === 'voice' ||
                  contextMsg.kind === 'audio' ||
                  contextMsg.kind === 'file') && (
                  <ContextAction
                    icon={<Download className="h-4.5 w-4.5 text-[#2AABEE]" />}
                    label={
                      contextMsg.kind === 'image'
                        ? 'حفظ الصورة'
                        : contextMsg.kind === 'video'
                          ? 'حفظ الفيديو'
                          : contextMsg.kind === 'voice'
                            ? 'حفظ البصمة الصوتية'
                            : contextMsg.kind === 'audio'
                              ? 'حفظ الصوت'
                              : 'حفظ الملف'
                    }
                    onClick={async () => {
                      const target = contextMsg;
                      setContextMsg(null);
                      const fileName = getSuggestedMediaFilename(
                        target.kind,
                        target.fileName || target.audioTitle,
                        target.mediaUrl,
                        target.id
                      );
                      const ok = await saveMediaFile(target.mediaUrl!, fileName);
                      const doneLabel =
                        target.kind === 'image'
                          ? 'تم حفظ الصورة'
                          : target.kind === 'video'
                            ? 'تم حفظ الفيديو'
                            : target.kind === 'voice' || target.kind === 'audio'
                              ? 'تم حفظ الصوت'
                              : 'تم حفظ الملف';
                      onNotify(ok ? doneLabel : 'تعذر حفظ الملف');
                    }}
                  />
                )}
              {(contextMsg.senderId === currentUser.id || currentUser.role === 'developer') &&
                contextMsg.kind === 'text' && (
                  <ContextAction
                    icon={<Edit3 className="h-4.5 w-4.5" />}
                    label="تعديل"
                    onClick={() => {
                      setEditingMsg(contextMsg);
                      setText(contextMsg.text);
                      setReplyTo(null);
                      setContextMsg(null);
                    }}
                  />
                )}
              {contextMsg.kind === 'audio' && contextMsg.mediaUrl && onPinProfileMusic && (
                <ContextAction
                  icon={<Music className="h-4.5 w-4.5 text-[#007aff]" />}
                  label="تثبيت في الملف الشخصي"
                  onClick={() => {
                    onPinProfileMusic({
                      id: `pm-${contextMsg.id}`,
                      url: contextMsg.mediaUrl!,
                      title: contextMsg.audioTitle || contextMsg.fileName || 'مقطع صوتي',
                      artist: contextMsg.audioArtist || contextMsg.senderName,
                      duration: contextMsg.voiceDuration,
                    });
                    setContextMsg(null);
                  }}
                />
              )}
              <ContextAction
                icon={<Pin className="h-4.5 w-4.5" />}
                label={chat.pinnedMessageId === contextMsg.id ? 'إلغاء التثبيت' : 'تثبيت'}
                onClick={() => {
                  onPinMessage(contextMsg.id, chat.pinnedMessageId !== contextMsg.id);
                  setContextMsg(null);
                }}
              />
              {(contextMsg.senderId === currentUser.id || canDeleteOthers) && (
                <ContextAction
                  icon={<Trash2 className="h-4.5 w-4.5" />}
                  label="حذف"
                  danger
                  onClick={() => {
                    onDeleteMessage(contextMsg.id);
                    setContextMsg(null);
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

const AttachRow: React.FC<{
  icon: React.ReactNode;
  color: string;
  label: string;
  onClick: () => void;
}> = ({ icon, color, label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex min-h-[54px] w-full items-center gap-3.5 px-5 text-right text-[15px] font-semibold transition hover:bg-slate-900/5 dark:hover:bg-white/8"
  >
    <span className={`flex h-9 w-9 items-center justify-center rounded-2xl ${color}`}>{icon}</span>
    <span>{label}</span>
  </button>
);

const ContextAction: React.FC<{
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
  onClick: () => void;
}> = ({ icon, label, danger, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex min-h-[46px] w-full items-center justify-between px-4 text-right text-[14.5px] font-medium transition hover:bg-slate-900/5 dark:hover:bg-white/8 ${
      danger ? 'text-rose-500' : 'text-slate-900 dark:text-slate-100'
    }`}
  >
    <span>{label}</span>
    <span className={danger ? 'text-rose-500' : 'text-slate-400'}>{icon}</span>
  </button>
);
