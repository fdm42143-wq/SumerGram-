import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Bookmark,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Loader2,
  Megaphone,
  MessageCircle,
  PenSquare,
  Pin,
  Plus,
  Search,
  Star,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AppleEmojiText } from '../lib/appleEmoji';
import { formatTime12h } from '../lib/mediaUtils';
import type { CustomFolder, SGChat, SGMessage, SGStory, SGUser } from '../types/sumergram';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

interface ChatListSidebarProps {
  currentUser: SGUser;
  users: SGUser[];
  chats: SGChat[];
  messages: Record<string, SGMessage[]>;
  stories: SGStory[];
  folders: CustomFolder[];
  activeChatId: string | null;
  typingMap: Record<string, string>;
  hideLastSeen?: boolean;
  isOnlineNetwork?: boolean;
  isSyncing?: boolean;
  contactAliases?: Record<string, string>;
  onSelectChat: (chatId: string) => void;
  onStartPrivate: (userId: string) => void;
  onToggleChatFlag: (chatId: string, flag: 'isPinned' | 'isMuted' | 'isFavorite' | 'isArchived') => void;
  onDeleteChat: (chatId: string) => void;
  onBulkAction: (chatIds: string[], action: 'pin' | 'archive' | 'delete') => void;
  onOpenNewModal: (type: 'private' | 'group' | 'channel') => void;
  onOpenSaved: () => void;
  onOpenFoldersManager: () => void;
  onOpenStoryAtIndex: (index: number) => void;
  onAddStory: () => void;
}

function formatTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return formatTime12h(iso);
  }
  return d.toLocaleDateString('ar-IQ', { month: 'short', day: 'numeric' });
}

function chatMatchesFolder(
  chat: SGChat,
  folderId: string,
  folders: CustomFolder[],
  botUserIds: Set<string>,
  currentUserId: string
): boolean {
  if (folderId === 'all') return true;
  if (folderId === 'unread') return chat.unreadCount > 0;
  if (folderId === 'private') {
    if (chat.type === 'saved') return true;
    if (chat.type !== 'private') return false;
    const otherId = chat.memberIds.find((id) => id !== currentUserId);
    return !(otherId && botUserIds.has(otherId));
  }
  if (folderId === 'bots') {
    if (chat.type !== 'private') return false;
    const otherId = chat.memberIds.find((id) => id !== currentUserId);
    return Boolean(otherId && botUserIds.has(otherId));
  }
  if (folderId === 'group') return chat.type === 'group';
  if (folderId === 'channel') return chat.type === 'channel';
  if (folderId === 'favorite') return Boolean(chat.isFavorite);
  const custom = folders.find((f) => f.id === folderId);
  if (!custom) return true;
  if (custom.onlyUnread && chat.unreadCount === 0) return false;
  if (custom.chatIds.includes(chat.id)) return true;
  if (custom.includeTypes?.includes(chat.type)) return true;
  return false;
}

interface ChatRowProps {
  chat: SGChat;
  displayName: string;
  displayAvatar?: string;
  displayGradient: string;
  displayBadge: SGChat['badge'];
  wearableGiftIconKey?: SGUser['wearableGiftIconKey'];
  isOnline: boolean;
  isActive: boolean;
  isOutgoingLast: boolean;
  lastMessageRead?: boolean;
  hasStory?: boolean;
  hasUnseenStory?: boolean;
  onOpenStory?: () => void;
  typingText?: string;
  editMode: boolean;
  isSelected: boolean;
  isSwipedOpen: boolean;
  onOpenSwipe: (open: boolean) => void;
  onSelect: () => void;
  onToggleSelect: () => void;
  onTogglePin: () => void;
  onToggleMute: () => void;
  onToggleArchive: () => void;
  onDelete: () => void;
  onOpenActions: () => void;
}

