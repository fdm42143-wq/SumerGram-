import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Eye,
  Image as ImageIcon,
  MoreHorizontal,
  Pin,
  Search,
  Send,
  Trash2,
  Type,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { STORY_GRADIENTS } from '../data/stickers';
import { AppleEmoji, AppleEmojiText } from '../lib/appleEmoji';
import { compressImageFile, formatDateTime12h, formatTime12h } from '../lib/mediaUtils';
import { uploadVideoToSupabaseStorage } from '../lib/supabaseClient';
import type { SGStory, SGUser } from '../types/sumergram';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

const STORY_QUICK_REACTIONS = ['❤️', '🔥', '😂', '😮', '👏'];

function renderStoryTextWithMentions(
  text: string,
  onOpenMention?: (username: string) => void
): React.ReactNode {
  const parts = text.split(/(@[a-zA-Z0-9_]{3,32})/g);
  return parts.map((part, idx) => {
    if (/^@[a-zA-Z0-9_]{3,32}$/.test(part)) {
      const handle = part.slice(1);
      return (
        <button
          key={`${part}-${idx}`}
          type="button"
          dir="ltr"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onOpenMention?.(handle);
          }}
          className="inline rounded-md bg-sky-500/25 px-1 font-bold text-sky-200 underline decoration-sky-300/70 underline-offset-2 transition hover:bg-sky-500/40"
        >
          {part}
        </button>
      );
    }
    return <React.Fragment key={idx}><AppleEmojiText text={part} /></React.Fragment>;
  });
}

