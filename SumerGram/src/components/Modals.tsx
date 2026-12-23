import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  AtSign,
  Camera,
  Check,
  Copy,
  Download,
  Flag,
  Globe,
  Link2,
  Lock,
  MessageCircle,
  Search,
  Users,
  X,
} from 'lucide-react';
import { AVATAR_GRADIENTS } from '../data/stickers';
import {
  compressImageFile,
  getInviteLink,
  getSuggestedMediaFilename,
  saveMediaFile,
} from '../lib/mediaUtils';
import type { SGChat, SGMessage, SGUser } from '../types/sumergram';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

export const NewChatModal: React.FC<{
  mode: 'private' | 'group' | 'channel';
  currentUser: SGUser;
  users: SGUser[];
  onStartPrivate: (targetUserId: string) => void;
  onCreateGroupOrChannel: (payload: {
    type: 'group' | 'channel';
    title: string;
    username?: string;
    description?: string;
    avatarUrl?: string;
    avatarGradient: string;
    memberIds: string[];
    isPrivateChannel?: boolean;
  }) => Promise<void>;
  onClose: () => void;
}> = ({ mode, currentUser, users, onStartPrivate, onCreateGroupOrChannel, onClose }) => {
  const [channelStep, setChannelStep] = useState<1 | 2>(1);
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [description, setDescription] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [isPrivateChannel, setIsPrivateChannel] = useState(false);
  const [previewInviteCode] = useState(() => Math.random().toString(36).slice(2, 10));
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [gradient, setGradient] = useState(AVATAR_GRADIENTS[1]);
  const [error, setError] = useState('');

  const others = useMemo(
    () =>
      users
        .filter((u) => u.id !== currentUser.id && !u.isBanned)
        .filter(
          (u) =>
            !search.trim() ||
            u.name.toLowerCase().includes(search.toLowerCase()) ||
            u.username.toLowerCase().includes(search.toLowerCase())
        ),
    [users, currentUser.id, search]
  );

  const toggleUser = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAvatarPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const url = await compressImageFile(f, 512, 0.85);
      setAvatarUrl(url);
    } catch {
      // ignore
    }
  };

  const cleanSlug = username.trim().replace(/^@+/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');

  const submitChannel = async () => {
    if (title.trim().length < 2) {
      setError('اكتب اسم القناة (حرفين على الأقل)');
      setChannelStep(1);
      return;
    }
    if (!isPrivateChannel && cleanSlug && cleanSlug.length < 3) {
      setError('الرابط القصير يجب أن يكون 3 أحرف إنجليزية على الأقل');
      return;
    }
    await onCreateGroupOrChannel({
      type: 'channel',
      title: title.trim(),
      username: isPrivateChannel ? undefined : cleanSlug || undefined,
      description: description.trim() || undefined,
      avatarUrl,
      avatarGradient: gradient,
      memberIds: selectedIds,
      isPrivateChannel,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-md">
      <div className="sg-glass-strong sg-pop flex max-h-[86vh] w-full max-w-md flex-col overflow-hidden rounded-[30px] shadow-2xl">
        <header className="flex items-center justify-between border-b border-[var(--sg-glass-hairline)] px-5 py-4">
          <div className="flex items-center gap-2">
            {mode === 'channel' && channelStep === 2 && (
              <button
                type="button"
                onClick={() => {
                  setChannelStep(1);
                  setError('');
                }}
                aria-label="الخطوة السابقة"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/6 dark:bg-white/10"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <h3 className="text-base font-bold">
              {mode === 'private'
                ? 'محادثة جديدة'
                : mode === 'group'
                  ? 'إنشاء مجموعة جديدة'
                  : channelStep === 1
                    ? 'قناة جديدة (1/2)'
                    : 'نوع القناة والرابط (2/2)'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-slate-900/6 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="sg-scrollbar flex-1 space-y-3 overflow-y-auto p-4">
          {mode === 'channel' && channelStep === 1 && (
            <div className="space-y-4">
              <div className="flex flex-col items-center">
                <div className="relative">
                  <Avatar
                    name={title || 'قناة'}
                    imageUrl={avatarUrl}
                    gradient={gradient}
                    size="xl"
                    kind="channel"
                  />
                  <label className="absolute bottom-0 left-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--sg-bg-mid)] bg-[#007aff] text-white shadow">
                    <Camera className="h-3.5 w-3.5" />
                    <input type="file" accept="image/*" onChange={handleAvatarPick} className="hidden" />
                  </label>
                </div>
                <div className="mt-3 flex gap-2">
                  {AVATAR_GRADIENTS.slice(0, 6).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGradient(g)}
                      className={`h-6 w-6 rounded-full bg-gradient-to-br ${g} ${
                        gradient === g ? 'ring-2 ring-[#007aff] ring-offset-2' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/55 dark:bg-white/6">
                <div className="px-3.5 py-2.5">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">اسم القناة</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setError('');
                    }}
                    placeholder="أدخل اسم القناة"
                    className="w-full bg-transparent text-[15px] font-medium outline-none"
                  />
                </div>
                <div className="px-3.5 py-2.5">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">الوصف (اختياري)</label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="اكتب نبذة تعريفية عن القناة..."
                    className="w-full resize-none bg-transparent text-sm outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {mode === 'channel' && channelStep === 2 && (
            <div className="space-y-4">
              <div className="divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/55 dark:bg-white/6">
                <button
                  type="button"
                  onClick={() => setIsPrivateChannel(false)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-right transition hover:bg-slate-900/4 dark:hover:bg-white/6"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-500/15 text-[#007aff]">
                    <Globe className="h-4.5 w-4.5" />
                  </span>
                  <div className="flex-1">
                    <div className="text-sm font-bold">قناة عامة</div>
                    <div className="text-[11.5px] text-slate-500">يمكن العثور عليها عبر الرابط القصير sg.me</div>
                  </div>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                      !isPrivateChannel ? 'border-[#007aff] bg-[#007aff] text-white' : 'border-slate-400/50'
                    }`}
                  >
                    {!isPrivateChannel && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrivateChannel(true)}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-right transition hover:bg-slate-900/4 dark:hover:bg-white/6"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/15 text-amber-500">
                    <Lock className="h-4.5 w-4.5" />
                  </span>
                  <div className="flex-1">
                    <div className="text-sm font-bold">قناة خاصة</div>
                    <div className="text-[11.5px] text-slate-500">لا يمكن الانضمام لها إلا عبر رابط الدعوة</div>
                  </div>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                      isPrivateChannel ? 'border-[#007aff] bg-[#007aff] text-white' : 'border-slate-400/50'
                    }`}
                  >
                    {isPrivateChannel && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                </button>
              </div>

              {!isPrivateChannel ? (
                <div className="space-y-1.5 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/55 p-3.5 dark:bg-white/6">
                  <label className="block text-[11.5px] font-semibold text-slate-500">رابط القناة القصير</label>
                  <div className="flex items-center gap-1" dir="ltr">
                    <span className="text-sm font-bold text-[#007aff] dark:text-sky-400">sg.me/</span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value.replace(/^@+/, ''));
                        setError('');
                      }}
                      placeholder="my_channel"
                      className="w-full bg-transparent text-left text-sm font-semibold outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/55 p-3.5 dark:bg-white/6">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-500">رابط الدعوة الخاص</div>
                    <div dir="ltr" className="truncate text-right text-sm font-bold text-[#007aff] dark:text-sky-400">
                      sg.me/+{previewInviteCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`sg.me/+${previewInviteCode}`).catch(() => {});
                      setCopiedInvite(true);
                      setTimeout(() => setCopiedInvite(false), 1600);
                    }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#007aff]/12 text-[#007aff]"
                  >
                    {copiedInvite ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'group' && (
            <div className="space-y-2.5">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="اسم المجموعة"
                className="h-11 w-full rounded-xl bg-white/70 px-3.5 text-sm outline-none dark:bg-slate-900/55"
              />
              <div className="relative">
                <AtSign className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="group_link"
                  className="h-10 w-full rounded-xl bg-white/70 pr-9 pl-3 text-left text-xs outline-none dark:bg-slate-900/55"
                />
              </div>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="وصف مختصر (اختياري)"
                className="w-full rounded-xl bg-white/70 p-3 text-xs outline-none dark:bg-slate-900/55"
              />
              <div className="flex gap-2">
                {AVATAR_GRADIENTS.slice(0, 6).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGradient(g)}
                    className={`h-7 w-7 rounded-full bg-gradient-to-br ${g} ${
                      gradient === g ? 'ring-2 ring-sky-500 ring-offset-2' : ''
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {mode !== 'channel' && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="بحث"
                  className="h-10 w-full rounded-xl bg-slate-900/6 pr-10 pl-3 text-xs outline-none dark:bg-white/7"
                />
              </div>

              <div className="space-y-1">
                {others.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    لا يوجد مستخدمون مطابقون
                  </div>
                ) : (
                  others.map((u) => {
                    const picked = selectedIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => (mode === 'private' ? onStartPrivate(u.id) : toggleUser(u.id))}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl p-2.5 text-right transition ${
                          picked ? 'bg-sky-500/15' : 'hover:bg-slate-900/5 dark:hover:bg-white/6'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Avatar name={u.name} imageUrl={u.avatarUrl} gradient={u.avatarGradient} size="sm" isOnline={u.isOnline} />
                          <div>
                            <div className="flex items-center gap-1 text-sm font-semibold">
                              <span>{u.name}</span>
                              <VerifiedBadge badge={u.badge} size="sm" />
                            </div>
                            <div className="sg-ltr text-right text-xs text-slate-500">@{u.username}</div>
                          </div>
                        </div>
                        {mode === 'private' ? (
                          <MessageCircle className="h-4 w-4 text-sky-500" />
                        ) : (
                          <input type="checkbox" readOnly checked={picked} className="h-4 w-4 accent-sky-500" />
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}

          {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
        </div>

        {mode === 'channel' && (
          <div className="border-t border-[var(--sg-glass-hairline)] p-4">
            {channelStep === 1 ? (
              <button
                type="button"
                onClick={() => {
                  if (title.trim().length < 2) {
                    setError('اكتب اسم القناة (حرفين على الأقل)');
                    return;
                  }
                  setError('');
                  setChannelStep(2);
                }}
                className="h-11 w-full rounded-2xl bg-[#007aff] text-sm font-bold text-white shadow-md"
              >
                التالي
              </button>
            ) : (
              <button
                type="button"
                onClick={submitChannel}
                className="h-11 w-full rounded-2xl bg-[#007aff] text-sm font-bold text-white shadow-md"
              >
                إنشاء القناة
              </button>
            )}
          </div>
        )}

        {mode === 'group' && (
          <div className="border-t border-[var(--sg-glass-hairline)] p-4">
            <button
              type="button"
              onClick={async () => {
                if (title.trim().length < 2) {
                  setError('اكتب اسماً واضحاً (حرفين على الأقل)');
                  return;
                }
                await onCreateGroupOrChannel({
                  type: 'group',
                  title: title.trim(),
                  username: username.trim() || undefined,
                  description: description.trim() || undefined,
                  avatarGradient: gradient,
                  memberIds: selectedIds,
                });
                onClose();
              }}
              className="h-11 w-full rounded-2xl bg-[#007aff] text-sm font-semibold text-white"
            >
              إنشاء المجموعة
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const ForwardModal: React.FC<{
  chats: SGChat[];
  onForwardTo: (chatId: string) => void;
  onClose: () => void;
}> = ({ chats, onForwardTo, onClose }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
    <div className="sg-glass-strong sg-pop w-full max-w-sm overflow-hidden rounded-[28px] shadow-2xl">
      <div className="flex items-center justify-between border-b border-[var(--sg-glass-hairline)] px-5 py-3.5">
        <h3 className="text-sm font-bold">إعادة توجيه إلى...</h3>
        <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-slate-900/6">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="sg-scrollbar max-h-80 space-y-1 overflow-y-auto p-3">
        {chats.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onForwardTo(c.id)}
            className="flex w-full items-center gap-3 rounded-2xl p-2 text-right hover:bg-slate-900/5 dark:hover:bg-white/8"
          >
            <Avatar
              name={c.title}
              imageUrl={c.avatarUrl}
              gradient={c.avatarGradient}
              size="sm"
              kind={c.type === 'saved' ? 'saved' : c.type === 'channel' ? 'channel' : c.type === 'group' ? 'group' : 'user'}
            />
            <span className="truncate text-sm font-semibold">{c.title}</span>
          </button>
        ))}
      </div>
    </div>
  </div>
);

export const ChatInfoDrawer: React.FC<{
  chat: SGChat;
  users: SGUser[];
  messages: SGMessage[];
  onClose: () => void;
  onToggleMute: () => void;
  onTogglePinChat: () => void;
  onToggleFavorite: () => void;
  onReport: (reason: string) => void;
  onStartPrivate: (userId: string) => void;
}> = ({
  chat,
  users,
  messages,
  onClose,
  onToggleMute,
  onTogglePinChat,
  onToggleFavorite,
  onReport,
  onStartPrivate,
}) => {
  const [reportText, setReportText] = useState('');
  const [reported, setReported] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const sharedImages = useMemo(
    () => messages.filter((m) => m.kind === 'image' && m.mediaUrl),
    [messages]
  );
  const members = useMemo(
    () => users.filter((u) => chat.memberIds.includes(u.id)),
    [users, chat.memberIds]
  );
  const inviteLink = getInviteLink(chat.id, chat.username, chat.inviteCode);

  const copyInvite = () => {
    navigator.clipboard?.writeText(inviteLink).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-xs lg:relative lg:inset-auto lg:w-[320px] lg:shrink-0 lg:bg-transparent lg:backdrop-blur-none">
      <div className="sg-glass-strong flex h-full w-[320px] max-w-[90vw] flex-col border-r border-[var(--sg-glass-hairline)] shadow-2xl lg:shadow-none">
        <header className="flex items-center justify-between border-b border-[var(--sg-glass-hairline)] px-4 py-3.5">
          <h3 className="text-sm font-bold">
            {chat.type === 'channel' ? 'معلومات القناة' : chat.type === 'group' ? 'معلومات المجموعة' : 'الملف الشخصي'}
          </h3>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-slate-900/6">
            <X className="h-4.5 w-4.5" />
          </button>
        </header>

        <div className="sg-scrollbar flex-1 space-y-5 overflow-y-auto p-4">
          <div className="flex flex-col items-center text-center">
            <Avatar
              name={chat.title}
              imageUrl={chat.avatarUrl}
              gradient={chat.avatarGradient}
              size="xl"
              kind={chat.type === 'saved' ? 'saved' : chat.type === 'channel' ? 'channel' : chat.type === 'group' ? 'group' : 'user'}
            />
            <div className="mt-3 flex items-center gap-1.5">
              <span className="text-lg font-bold">{chat.title}</span>
              <VerifiedBadge badge={chat.badge} size="md" />
            </div>
            {(chat.type === 'channel' || chat.type === 'group') && (
              <div className="sg-tabular mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                {chat.isPrivateChannel && <Lock className="h-3 w-3" />}
                <span>
                  {Math.max(1, chat.memberIds.length)} {chat.type === 'channel' ? 'مشترك' : 'عضو'}
                </span>
              </div>
            )}
            {chat.username && (
              <button
                type="button"
                onClick={copyInvite}
                className="sg-ltr mt-1 inline-flex items-center gap-1 text-xs font-medium text-sky-500 hover:underline"
              >
                <span>@{chat.username}</span>
                {copiedLink ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
              </button>
            )}
            {chat.description && (
              <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {chat.description}
              </p>
            )}
          </div>

          {/* Copyable Invite Link for Channels / Groups */}
          {(chat.type === 'channel' || chat.type === 'group') && (
            <div className="rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/45 p-3 dark:bg-white/5">
              <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span className="flex items-center gap-1">
                  <Link2 className="h-3.5 w-3.5 text-sky-500" />
                  رابط الدعوة
                </span>
                <button
                  type="button"
                  onClick={copyInvite}
                  className="text-sky-600 dark:text-sky-400"
                >
                  {copiedLink ? 'تم النسخ!' : 'نسخ'}
                </button>
              </div>
              <div className="sg-ltr truncate text-left text-xs text-slate-700 dark:text-slate-200">
                {inviteLink}
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              className="h-10 rounded-xl border border-[var(--sg-glass-hairline)] bg-white/50 text-[11.5px] font-semibold dark:bg-white/6"
            >
              {chat.isMuted ? 'إلغاء الكتم' : 'كتم'}
            </button>
            <button
              type="button"
              onClick={onTogglePinChat}
              className="h-10 rounded-xl border border-[var(--sg-glass-hairline)] bg-white/50 text-[11.5px] font-semibold dark:bg-white/6"
            >
              {chat.isPinned ? 'إلغاء التثبيت' : 'تثبيت'}
            </button>
            <button
              type="button"
              onClick={onToggleFavorite}
              className="h-10 rounded-xl border border-[var(--sg-glass-hairline)] bg-white/50 text-[11.5px] font-semibold dark:bg-white/6"
            >
              {chat.isFavorite ? 'إزالة مفضلة' : 'مفضلة'}
            </button>
          </div>

          {sharedImages.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-bold text-slate-500">
                الصور المشتركة ({sharedImages.length})
              </h4>
              <div className="grid grid-cols-3 gap-1.5">
                {sharedImages.slice(-9).map((m) => (
                  <img
                    key={m.id}
                    src={m.mediaUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="aspect-square rounded-xl object-cover"
                  />
                ))}
              </div>
            </div>
          )}

          {members.length > 0 && (
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-500">
                <Users className="h-3.5 w-3.5" />
                الأعضاء ({members.length})
              </h4>
              <div className="space-y-1">
                {members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onStartPrivate(m.id)}
                    className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-right hover:bg-slate-900/5 dark:hover:bg-white/6"
                  >
                    <Avatar name={m.name} imageUrl={m.avatarUrl} gradient={m.avatarGradient} size="xs" isOnline={m.isOnline} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 text-xs font-semibold">
                        <span className="truncate">{m.name}</span>
                        <VerifiedBadge badge={m.badge} size="sm" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {chat.id !== 'channel-sumergram' && chat.type !== 'saved' && (
            <div className="border-t border-[var(--sg-glass-hairline)] pt-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-rose-500">
                <Flag className="h-3.5 w-3.5" />
                إبلاغ للإدارة
              </div>
              {reported ? (
                <p className="text-xs text-emerald-600">تم إرسال البلاغ للوحة المطور.</p>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={reportText}
                    onChange={(e) => setReportText(e.target.value)}
                    placeholder="سبب البلاغ..."
                    className="h-9 flex-1 rounded-xl bg-white/70 px-3 text-xs outline-none dark:bg-white/8"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!reportText.trim()) return;
                      onReport(reportText.trim());
                      setReported(true);
                    }}
                    className="h-9 rounded-xl bg-rose-500 px-3 text-xs font-semibold text-white"
                  >
                    إرسال
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ImageLightbox: React.FC<{
  url: string;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}> = ({ url, onClose, onNotify }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
    onClick={onClose}
  >
    <div
      className="absolute top-4 right-4 left-4 flex items-center justify-between"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={async () => {
          const fileName = getSuggestedMediaFilename('image', undefined, url);
          const ok = await saveMediaFile(url, fileName);
          onNotify?.(ok ? 'تم حفظ الصورة' : 'تعذر حفظ الصورة');
        }}
        className="flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/15 px-4 text-xs font-bold text-white backdrop-blur-md transition active:scale-95 hover:bg-white/25"
      >
        <Download className="h-4 w-4" />
        <span>حفظ الصورة</span>
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="إغلاق"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/15 text-white backdrop-blur-md transition active:scale-95 hover:bg-white/25"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
    <img
      src={url}
      alt="عرض الصورة"
      referrerPolicy="no-referrer"
      onClick={(e) => e.stopPropagation()}
      className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
    />
  </div>
);