// NO backdrop-filter on individual rows -> smooth 60fps scrolling!
const ChatRow = memo<ChatRowProps>(
  ({
    chat,
    displayName,
    displayAvatar,
    displayGradient,
    displayBadge,
    isOnline,
    isActive,
    isOutgoingLast,
    lastMessageRead = false,
    hasStory = false,
    hasUnseenStory = false,
    onOpenStory,
    typingText,
    editMode,
    isSelected,
    isSwipedOpen,
    onOpenSwipe,
    onSelect,
    onToggleSelect,
    onTogglePin,
    onToggleMute,
    onToggleArchive,
    onDelete,
    onOpenActions,
  }) => {
    const startXRef = useRef<number | null>(null);
    const startYRef = useRef<number | null>(null);
    const pressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const longPressedRef = useRef(false);
    const [dragX, setDragX] = useState(0);

    const clearPress = () => {
      if (pressTimerRef.current) {
        clearTimeout(pressTimerRef.current);
        pressTimerRef.current = null;
      }
    };

    useEffect(() => () => clearPress(), []);

    const onTouchStart = (e: React.TouchEvent) => {
      if (editMode) return;
      startXRef.current = e.touches[0].clientX;
      startYRef.current = e.touches[0].clientY;
      longPressedRef.current = false;
      pressTimerRef.current = setTimeout(() => {
        longPressedRef.current = true;
        onOpenActions();
      }, 480);
    };

    const onTouchMove = (e: React.TouchEvent) => {
      if (editMode || startXRef.current === null || startYRef.current === null) return;
      const dx = e.touches[0].clientX - startXRef.current;
      const dy = e.touches[0].clientY - startYRef.current;
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) clearPress();
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dragX) < 10) return;
      const clamped = Math.max(-132, Math.min(132, dx));
      setDragX(clamped);
    };

    const onTouchEnd = () => {
      clearPress();
      if (Math.abs(dragX) > 64) {
        onOpenSwipe(true);
      } else if (Math.abs(dragX) > 10) {
        onOpenSwipe(false);
      }
      setDragX(0);
      startXRef.current = null;
      startYRef.current = null;
    };

    const appliedX = dragX !== 0 ? dragX : isSwipedOpen ? 128 : 0;

    return (
      <div className="relative overflow-hidden rounded-2xl">
        {!editMode && appliedX !== 0 && (
          <div className="absolute inset-0 flex items-stretch justify-between">
            <div className="flex items-stretch">
              <button
                type="button"
                onClick={() => {
                  onTogglePin();
                  onOpenSwipe(false);
                }}
                className="flex w-16 flex-col items-center justify-center gap-0.5 bg-[#007aff] text-[10px] font-bold text-white"
              >
                <Pin className="h-4 w-4" />
                <span>{chat.isPinned ? 'إلغاء' : 'تثبيت'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleMute();
                  onOpenSwipe(false);
                }}
                className="flex w-16 flex-col items-center justify-center gap-0.5 bg-amber-500 text-[10px] font-bold text-white"
              >
                {chat.isMuted ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>{chat.isMuted ? 'تفعيل' : 'كتم'}</span>
              </button>
            </div>
            <div className="flex items-stretch">
              <button
                type="button"
                onClick={() => {
                  onToggleArchive();
                  onOpenSwipe(false);
                }}
                className="flex w-16 flex-col items-center justify-center gap-0.5 bg-indigo-500 text-[10px] font-bold text-white"
              >
                <Archive className="h-4 w-4" />
                <span>{chat.isArchived ? 'استرجاع' : 'أرشفة'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete();
                  onOpenSwipe(false);
                }}
                className="flex w-16 flex-col items-center justify-center gap-0.5 bg-rose-500 text-[10px] font-bold text-white"
              >
                <Trash2 className="h-4 w-4" />
                <span>حذف</span>
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            if (longPressedRef.current) {
              longPressedRef.current = false;
              return;
            }
            if (isSwipedOpen) {
              onOpenSwipe(false);
              return;
            }
            if (editMode) onToggleSelect();
            else onSelect();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            if (!editMode) onOpenActions();
          }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onMouseDown={() => {
            if (editMode) return;
            longPressedRef.current = false;
            pressTimerRef.current = setTimeout(() => {
              longPressedRef.current = true;
              onOpenActions();
            }, 520);
          }}
          onMouseUp={clearPress}
          onMouseLeave={clearPress}
          style={{
            transform: appliedX !== 0 ? `translateX(${appliedX}px)` : undefined,
            transition: dragX === 0 ? 'transform 180ms cubic-bezier(.2,.8,.2,1)' : 'none',
          }}
          className={`sg-no-select relative z-10 flex w-full items-center gap-3.5 rounded-2xl px-3 py-2 text-right transition-colors duration-150 ${
            isActive && !editMode
              ? 'bg-[#007aff] text-white'
              : 'bg-[var(--sg-bg-mid)] hover:bg-slate-900/[0.035] dark:hover:bg-white/[0.045]'
          }`}
        >
          {editMode && (
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                isSelected
                  ? 'border-[#007aff] bg-[#007aff] text-white'
                  : 'border-slate-400/70 bg-transparent'
              }`}
            >
              {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
            </span>
          )}

          <div
            onClick={
              hasStory && onOpenStory && !editMode
                ? (e) => {
                    e.stopPropagation();
                    onOpenStory();
                  }
                : undefined
            }
            className={`shrink-0 rounded-full ${
              hasStory
                ? hasUnseenStory
                  ? 'bg-gradient-to-tr from-[#007aff] via-sky-400 to-emerald-400 p-[2px] shadow-sm shadow-sky-500/30'
                  : 'bg-slate-400/50 p-[2px] dark:bg-slate-600/70'
                : ''
            }`}
          >
            <div className={hasStory ? 'rounded-full bg-[var(--sg-bg-mid)] p-[1.5px]' : ''}>
              <Avatar
                name={displayName}
                imageUrl={displayAvatar}
                gradient={displayGradient}
                size="md"
                isOnline={isOnline}
                kind={
                  chat.type === 'saved'
                    ? 'saved'
                    : chat.type === 'channel'
                      ? 'channel'
                      : chat.type === 'group'
                        ? 'group'
                        : 'user'
                }
              />
            </div>
          </div>

          <div className="min-w-0 flex-1 border-b border-slate-900/[0.06] pb-2.5 pt-0.5 dark:border-white/[0.07]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1">
                <span className="truncate text-[15.5px] font-semibold tracking-[-0.01em]">
                  <AppleEmojiText text={displayName} />
                </span>
                <VerifiedBadge badge={displayBadge} size="sm" />
                {chat.isFavorite && (
                  <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                )}
                {chat.isMuted && (
                  <VolumeX
                    className={`h-3.5 w-3.5 shrink-0 ${isActive && !editMode ? 'text-white/75' : 'text-slate-400'}`}
                  />
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {isOutgoingLast &&
                  (lastMessageRead ? (
                    <CheckCheck
                      className={`h-3.5 w-3.5 ${isActive && !editMode ? 'text-white/95' : 'text-[#007aff] dark:text-sky-400'}`}
                    />
                  ) : (
                    <Check
                      className={`h-3.5 w-3.5 ${isActive && !editMode ? 'text-white/80' : 'text-slate-400 dark:text-slate-400'}`}
                    />
                  ))}
                <span
                  className={`sg-tabular text-[11.5px] font-medium ${
                    isActive && !editMode ? 'text-white/85' : 'text-slate-500/90 dark:text-slate-400'
                  }`}
                >
                  {formatTime(chat.lastMessageAt)}
                </span>
              </div>
            </div>

            <div className="mt-0.5 flex items-center justify-between gap-2">
              <p
                className={`truncate text-[13px] leading-snug ${
                  typingText
                    ? isActive && !editMode
                      ? 'font-medium text-white'
                      : 'font-medium text-[#007aff] dark:text-sky-400'
                    : isActive && !editMode
                      ? 'text-white/85'
                      : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <AppleEmojiText text={typingText || chat.lastMessageText || 'لا توجد رسائل بعد'} />
              </p>
              <div className="flex shrink-0 items-center gap-1.5">
                {chat.isPinned && (
                  <Pin
                    className={`h-3.5 w-3.5 rotate-45 ${
                      isActive && !editMode ? 'text-white/85' : 'text-slate-400'
                    }`}
                  />
                )}
                {chat.unreadCount > 0 && (
                  <span
                    className={`sg-tabular flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                      isActive && !editMode
                        ? 'bg-white text-[#007aff]'
                        : chat.isMuted
                          ? 'bg-slate-400/35 text-slate-700 dark:text-slate-200'
                          : 'bg-[#007aff] text-white'
                    }`}
                  >
                    {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                  </span>
                )}
              </div>
            </div>
          </div>
        </button>
      </div>
    );
  }
);

ChatRow.displayName = 'ChatRow';

export const ChatListSidebar: React.FC<ChatListSidebarProps> = ({
  currentUser,
  users,
  chats,
  messages,
  stories,
  folders,
  activeChatId,
  typingMap,
  hideLastSeen = false,
  isOnlineNetwork = true,
  isSyncing = false,
  contactAliases = {},
  onSelectChat,
  onStartPrivate,
  onToggleChatFlag,
  onDeleteChat,
  onBulkAction,
  onOpenNewModal,
  onOpenSaved,
  onOpenStoryAtIndex,
  onAddStory,
}) => {
  const [search, setSearch] = useState('');
  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const [storiesExpanded, setStoriesExpanded] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [swipedChatId, setSwipedChatId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [actionChatId, setActionChatId] = useState<string | null>(null);

  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const listTouchStartX = useRef<number | null>(null);
  const listTouchStartY = useRef<number | null>(null);
  const listTouchStartScrollTop = useRef(0);
  const [pullOffset, setPullOffset] = useState(0);
  const [folderSlideDir, setFolderSlideDir] = useState<'none' | 'left' | 'right'>('none');

  const folderTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const folderStripRef = useRef<HTMLDivElement | null>(null);
  const [indicatorStyle, setIndicatorStyle] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  const botUserIds = useMemo(() => {
    const s = new Set<string>();
    users.forEach((u) => {
      if (u.isBot) s.add(u.id);
    });
    return s;
  }, [users]);

  const userMap = useMemo(() => {
    const m = new Map<string, SGUser>();
    users.forEach((u) => m.set(u.id, u));
    return m;
  }, [users]);

  const storyByUserId = useMemo(() => {
    const m = new Map<string, { idx: number; unseen: boolean }>();
    stories.forEach((st, idx) => {
      const isUnseen = !st.viewerIds.includes(currentUser.id);
      const existing = m.get(st.userId);
      if (!existing) {
        m.set(st.userId, { idx, unseen: isUnseen });
      } else if (isUnseen && !existing.unseen) {
        m.set(st.userId, { idx, unseen: true });
      }
    });
    return m;
  }, [stories, currentUser.id]);

  const enrichChat = useCallback(
    (chat: SGChat) => {
      let displayName = chat.title;
      let displayAvatar = chat.avatarUrl;
      let displayGradient = chat.avatarGradient;
      let displayBadge = chat.badge;
      let wearableGiftIconKey: SGUser['wearableGiftIconKey'] = null;
      let isOnline = false;
      let storyInfo: { idx: number; unseen: boolean } | undefined;

      if (chat.type === 'private') {
        const otherId = chat.memberIds.find((id) => id !== currentUser.id) || chat.memberIds[0];
        const other = userMap.get(otherId);
        if (other) {
          displayName = contactAliases[other.id] || other.name;
          displayAvatar = other.avatarUrl;
          displayGradient = other.avatarGradient;
          displayBadge = other.badge;
          wearableGiftIconKey = other.isPremium ? other.wearableGiftIconKey : null;
          isOnline = other.isOnline && !hideLastSeen;
        }
        if (otherId) storyInfo = storyByUserId.get(otherId);
      }
      return {
        chat,
        displayName,
        displayAvatar,
        displayGradient,
        displayBadge,
        wearableGiftIconKey,
        isOnline,
        storyInfo,
      };
    },
    [currentUser.id, userMap, contactAliases, hideLastSeen, storyByUserId]
  );

  const dedupedChats = useMemo(() => {
    const seen = new Set<string>();
    const out: SGChat[] = [];
    for (const c of chats) {
      const key =
        c.type === 'saved'
          ? 'saved-singleton'
          : c.type === 'channel'
            ? c.username
              ? `ch:${c.username.toLowerCase()}`
              : `cht:${c.title.trim().toLowerCase()}`
            : c.id;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(c);
    }
    return out;
  }, [chats]);

  const activeChatsRaw = useMemo(() => dedupedChats.filter((c) => !c.isArchived), [dedupedChats]);
  const archivedChatsRaw = useMemo(() => dedupedChats.filter((c) => c.isArchived), [dedupedChats]);

  const myContactIds = useMemo(() => {
    const s = new Set<string>();
    Object.keys(contactAliases).forEach((uid) => {
      if (uid && uid !== currentUser.id) s.add(uid);
    });
    chats.forEach((c) => {
      if (c.type === 'channel' || c.type === 'group') {
        s.add(c.id);
        if (c.ownerId) s.add(c.ownerId);
      }
    });
    return s;
  }, [contactAliases, chats, currentUser.id]);

  const myStoryIndex = useMemo(
    () => stories.findIndex((st) => st.userId === currentUser.id),
    [stories, currentUser.id]
  );
  const myStory = myStoryIndex !== -1 ? stories[myStoryIndex] : null;
  const visibleOtherStories = useMemo(() => {
    const seenUsers = new Set<string>();
    const out: { st: SGStory; idx: number }[] = [];
    stories.forEach((st, idx) => {
      if (st.userId === currentUser.id) return;
      if (!myContactIds.has(st.userId)) return;
      if (seenUsers.has(st.userId)) return;
      seenUsers.add(st.userId);
      out.push({ st, idx });
    });
    return out;
  }, [stories, myContactIds, currentUser.id]);

  const displayFolders = useMemo(() => {
    const countUnread = (fid: string) =>
      activeChatsRaw.reduce((sum, c) => {
        if (!chatMatchesFolder(c, fid, folders, botUserIds, currentUser.id)) return sum;
        return sum + c.unreadCount;
      }, 0);

    const customList = folders.map((f) => ({
      id: f.id,
      name: f.name,
      icon: f.icon,
      count: countUnread(f.id),
    }));

    return [{ id: 'all', name: 'الكل', icon: '', count: countUnread('all') }, ...customList];
  }, [folders, activeChatsRaw, botUserIds, currentUser.id]);

  const effectiveFolderId = displayFolders.some((f) => f.id === activeFolderId) ? activeFolderId : 'all';

  useEffect(() => {
    const btn = folderTabRefs.current[effectiveFolderId];
    const strip = folderStripRef.current;
    if (!btn || !strip) return;
    const update = () => {
      setIndicatorStyle({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
      });
    };
    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(strip);
    btn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    return () => ro?.disconnect();
  }, [effectiveFolderId, displayFolders.length]);

  const switchFolderByDelta = (delta: number) => {
    const idx = displayFolders.findIndex((f) => f.id === effectiveFolderId);
    if (idx === -1) return;
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= displayFolders.length) return;
    setShowArchived(false);
    setFolderSlideDir(delta > 0 ? 'right' : 'left');
    setActiveFolderId(displayFolders[nextIdx].id);
    setTimeout(() => setFolderSlideDir('none'), 220);
  };

  const handleListTouchStart = (e: React.TouchEvent) => {
    if (editMode || swipedChatId) return;
    listTouchStartX.current = e.touches[0].clientX;
    listTouchStartY.current = e.touches[0].clientY;
    listTouchStartScrollTop.current = listScrollRef.current?.scrollTop ?? 0;
  };

  const handleListTouchMove = (e: React.TouchEvent) => {
    if (listTouchStartX.current === null || listTouchStartY.current === null || editMode || swipedChatId) return;
    const dx = e.touches[0].clientX - listTouchStartX.current;
    const dy = e.touches[0].clientY - listTouchStartY.current;
    if (Math.abs(dy) > Math.abs(dx) * 1.15 && listTouchStartScrollTop.current <= 2) {
      if (dy > 6) {
        setPullOffset(Math.min(54, dy * 0.45));
      } else if (dy < -28 && storiesExpanded) {
        setStoriesExpanded(false);
      }
    }
  };

  const handleListTouchEnd = (e: React.TouchEvent) => {
    setPullOffset(0);
    if (listTouchStartX.current === null || listTouchStartY.current === null || editMode || swipedChatId) {
      listTouchStartX.current = null;
      listTouchStartY.current = null;
      return;
    }
    const touch = e.changedTouches[0];
    const dx = touch.clientX - listTouchStartX.current;
    const dy = touch.clientY - listTouchStartY.current;
    if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6 && !globalSearch) {
      const isRtl = document.documentElement.dir !== 'ltr';
      const delta = isRtl ? (dx > 0 ? 1 : -1) : dx < 0 ? 1 : -1;
      switchFolderByDelta(delta);
    }
    listTouchStartX.current = null;
    listTouchStartY.current = null;
  };

  const handleListScroll = () => {
    const st = listScrollRef.current?.scrollTop ?? 0;
    if (st > 38 && storiesExpanded) {
      setStoriesExpanded(false);
    } else if (st <= 2 && !storiesExpanded) {
      setStoriesExpanded(true);
    }
  };

  const visibleChats = useMemo(() => {
    const source = showArchived ? archivedChatsRaw : activeChatsRaw;
    return source
      .map(enrichChat)
      .filter((item) => {
        if (showArchived) return true;
        return chatMatchesFolder(item.chat, effectiveFolderId, folders, botUserIds, currentUser.id);
      })
      .sort((a, b) => {
        if (Boolean(a.chat.isPinned) !== Boolean(b.chat.isPinned)) {
          return a.chat.isPinned ? -1 : 1;
        }
        const ta = new Date(a.chat.lastMessageAt || a.chat.createdAt).getTime();
        const tb = new Date(b.chat.lastMessageAt || b.chat.createdAt).getTime();
        return tb - ta;
      });
  }, [activeChatsRaw, archivedChatsRaw, showArchived, effectiveFolderId, folders, botUserIds, currentUser.id, enrichChat]);

  const globalSearch = useMemo(() => {
    const raw = search.trim().toLowerCase();
    if (!raw) return null;
    const cleanHandle = raw.replace(/^@+/, '');
    const matchedUsers = users.filter((u) => {
      if (u.id === currentUser.id || u.isBanned) return false;
      if (u.isBot) {
        return (
          u.name.toLowerCase().includes(raw) ||
          u.username.toLowerCase().includes(cleanHandle)
        );
      }
      return u.username.toLowerCase() === cleanHandle;
    });
    const matchedChats = dedupedChats.filter(
      (c) =>
        c.title.toLowerCase().includes(raw) ||
        (c.username || '').toLowerCase().includes(cleanHandle)
    );
    const matchedMessages: { chat: SGChat; msg: SGMessage }[] = [];
    for (const c of dedupedChats) {
      const list = messages[c.id] || [];
      for (let i = list.length - 1; i >= 0 && matchedMessages.length < 30; i--) {
        if (list[i].text && list[i].text.toLowerCase().includes(raw)) {
          matchedMessages.push({ chat: c, msg: list[i] });
        }
      }
    }
    return { matchedUsers, matchedChats, matchedMessages };
  }, [search, users, dedupedChats, messages, currentUser.id]);

  const actionChat = useMemo(
    () => (actionChatId ? chats.find((c) => c.id === actionChatId) || null : null),
    [actionChatId, chats]
  );

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const exitEditMode = () => {
    setEditMode(false);
    setSelectedIds([]);
  };

  return (
    <aside className="relative flex h-full w-full flex-col overflow-hidden bg-[var(--sg-bg-mid)] lg:w-[390px] lg:shrink-0 lg:border-l lg:border-[var(--sg-glass-hairline)]">
      <header className="pt-safe z-20 shrink-0 bg-gradient-to-b from-[var(--sg-bg-mid)]/85 via-[var(--sg-bg-mid)]/55 to-transparent px-3 pb-2 pt-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => (editMode ? exitEditMode() : setEditMode(true))}
            className="sg-glass-strong flex h-9 items-center justify-center rounded-full px-3.5 text-[14px] font-semibold text-[#007aff] shadow-sm transition active:scale-95 dark:text-sky-400"
          >
            {editMode ? 'تم' : 'تعديل'}
          </button>

          <div className="sg-glass-btn flex h-9 items-center gap-1.5 rounded-full px-4 shadow-sm">
            {(!isOnlineNetwork || isSyncing) && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2AABEE]" />
            )}
            <h1 className="text-[14.5px] font-bold tracking-tight text-slate-900 dark:text-white">
              {!isOnlineNetwork
                ? 'في انتظار الشبكة...'
                : isSyncing
                  ? 'جاري التحديث...'
                  : 'سومرگرام'}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setComposeOpen((v) => !v)}
            aria-label="محادثة جديدة"
            className="sg-glass-strong flex h-9 w-9 items-center justify-center rounded-full text-[#007aff] shadow-sm transition active:scale-95 dark:text-sky-400"
          >
            <PenSquare className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث"
            className="sg-glass-strong h-10 w-full rounded-full pr-10 pl-9 text-[13.5px] shadow-sm outline-none placeholder:text-slate-500 dark:text-white dark:placeholder:text-slate-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="مسح البحث"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {composeOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setComposeOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="sg-glass-strong sg-pop absolute top-14 left-3 z-50 w-56 rounded-2xl p-1.5 shadow-2xl"
          >
            <QuickMenuBtn
              icon={<MessageCircle className="h-4 w-4 text-sky-500" />}
              label="محادثة خاصة جديدة"
              onClick={() => {
                setComposeOpen(false);
                onOpenNewModal('private');
              }}
            />
            <QuickMenuBtn
              icon={<Users className="h-4 w-4 text-indigo-500" />}
              label="مجموعة جديدة"
              onClick={() => {
                setComposeOpen(false);
                onOpenNewModal('group');
              }}
            />
            <QuickMenuBtn
              icon={<Megaphone className="h-4 w-4 text-amber-500" />}
              label="قناة جديدة"
              onClick={() => {
                setComposeOpen(false);
                onOpenNewModal('channel');
              }}
            />
            <QuickMenuBtn
              icon={<Bookmark className="h-4 w-4 text-emerald-500" />}
              label="الرسائل المحفوظة"
              onClick={() => {
                setComposeOpen(false);
                onOpenSaved();
              }}
            />
          </div>
        </div>
      )}

      {!globalSearch && (
        <div
          className={`sg-spring-drawer shrink-0 overflow-hidden ${
            storiesExpanded ? 'max-h-[96px] opacity-100' : 'max-h-0 opacity-0'
          }`}
          style={{
            transform: storiesExpanded
              ? `translate3d(0, ${Math.min(18, pullOffset * 0.35)}px, 0)`
              : 'translate3d(0, -14px, 0)',
          }}
        >
          <div className="sg-no-scrollbar flex items-center gap-3 overflow-x-auto px-3.5 py-2">
            <div className="flex shrink-0 flex-col items-center gap-1">
              <div className="relative h-[56px] w-[56px] shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (myStory) onOpenStoryAtIndex(myStoryIndex);
                    else onAddStory();
                  }}
                  className="flex aspect-square h-full w-full items-center justify-center rounded-full"
                  aria-label="قصتي"
                >
                  <div
                    className={`flex aspect-square h-full w-full items-center justify-center rounded-full p-[2.5px] ${
                      myStory
                        ? 'bg-gradient-to-tr from-[#007aff] via-sky-400 to-emerald-400 shadow-md shadow-sky-500/35'
                        : 'bg-slate-400/20 dark:bg-white/12'
                    }`}
                  >
                    <div className="flex aspect-square h-full w-full items-center justify-center rounded-full bg-[var(--sg-bg-mid)] p-[1.5px]">
                      <Avatar
                        name={currentUser.name}
                        imageUrl={currentUser.avatarUrl}
                        gradient={currentUser.avatarGradient}
                        size="md"
                        className="h-full w-full"
                      />
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddStory();
                  }}
                  aria-label="إضافة قصة جديدة"
                  className="absolute bottom-0 left-0 flex h-5.5 w-5.5 items-center justify-center rounded-full border-2 border-[var(--sg-bg-mid)] bg-[#007aff] text-white shadow transition active:scale-90"
                >
                  <Plus className="h-3 w-3 stroke-[3]" />
                </button>
              </div>
              <span className="max-w-[60px] truncate text-[11px] font-medium text-slate-600 dark:text-slate-300">
                قصتي
              </span>
            </div>

            {visibleOtherStories.map(({ st, idx }) => {
              const seen = st.viewerIds.includes(currentUser.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onOpenStoryAtIndex(idx)}
                  className="flex shrink-0 flex-col items-center gap-1"
                >
                  <div
                    className={`flex h-[56px] w-[56px] aspect-square items-center justify-center rounded-full p-[2.5px] ${
                      seen
                        ? 'bg-slate-400/45 dark:bg-slate-600/60'
                        : 'bg-gradient-to-tr from-[#007aff] via-sky-400 to-emerald-400 shadow-sm shadow-sky-500/30'
                    }`}
                  >
                    <div className="flex aspect-square h-full w-full items-center justify-center rounded-full bg-[var(--sg-bg-mid)] p-[1.5px]">
                      <Avatar
                        name={st.userName}
                        imageUrl={st.avatarUrl}
                        gradient={st.avatarGradient}
                        size="md"
                        className="h-full w-full"
                      />
                    </div>
                  </div>
                  <span className="max-w-[60px] truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                    {st.userName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!globalSearch && (
        <div className="sg-view-enter flex shrink-0 items-center border-b border-[var(--sg-glass-hairline)]">
          <div
            ref={folderStripRef}
            className="sg-no-scrollbar relative flex flex-1 items-center gap-1 overflow-x-auto px-3 py-1.5"
          >
            {indicatorStyle.width > 0 && (
              <span
                className="sg-spring-indicator pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full bg-[var(--sg-accent-soft)]"
                style={{
                  width: `${indicatorStyle.width}px`,
                  transform: `translate3d(${indicatorStyle.left}px, 0, 0)`,
                }}
              />
            )}
            {displayFolders.map((f) => {
              const active = !showArchived && effectiveFolderId === f.id;
              return (
                <button
                  key={f.id}
                  ref={(el) => {
                    folderTabRefs.current[f.id] = el;
                  }}
                  type="button"
                  onClick={() => {
                    const prevIdx = displayFolders.findIndex((x) => x.id === effectiveFolderId);
                    const nextIdx = displayFolders.findIndex((x) => x.id === f.id);
                    if (prevIdx !== nextIdx) {
                      setFolderSlideDir(nextIdx > prevIdx ? 'right' : 'left');
                      setTimeout(() => setFolderSlideDir('none'), 220);
                    }
                    setShowArchived(false);
                    setActiveFolderId(f.id);
                  }}
                  className={`relative z-10 flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-150 ${
                    active
                      ? 'text-[var(--sg-accent)]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <span><AppleEmojiText text={f.name} /></span>
                  {f.count > 0 && (
                    <span
                      className={`sg-tabular rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        active
                          ? 'bg-[var(--sg-accent)] text-white'
                          : 'bg-slate-400/25 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {f.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div
        ref={listScrollRef}
        onScroll={handleListScroll}
        onTouchStart={handleListTouchStart}
        onTouchMove={handleListTouchMove}
        onTouchEnd={handleListTouchEnd}
        className="sg-scrollbar flex-1 space-y-0.5 overflow-y-auto px-2 py-2 pb-28"
        style={{
          touchAction: 'pan-y',
          transform:
            pullOffset > 0
              ? `translate3d(0, ${Math.min(20, pullOffset * 0.35)}px, 0)`
              : folderSlideDir === 'right'
                ? 'translate3d(-10px, 0, 0)'
                : folderSlideDir === 'left'
                  ? 'translate3d(10px, 0, 0)'
                  : 'translate3d(0, 0, 0)',
          transition:
            pullOffset > 0
              ? 'none'
              : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {globalSearch ? (
          <div className="space-y-4 px-1">
            {globalSearch.matchedUsers.length > 0 && (
              <div>
                <div className="mb-1.5 px-2 text-xs font-bold text-slate-500">جهات الاتصال واليوزرات</div>
                {globalSearch.matchedUsers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      onStartPrivate(u.id);
                      setSearch('');
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl p-2 text-right hover:bg-slate-900/5 dark:hover:bg-white/6"
                  >
                    <Avatar
                      name={u.name}
                      imageUrl={u.avatarUrl}
                      gradient={u.avatarGradient}
                      size="sm"
                      isOnline={u.isOnline && !hideLastSeen}
                    />
                    <div>
                      <div className="flex items-center gap-1 text-sm font-semibold">
                        <span>{u.name}</span>
                        <VerifiedBadge badge={u.badge} size="sm" />
                      </div>
                      <div className="sg-ltr text-right text-xs text-[#007aff] dark:text-sky-400">
                        @{u.username}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {globalSearch.matchedChats.length > 0 && (
              <div>
                <div className="mb-1.5 px-2 text-xs font-bold text-slate-500">المحادثات والقنوات</div>
                {globalSearch.matchedChats.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelectChat(c.id);
                      setSearch('');
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl p-2 text-right hover:bg-slate-900/5 dark:hover:bg-white/6"
                  >
                    <Avatar
                      name={c.title}
                      imageUrl={c.avatarUrl}
                      gradient={c.avatarGradient}
                      size="sm"
                      kind={c.type === 'channel' ? 'channel' : c.type === 'group' ? 'group' : 'user'}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-sm font-semibold">
                        <span className="truncate">{c.title}</span>
                        <VerifiedBadge badge={c.badge} size="sm" />
                      </div>
                      {c.username && (
                        <div className="sg-ltr text-right text-xs text-slate-500">@{c.username}</div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {globalSearch.matchedMessages.length > 0 && (
              <div>
                <div className="mb-1.5 px-2 text-xs font-bold text-slate-500">
                  الرسائل الداخلية ({globalSearch.matchedMessages.length})
                </div>
                {globalSearch.matchedMessages.map(({ chat, msg }) => (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => {
                      onSelectChat(chat.id);
                      setSearch('');
                    }}
                    className="w-full rounded-2xl p-2.5 text-right hover:bg-slate-900/5 dark:hover:bg-white/6"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#007aff] dark:text-sky-400">{chat.title}</span>
                      <span className="sg-tabular text-slate-400">{formatTime(msg.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                      {msg.text}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {globalSearch.matchedUsers.length === 0 &&
              globalSearch.matchedChats.length === 0 &&
              globalSearch.matchedMessages.length === 0 && (
                <div className="py-16 text-center text-xs text-slate-500">لا توجد نتائج مطابقة</div>
              )}
          </div>
        ) : (
          <>
            {archivedChatsRaw.length > 0 && (
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="mb-1 flex w-full items-center justify-between rounded-2xl bg-slate-900/4 px-3 py-2 text-right transition hover:bg-slate-900/8 dark:bg-white/5 dark:hover:bg-white/8"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-500/20 text-slate-600 dark:text-slate-200">
                    <Archive className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">
                      {showArchived ? 'العودة إلى المحادثات' : 'المحادثات المؤرشفة'}
                    </div>
                    <div className="sg-tabular text-xs text-slate-500 dark:text-slate-400">
                      {archivedChatsRaw.length} محادثة
                    </div>
                  </div>
                </div>
                {showArchived ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </button>
            )}

            {visibleChats.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <MessageCircle className="mb-3 h-10 w-10 text-slate-400/50" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {effectiveFolderId !== 'all' ? 'لا توجد محادثات في هذا المجلد' : 'لا توجد محادثات بعد'}
                </p>
                {effectiveFolderId !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setActiveFolderId('all')}
                    className="mt-3 rounded-xl bg-[#007aff]/12 px-4 py-1.5 text-xs font-semibold text-[#007aff] dark:text-sky-400"
                  >
                    عرض جميع المحادثات
                  </button>
                )}
              </div>
            ) : (
              visibleChats.map((item) => {
                const list = messages[item.chat.id];
                const last = list && list.length > 0 ? list[list.length - 1] : null;
                const lastMessageRead = last ? last.readBy.some((id) => id !== currentUser.id) : false;

                return (
                  <ChatRow
                    key={item.chat.id}
                    chat={item.chat}
                    displayName={item.displayName}
                    displayAvatar={item.displayAvatar}
                    displayGradient={item.displayGradient}
                    displayBadge={item.displayBadge}
                    wearableGiftIconKey={item.wearableGiftIconKey}
                    isOnline={item.isOnline}
                    isActive={activeChatId === item.chat.id}
                    isOutgoingLast={item.chat.lastMessageSenderId === currentUser.id}
                    lastMessageRead={lastMessageRead}
                    hasStory={Boolean(item.storyInfo)}
                    hasUnseenStory={Boolean(item.storyInfo?.unseen)}
                    onOpenStory={
                      item.storyInfo ? () => onOpenStoryAtIndex(item.storyInfo!.idx) : undefined
                    }
                    typingText={typingMap[item.chat.id]}
                    editMode={editMode}
                    isSelected={selectedIds.includes(item.chat.id)}
                    isSwipedOpen={swipedChatId === item.chat.id}
                    onOpenSwipe={(open) => setSwipedChatId(open ? item.chat.id : null)}
                    onSelect={() => onSelectChat(item.chat.id)}
                    onToggleSelect={() => toggleSelected(item.chat.id)}
                    onTogglePin={() => onToggleChatFlag(item.chat.id, 'isPinned')}
                    onToggleMute={() => onToggleChatFlag(item.chat.id, 'isMuted')}
                    onToggleArchive={() => onToggleChatFlag(item.chat.id, 'isArchived')}
                    onDelete={() => onDeleteChat(item.chat.id)}
                    onOpenActions={() => setActionChatId(item.chat.id)}
                  />
                );
              })
            )}
          </>
        )}
      </div>

      {editMode && (
        <div className="sg-glass-strong absolute right-3 bottom-3 left-3 z-40 flex items-center justify-between gap-2 rounded-3xl px-4 py-2.5 shadow-2xl">
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => {
              onBulkAction(selectedIds, 'pin');
              exitEditMode();
            }}
            className="flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold text-[#007aff] disabled:opacity-40 dark:text-sky-400"
          >
            <Pin className="h-4.5 w-4.5" />
            <span>تثبيت</span>
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => {
              onBulkAction(selectedIds, 'archive');
              exitEditMode();
            }}
            className="flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold text-indigo-500 disabled:opacity-40"
          >
            <Archive className="h-4.5 w-4.5" />
            <span>أرشفة</span>
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => {
              onBulkAction(selectedIds, 'delete');
              exitEditMode();
            }}
            className="flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-semibold text-rose-500 disabled:opacity-40"
          >
            <Trash2 className="h-4.5 w-4.5" />
            <span>حذف ({selectedIds.length})</span>
          </button>
        </div>
      )}

      {actionChat && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3 backdrop-blur-xs sm:items-center"
          onClick={() => setActionChatId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="sg-glass-strong sg-sheet-up w-full max-w-sm overflow-hidden rounded-[28px] p-2 shadow-2xl"
          >
            <div className="mb-1 border-b border-[var(--sg-glass-hairline)] px-4 py-2.5 text-center">
              <div className="truncate text-sm font-bold">{actionChat.title}</div>
            </div>
            <QuickMenuBtn
              icon={<Pin className="h-4.5 w-4.5 text-sky-500" />}
              label={actionChat.isPinned ? 'إلغاء التثبيت' : 'تثبيت في الأعلى'}
              onClick={() => {
                onToggleChatFlag(actionChat.id, 'isPinned');
                setActionChatId(null);
              }}
            />
            <QuickMenuBtn
              icon={<Star className="h-4.5 w-4.5 text-amber-500" />}
              label={actionChat.isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              onClick={() => {
                onToggleChatFlag(actionChat.id, 'isFavorite');
                setActionChatId(null);
              }}
            />
            <QuickMenuBtn
              icon={
                actionChat.isMuted ? (
                  <Volume2 className="h-4.5 w-4.5 text-emerald-500" />
                ) : (
                  <VolumeX className="h-4.5 w-4.5 text-slate-500" />
                )
              }
              label={actionChat.isMuted ? 'إلغاء الكتم' : 'كتم الإشعارات'}
              onClick={() => {
                onToggleChatFlag(actionChat.id, 'isMuted');
                setActionChatId(null);
              }}
            />
            <QuickMenuBtn
              icon={<Archive className="h-4.5 w-4.5 text-indigo-500" />}
              label={actionChat.isArchived ? 'استرجاع من الأرشيف' : 'أرشفة المحادثة'}
              onClick={() => {
                onToggleChatFlag(actionChat.id, 'isArchived');
                setActionChatId(null);
              }}
            />
            <QuickMenuBtn
              icon={<Trash2 className="h-4.5 w-4.5 text-rose-500" />}
              label="حذف المحادثة"
              danger
              onClick={() => {
                onDeleteChat(actionChat.id);
                setActionChatId(null);
              }}
            />
            <button
              type="button"
              onClick={() => setActionChatId(null)}
              className="mt-1 flex min-h-[44px] w-full items-center justify-center rounded-2xl bg-slate-900/6 text-sm font-semibold dark:bg-white/10"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};

const QuickMenuBtn: React.FC<{
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
  onClick: () => void;
}> = ({ icon, label, danger, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition hover:bg-slate-900/6 dark:hover:bg-white/8 ${
      danger ? 'text-rose-500' : 'text-slate-800 dark:text-slate-100'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);