export const StoryViewerModal: React.FC<{
  stories: SGStory[];
  initialIndex: number;
  currentUserId: string;
  users?: SGUser[];
  onMarkViewed?: (storyId: string) => void;
  onReact?: (storyId: string, emoji: string) => void;
  onTogglePin?: (storyId: string) => void;
  onToggleArchive?: (storyId: string) => void;
  onDelete?: (storyId: string) => void;
  onOpenMention?: (username: string) => void;
  onReply?: (story: SGStory, text: string) => void;
  onClose: () => void;
}> = ({
  stories,
  initialIndex,
  currentUserId,
  users = [],
  onMarkViewed,
  onReact,
  onTogglePin,
  onToggleArchive,
  onDelete,
  onOpenMention,
  onReply,
  onClose,
}) => {
  // تقييد العرض على قصص المستخدم الذي تم فتحه فقط حتى لا يعبر تلقائياً إلى غرباء
  // ولا تندمج خطوط التقدم العلوية مع قصص مستخدمين آخرين
  const targetStory = stories[Math.max(0, Math.min(initialIndex, Math.max(0, stories.length - 1)))];
  const targetUserId = targetStory?.userId;

  const activeStories = useMemo(() => {
    if (!targetUserId) return stories;
    return stories.filter((s) => s.userId === targetUserId);
  }, [stories, targetUserId]);

  const resolvedInitialIndex = useMemo(() => {
    if (!targetStory) return 0;
    const found = activeStories.findIndex((s) => s.id === targetStory.id);
    return found >= 0 ? found : 0;
  }, [activeStories, targetStory?.id]);

  const [index, setIndex] = useState(resolvedInitialIndex);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [viewerSearch, setViewerSearch] = useState('');
  const [burstEmoji, setBurstEmoji] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [videoDurationMs, setVideoDurationMs] = useState<number>(60000);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const lastTickRef = useRef(Date.now());

  useEffect(() => {
    setIndex(resolvedInitialIndex);
  }, [resolvedInitialIndex]);

  const safeIndex = Math.max(0, Math.min(index, Math.max(0, activeStories.length - 1)));
  const story = activeStories[safeIndex];

  const goNext = useCallback(() => {
    setMenuOpen(false);
    setConfirmDelete(false);
    if (safeIndex < activeStories.length - 1) {
      setIndex(safeIndex + 1);
      setProgress(0);
      elapsedRef.current = 0;
    } else {
      onClose();
    }
  }, [safeIndex, activeStories.length, onClose]);

  const goPrev = useCallback(() => {
    setMenuOpen(false);
    setConfirmDelete(false);
    if (safeIndex > 0) {
      setIndex(safeIndex - 1);
      setProgress(0);
      elapsedRef.current = 0;
    } else {
      setProgress(0);
      elapsedRef.current = 0;
    }
  }, [safeIndex]);

  useEffect(() => {
    if (story && onMarkViewed) {
      onMarkViewed(story.id);
    }
    elapsedRef.current = 0;
    setProgress(0);
    setVideoDurationMs(60000);
    setMenuOpen(false);
    setConfirmDelete(false);
    setViewersOpen(false);
    setViewerSearch('');
    lastTickRef.current = Date.now();
  }, [story?.id]);

  // Press-and-hold aware timer (video uses actual duration up to 60s)
  useEffect(() => {
    if (!story) return;
    const duration = story.mediaType === 'video' ? videoDurationMs : 6500;
    lastTickRef.current = Date.now();
    const isEffectivelyPaused = paused || menuOpen || viewersOpen;

    if (videoRef.current) {
      if (isEffectivelyPaused) videoRef.current.pause();
      else videoRef.current.play().catch(() => {});
    }

    if (isEffectivelyPaused) return;

    const timer = setInterval(() => {
      const now = Date.now();
      elapsedRef.current += now - lastTickRef.current;
      lastTickRef.current = now;
      const pct = Math.min(100, (elapsedRef.current / duration) * 100);
      setProgress(pct);
      if (pct >= 100) {
        clearInterval(timer);
        goNext();
      }
    }, 55);
    return () => clearInterval(timer);
  }, [story?.id, story?.mediaType, videoDurationMs, paused, menuOpen, viewersOpen, goNext]);

  if (!story) return null;

  const isStoryOwner = story.userId === currentUserId;
  const canReply = story.userId !== 'system' && !isStoryOwner && Boolean(onReply);
  const isVideo = Boolean(story.videoUrl);
  const isImage = (story.mediaType === 'image' || Boolean(story.imageUrl)) && Boolean(story.imageUrl);
  const displayCaption = story.caption || story.text;
  const reactions = story.reactions || [];

  const totalReactionsCount = reactions.reduce((sum, r) => sum + r.userIds.length, 0);

  // Build detailed viewers list for owner drawer
  const viewerRows = (() => {
    const userMap = new Map<string, SGUser>();
    users.forEach((u) => userMap.set(u.id, u));
    const reactionByUser = new Map<string, string>();
    for (const r of reactions) {
      for (const uid of r.userIds) {
        reactionByUser.set(uid, r.emoji);
      }
    }
    const ids = Array.from(
      new Set([
        ...(story.viewerIds || []).filter((id) => id !== story.userId),
        ...Array.from(reactionByUser.keys()).filter((id) => id !== story.userId),
      ])
    );
    const q = viewerSearch.trim().toLowerCase();
    return ids
      .map((id) => {
        const u = userMap.get(id);
        const meta = story.viewerMeta?.[id];
        return {
          id,
          name: u?.name || 'مستخدم سومرگرام',
          username: u?.username || '',
          avatarUrl: u?.avatarUrl,
          avatarGradient: u?.avatarGradient || 'from-sky-500 to-indigo-600',
          badge: u?.badge || 'none',
          viewedAt: meta?.viewedAt || story.createdAt,
          reaction: meta?.reaction || reactionByUser.get(id),
        };
      })
      .filter((row) => !q || row.name.toLowerCase().includes(q) || row.username.toLowerCase().includes(q))
      .sort((a, b) => new Date(b.viewedAt).getTime() - new Date(a.viewedAt).getTime());
  })();

  const handleQuickReact = (emoji: string) => {
    onReact?.(story.id, emoji);
    setBurstEmoji(emoji);
    setTimeout(() => setBurstEmoji((cur) => (cur === emoji ? null : cur)), 650);
  };

  const handleTouchStartStory = (e: React.TouchEvent) => {
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEndStory = (e: React.TouchEvent) => {
    if (touchStartYRef.current === null) return;
    const dy = touchStartYRef.current - e.changedTouches[0].clientY;
    touchStartYRef.current = null;
    if (isStoryOwner && dy > 65) {
      setViewersOpen(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black sm:bg-black/95 sm:p-4 sm:backdrop-blur-md">
      <div
        className={`relative flex h-[100dvh] w-full flex-col justify-between overflow-hidden bg-gradient-to-br text-white shadow-2xl sm:h-[90vh] sm:max-w-[420px] sm:rounded-[34px] ${
          isImage || isVideo ? 'bg-black' : story.bgGradient
        }`}
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerLeave={() => setPaused(false)}
        onTouchStart={handleTouchStartStory}
        onTouchEnd={handleTouchEndStory}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Background Media - object-contain حتى تظهر كاملة بدون قص */}
        {isVideo ? (
          <video
            ref={videoRef}
            src={story.videoUrl}
            autoPlay
            playsInline
            webkit-playsinline="true"
            preload="auto"
            muted={isMuted}
            onLoadedMetadata={() => {
              const d = videoRef.current?.duration;
              if (d && Number.isFinite(d) && d > 0) {
                setVideoDurationMs(Math.min(60000, d * 1000));
              }
            }}
            onEnded={goNext}
            className="absolute inset-0 h-full w-full bg-black object-contain"
          />
        ) : isImage ? (
          <img
            src={story.imageUrl}
            alt={displayCaption || 'قصة'}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full bg-black object-contain"
          />
        ) : null}

        {/* Subtle top/bottom legibility gradient scrims */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/75 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />

        {/* Tap zones for Previous / Next Story navigation */}
        <div className="pointer-events-auto absolute inset-y-24 right-0 z-10 w-1/3" onClick={goPrev} />
        <div className="pointer-events-auto absolute inset-y-24 left-0 z-10 w-2/3" onClick={goNext} />

        {/* Floating Reaction Burst Animation */}
        {burstEmoji && (
          <div className="sg-pop pointer-events-none absolute inset-0 z-30 flex items-center justify-center drop-shadow-2xl">
            <AppleEmoji emoji={burstEmoji} size={92} />
          </div>
        )}

        {/* Top Segmented Progress Bars + Clean Non-Overlapping Header */}
        <div className="pt-safe relative z-20 px-3.5 pt-3 pb-2">
          <div className="mb-2.5 flex gap-1">
            {activeStories.map((st, idx) => (
              <div key={st.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-75"
                  style={{
                    width: idx < safeIndex ? '100%' : idx === safeIndex ? `${progress}%` : '0%',
                  }}
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="shrink-0">
                <Avatar
                  name={story.userName}
                  imageUrl={story.avatarUrl}
                  gradient={story.avatarGradient}
                  size="sm"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1 text-[13.5px] font-bold leading-tight drop-shadow">
                  <span className="truncate">{story.userName}</span>
                  <VerifiedBadge badge={story.userBadge} size="sm" />
                  {story.isPinned && (
                    <Pin className="h-3 w-3 shrink-0 rotate-45 text-sky-300" />
                  )}
                </div>
                <div className="sg-tabular mt-0.5 flex items-center gap-1.5 text-[11px] leading-none text-white/80">
                  <span>{formatTime12h(story.createdAt)}</span>
                  {(paused || menuOpen || viewersOpen) && (
                    <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[9.5px] font-semibold">
                      موقوف
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div
              className="flex shrink-0 items-center gap-1.5"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              {isVideo && (
                <button
                  type="button"
                  onClick={() => setIsMuted((v) => !v)}
                  aria-label={isMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-black/38 backdrop-blur-md transition hover:bg-black/55 active:scale-95"
                >
                  {isMuted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
                </button>
              )}
              {isStoryOwner && (onTogglePin || onToggleArchive || onDelete) && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen((v) => !v);
                    setConfirmDelete(false);
                  }}
                  aria-label="خيارات القصة"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-black/38 backdrop-blur-md transition hover:bg-black/55 active:scale-95"
                >
                  <MoreHorizontal className="h-5 w-5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق القصة"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-black/38 backdrop-blur-md transition hover:bg-black/55 active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Owner Options Glass Dropdown Menu */}
          {menuOpen && isStoryOwner && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="sg-pop absolute top-24 left-4 z-40 w-56 overflow-hidden rounded-[22px] border border-white/20 bg-slate-900/78 text-right shadow-2xl backdrop-blur-2xl"
            >
              {onTogglePin && (
                <button
                  type="button"
                  onClick={() => {
                    onTogglePin(story.id);
                    setMenuOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-3 px-4 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <Pin className="h-4 w-4 text-sky-400" />
                  <span>{story.isPinned ? 'إزالة من الهايلايت' : 'إضافة إلى الهايلايت'}</span>
                </button>
              )}
              {onToggleArchive && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleArchive(story.id);
                    setMenuOpen(false);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-3 border-t border-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <Archive className="h-4 w-4 text-indigo-300" />
                  <span>{story.isArchived ? 'محفوظة في الأرشيف' : 'حفظ في الأرشيف'}</span>
                </button>
              )}
              {onDelete &&
                (confirmDelete ? (
                  <div className="flex items-center gap-2 border-t border-white/10 p-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(story.id);
                        setMenuOpen(false);
                        setConfirmDelete(false);
                        if (activeStories.length <= 1) onClose();
                      }}
                      className="flex-1 rounded-xl bg-rose-500 py-2 text-xs font-bold text-white"
                    >
                      تأكيد الحذف
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex min-h-[44px] w-full items-center gap-3 border-t border-white/10 px-4 text-sm font-semibold text-rose-400 transition hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>حذف القصة</span>
                  </button>
                ))}
            </div>
          )}
        </div>

        {/* Center Text (when text-only story) */}
        {!isImage && !isVideo && (
          <div className="relative z-10 my-auto px-6 text-center">
            <p className="whitespace-pre-wrap text-2xl font-bold leading-relaxed drop-shadow-md">
              {renderStoryTextWithMentions(displayCaption, (handle) => {
                onClose();
                onOpenMention?.(handle);
              })}
            </p>
          </div>
        )}

        {/* Bottom Caption + Quick Reactions Bar + Direct Private DM Reply */}
        <div
          className="pb-safe relative z-20 space-y-2.5 px-4 pb-4"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          {(isImage || isVideo) && displayCaption && (
            <p className="rounded-2xl bg-black/40 px-3.5 py-2 text-center text-sm font-medium leading-relaxed backdrop-blur-md">
              {renderStoryTextWithMentions(displayCaption, (handle) => {
                onClose();
                onOpenMention?.(handle);
              })}
            </p>
          )}

          {/* Quick Reactions Strip */}
          {onReact && (
            <div className="flex items-center justify-center gap-2">
              <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/38 px-2.5 py-1.5 backdrop-blur-xl">
                {STORY_QUICK_REACTIONS.map((em) => {
                  const entry = reactions.find((r) => r.emoji === em);
                  const active = entry?.userIds.includes(currentUserId);
                  return (
                    <button
                      key={em}
                      type="button"
                      onClick={() => handleQuickReact(em)}
                      className={`flex items-center gap-1 rounded-full px-2 py-1 transition active:scale-90 ${
                        active ? 'bg-white/25 scale-105' : 'hover:bg-white/15'
                      }`}
                    >
                      <AppleEmoji emoji={em} size={22} />
                      {entry && entry.userIds.length > 0 && (
                        <span className="sg-tabular text-[11px] font-bold text-white">
                          {entry.userIds.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {canReply ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!replyText.trim() || !onReply) return;
                onReply(story, replyText.trim());
                setReplyText('');
                onClose();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={replyText}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="رد مباشر على القصة..."
                className="h-11 flex-1 rounded-full border border-white/20 bg-black/40 px-4 text-sm text-white outline-none placeholder:text-white/65 backdrop-blur-xl"
              />
              <button
                type="submit"
                disabled={!replyText.trim()}
                aria-label="إرسال رد"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2AABEE] text-white shadow-lg disabled:opacity-40"
              >
                <Send className="h-4.5 w-4.5 -scale-x-100" />
              </button>
            </form>
          ) : isStoryOwner ? (
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setViewersOpen(true)}
                className="sg-glass-btn flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
              >
                {viewerRows.length > 0 && (
                  <div className="flex -space-x-2 space-x-reverse">
                    {viewerRows.slice(0, 3).map((v) => (
                      <div key={v.id} className="rounded-full ring-2 ring-[#17212B]">
                        <Avatar name={v.name} imageUrl={v.avatarUrl} gradient={v.avatarGradient} size="xs" />
                      </div>
                    ))}
                  </div>
                )}
                <Eye className="h-3.5 w-3.5 text-sky-300" />
                <span className="sg-tabular">{viewerRows.length} مشاهدة</span>
              </button>
              <span className="text-[11px] text-white/70">اسحب للأعلى للمشاهدين</span>
            </div>
          ) : null}
        </div>

        {/* Swipe-Up Viewers & Reactions Glass Bottom Sheet (Owner Only) */}
        {viewersOpen && isStoryOwner && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setViewersOpen(false)}
            className="absolute inset-0 z-40 flex items-end bg-black/45 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="sg-sheet-up flex max-h-[68%] w-full flex-col overflow-hidden rounded-t-[28px] border-t border-white/15 bg-[#17212B]/92 text-white shadow-2xl backdrop-blur-2xl"
            >
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/25" />
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold">المشاهدات والتفاعلات</h3>
                  <p className="sg-tabular text-[11px] text-slate-400">
                    {viewerRows.length} مشاهدة • {totalReactionsCount} تفاعل
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewersOpen(false)}
                  className="sg-glass-btn flex h-8 w-8 items-center justify-center rounded-full text-slate-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {viewerRows.length > 2 && (
                <div className="border-b border-white/10 px-4 py-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={viewerSearch}
                      onChange={(e) => setViewerSearch(e.target.value)}
                      placeholder="بحث في المشاهدين..."
                      className="h-9 w-full rounded-xl bg-black/30 pr-9 pl-3 text-xs text-white outline-none placeholder:text-slate-400"
                    />
                  </div>
                </div>
              )}

              <div className="sg-scrollbar flex-1 divide-y divide-white/8 overflow-y-auto px-4 py-1 pb-6">
                {viewerRows.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    لا توجد مشاهدات لهذه القصة بعد
                  </div>
                ) : (
                  viewerRows.map((v) => (
                    <div key={v.id} className="flex items-center gap-3 py-2.5">
                      <Avatar name={v.name} imageUrl={v.avatarUrl} gradient={v.avatarGradient} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 text-sm font-semibold">
                          <span className="truncate">{v.name}</span>
                          <VerifiedBadge badge={v.badge} size="sm" />
                        </div>
                        <div className="sg-tabular text-[11px] text-slate-400">
                          {formatDateTime12h(v.viewedAt)}
                        </div>
                      </div>
                      {v.reaction && (
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10">
                          <AppleEmoji emoji={v.reaction} size={18} />
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const AddStoryModal: React.FC<{
  isPremium?: boolean;
  onPublish: (payload: {
    text: string;
    caption?: string;
    bgGradient: string;
    mediaType: 'text' | 'image' | 'video';
    durationHours?: 6 | 24 | 48;
    imageUrl?: string;
    videoUrl?: string;
  }) => Promise<void>;
  onClose: () => void;
}> = ({ isPremium = false, onPublish, onClose }) => {
  const [mode, setMode] = useState<'text' | 'image' | 'video'>('text');
  const [text, setText] = useState('');
  const [caption, setCaption] = useState('');
  const [bg, setBg] = useState(STORY_GRADIENTS[0]);
  const [durationHours, setDurationHours] = useState<6 | 24 | 48>(24);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoError, setVideoError] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageFile(file, 1080, 0.8);
    setImageUrl(compressed);
    setMode('image');
  };

  const handleVideoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVideoError('');
    if (file.size > 50 * 1024 * 1024) {
      setVideoError('حجم الفيديو كبير جداً (الحد الأقصى 50 ميجابايت)');
      return;
    }

    const previewEl = document.createElement('video');
    previewEl.preload = 'metadata';
    const objectUrl = URL.createObjectURL(file);
    previewEl.onloadedmetadata = () => {
      URL.revokeObjectURL(objectUrl);
      if (previewEl.duration > 60) {
        setVideoError('الحد الأقصى لفيديو القصة هو دقيقة واحدة (60 ثانية)');
        setVideoFile(null);
        setVideoUrl('');
        return;
      }
      setVideoFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setVideoUrl(reader.result);
          setMode('video');
        }
      };
      reader.readAsDataURL(file);
    };
    previewEl.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setVideoFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setVideoUrl(reader.result);
          setMode('video');
        }
      };
      reader.readAsDataURL(file);
    };
    previewEl.src = objectUrl;
  };

  const canPublish =
    (mode === 'text' && text.trim().length > 0) ||
    (mode === 'image' && Boolean(imageUrl)) ||
    (mode === 'video' && Boolean(videoUrl));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="sg-glass-strong sg-pop w-full max-w-md space-y-3.5 rounded-[30px] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold">نشر قصة جديدة</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-slate-900/6 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-900/6 p-1 dark:bg-white/8">
          <button
            type="button"
            onClick={() => setMode('text')}
            className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold ${
              mode === 'text' ? 'bg-white text-slate-900 shadow-sm dark:bg-[#007aff] dark:text-white' : 'text-slate-500'
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            نص ملون
          </button>
          <label
            className={`flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-semibold ${
              mode === 'image' ? 'bg-white text-slate-900 shadow-sm dark:bg-[#007aff] dark:text-white' : 'text-slate-500'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            صورة
            <input type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
          </label>
          <label
            className={`flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-semibold ${
              mode === 'video' ? 'bg-white text-slate-900 shadow-sm dark:bg-[#007aff] dark:text-white' : 'text-slate-500'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            فيديو
            <input type="file" accept="video/*" onChange={handleVideoPick} className="hidden" />
          </label>
        </div>

        {/* Preview */}
        {mode === 'text' && (
          <>
            <div className={`flex h-56 items-center justify-center rounded-2xl bg-gradient-to-br p-5 ${bg}`}>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="اكتب قصتك هنا... (يمكنك ذكر @username)"
                rows={3}
                maxLength={240}
                className="w-full resize-none bg-transparent text-center text-xl font-bold text-white outline-none placeholder:text-white/60"
              />
            </div>
            <div className="flex justify-center gap-2">
              {STORY_GRADIENTS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setBg(g)}
                  className={`h-8 w-8 rounded-full bg-gradient-to-br ${g} ${
                    bg === g ? 'ring-2 ring-sky-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : ''
                  }`}
                />
              ))}
            </div>
          </>
        )}

        {mode === 'image' && (
          <div className="space-y-2.5">
            <div className="relative h-56 overflow-hidden rounded-2xl bg-black">
              {imageUrl ? (
                <img src={imageUrl} alt="معاينة" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  اختر صورة من جهازك
                </div>
              )}
            </div>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="إضافة وصف... (يدعم منشن @username)"
              className="h-10 w-full rounded-xl bg-white/80 px-3.5 text-sm outline-none dark:bg-slate-900/60"
            />
          </div>
        )}

        {mode === 'video' && (
          <div className="space-y-2.5">
            <div className="relative h-56 overflow-hidden rounded-2xl bg-black">
              {videoUrl ? (
                <video src={videoUrl} controls className="h-full w-full object-contain" />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-white/60">
                  اختر فيديو (الحد الأقصى دقيقة واحدة / 50 ميجابايت)
                </div>
              )}
            </div>
            {videoError && <p className="text-center text-xs font-medium text-rose-500">{videoError}</p>}
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="إضافة وصف للفيديو... (يدعم منشن @username)"
              className="h-10 w-full rounded-xl bg-white/80 px-3.5 text-sm outline-none dark:bg-slate-900/60"
            />
          </div>
        )}

        {/* Story duration (24h default, 6h/24h/48h for Premium) */}
        {isPremium ? (
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-300">
              مدة بقاء القصة (ميزة المميز)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([6, 24, 48] as const).map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => setDurationHours(hrs)}
                  className={`h-9 rounded-xl text-xs font-bold transition ${
                    durationHours === hrs
                      ? 'bg-[#2AABEE] text-white'
                      : 'bg-slate-900/6 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                  }`}
                >
                  {hrs} ساعات
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-slate-900/5 px-3 py-2 text-center text-[11px] text-slate-500 dark:bg-white/6 dark:text-slate-400">
            تبقى القصة 24 ساعة ثم تنتقل إلى الأرشيف (مدة 6 أو 48 ساعة متاحة للمميز فقط)
          </div>
        )}

        <button
          type="button"
          disabled={busy || !canPublish}
          onClick={async () => {
            setBusy(true);
            try {
              let finalVideoUrl = mode === 'video' ? videoUrl : undefined;
              if (mode === 'video' && videoFile) {
                const uploaded = await uploadVideoToSupabaseStorage(videoFile, 'stories');
                if (uploaded) finalVideoUrl = uploaded;
              }
              await onPublish({
                text: mode === 'text' ? text.trim() : caption.trim(),
                caption: caption.trim() || undefined,
                bgGradient: bg,
                mediaType: mode,
                durationHours: isPremium ? durationHours : 24,
                imageUrl: mode === 'image' ? imageUrl : undefined,
                videoUrl: finalVideoUrl,
              });
              onClose();
            } finally {
              setBusy(false);
            }
          }}
          className="h-11 w-full rounded-2xl bg-[var(--sg-accent)] text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy ? 'جاري النشر...' : 'نشر القصة'}
        </button>
      </div>
    </div>
  );
};
