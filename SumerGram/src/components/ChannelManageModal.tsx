import React, { useMemo, useState } from 'react';
import {
  Ban,
  BarChart3,
  Bot,
  Camera,
  Check,
  ChevronLeft,
  Copy,
  Edit3,
  Eye,
  Globe,
  History,
  Languages,
  Link2,
  Lock,
  MessageSquare,
  MessagesSquare,
  Palette,
  PenTool,
  Plus,
  RefreshCw,
  Search,
  Shield,
  SmilePlus,
  Trash2,
  TrendingUp,
  Undo2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AppleEmoji } from '../lib/appleEmoji';
import { compressImageFile, formatDateTime12h, getInviteLink } from '../lib/mediaUtils';
import type {
  ChannelAdminPermissions,
  ChannelRecentAction,
  SGChat,
  SGMessage,
  SGUser,
} from '../types/sumergram';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

export interface ChannelInfoPatch {
  title: string;
  description: string;
  username: string;
  avatarUrl?: string;
  isPrivateChannel?: boolean;
  inviteCode?: string;
  allowComments?: boolean;
  discussionChatId?: string | null;
  allowDirectMessages?: boolean;
  autoTranslate?: boolean;
  reactionsEnabled?: boolean;
  allowedReactions?: string[];
  welcomeEnabled?: boolean;
  welcomeMessage?: string;
  signMessages?: boolean;
  themeAccent?: string;
}

interface ChannelManageModalProps {
  chat: SGChat;
  currentUser: SGUser;
  users: SGUser[];
  allChats?: SGChat[];
  messages?: SGMessage[];
  recentActions: ChannelRecentAction[];
  onClose: () => void;
  onSaveInfo: (patch: ChannelInfoPatch) => Promise<void>;
  onSetAdmin: (userId: string, permissions: ChannelAdminPermissions | null) => Promise<void>;
  onAddSubscriber?: (userId: string) => Promise<void>;
  onRemoveSubscriber?: (userId: string) => Promise<void>;
  onRestoreSubscriber?: (userId: string) => Promise<void>;
  onDeleteChannel: () => Promise<void>;
  onNotify: (msg: string) => void;
}

type ManageSection = 'edit' | 'admins' | 'subscribers' | 'removed' | 'stats' | 'logs';
type LogFilter = 'all' | 'post' | 'delete' | 'admin' | 'join' | 'edit';

const DEFAULT_ADMIN_PERMS: ChannelAdminPermissions = {
  canChangeInfo: false,
  canPost: true,
  canEditMessages: true,
  canDelete: true,
  canInviteUsers: true,
  canAddAdmins: false,
};

const AVAILABLE_CHANNEL_REACTIONS = ['❤️', '👍', '🔥', '👏', '😂', '😮', '😢', '🎉'];

const ACCENT_PRESETS = [
  { id: '#2AABEE', label: 'أزرق سومر' },
  { id: '#38BDF8', label: 'سماوي مضيء' },
  { id: '#34D399', label: 'زمردي' },
  { id: '#A78BFA', label: 'بنفسجي ملكي' },
  { id: '#F59E0B', label: 'ذهبي عنبري' },
  { id: '#FB7185', label: 'وردي مرجاني' },
];

function groupLogsByDate(logs: ChannelRecentAction[]): { label: string; items: ChannelRecentAction[] }[] {
  const groups = new Map<string, ChannelRecentAction[]>();
  const sorted = [...logs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  for (const log of sorted) {
    const d = new Date(log.createdAt);
    const label = Number.isNaN(d.getTime())
      ? 'اليوم'
      : d.toLocaleDateString('ar-IQ', { day: 'numeric', month: 'long' });
    const list = groups.get(label) || [];
    list.push(log);
    groups.set(label, list);
  }
  return Array.from(groups.entries()).map(([label, items]) => ({ label, items }));
}

export const ChannelManageModal: React.FC<ChannelManageModalProps> = ({
  chat,
  currentUser,
  users,
  allChats = [],
  messages = [],
  recentActions,
  onClose,
  onSaveInfo,
  onSetAdmin,
  onAddSubscriber,
  onRemoveSubscriber,
  onRestoreSubscriber,
  onDeleteChannel,
  onNotify,
}) => {
  const [section, setSection] = useState<ManageSection>('edit');

  // Edit Channel draft states
  const [title, setTitle] = useState(chat.title || '');
  const [description, setDescription] = useState(chat.description || '');
  const [slug, setSlug] = useState(chat.username || '');
  const [avatarUrl, setAvatarUrl] = useState(chat.avatarUrl);
  const [isPrivate, setIsPrivate] = useState(Boolean(chat.isPrivateChannel));
  const [inviteCode, setInviteCode] = useState(
    chat.inviteCode || `sg_${chat.id.slice(-6).replace(/[^a-zA-Z0-9]/g, 'x')}`
  );
  const [allowComments, setAllowComments] = useState(Boolean(chat.allowComments));
  const [discussionChatId, setDiscussionChatId] = useState<string>(chat.discussionChatId || '');
  const [allowDirectMessages, setAllowDirectMessages] = useState(
    Boolean(chat.allowDirectMessages)
  );
  const [autoTranslate, setAutoTranslate] = useState(Boolean(chat.autoTranslate));
  const [reactionsEnabled, setReactionsEnabled] = useState(chat.reactionsEnabled !== false);
  const [allowedReactions, setAllowedReactions] = useState<string[]>(
    chat.allowedReactions && chat.allowedReactions.length > 0
      ? chat.allowedReactions
      : ['❤️', '👍', '🔥', '👏', '😂', '😮']
  );
  const [welcomeEnabled, setWelcomeEnabled] = useState(Boolean(chat.welcomeEnabled));
  const [welcomeMessage, setWelcomeMessage] = useState(chat.welcomeMessage || '');
  const [signMessages, setSignMessages] = useState(Boolean(chat.signMessages));
  const [themeAccent, setThemeAccent] = useState(chat.themeAccent || '#2AABEE');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Admins states
  const [adminSearch, setAdminSearch] = useState('');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [permDraft, setPermDraft] = useState<ChannelAdminPermissions>(DEFAULT_ADMIN_PERMS);

  // Subscribers states
  const [subSearch, setSubSearch] = useState('');
  const [showAddSub, setShowAddSub] = useState(false);

  // Logs filter
  const [logFilter, setLogFilter] = useState<LogFilter>('all');

  const isGroup = chat.type === 'group';
  const entityLabel = isGroup ? 'المجموعة' : 'القناة';
  const isOwner = chat.ownerId === currentUser.id || currentUser.role === 'developer';
  const myPerms = chat.adminPermissions?.[currentUser.id];
  const canManageAdmins = isOwner || Boolean(myPerms?.canAddAdmins);

  const userMap = useMemo(() => {
    const m = new Map<string, SGUser>();
    users.forEach((u) => m.set(u.id, u));
    return m;
  }, [users]);

  const currentAdmins = useMemo(() => {
    const ids = Array.from(new Set([chat.ownerId, ...chat.adminIds]));
    return ids.map((id) => userMap.get(id)).filter(Boolean) as SGUser[];
  }, [chat.ownerId, chat.adminIds, userMap]);

  const candidateAdmins = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return users
      .filter((u) => !u.isBanned && u.id !== chat.ownerId && u.id !== 'bot-maker')
      .filter((u) => !chat.adminIds.includes(u.id))
      .filter(
        (u) =>
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [users, adminSearch, chat.ownerId, chat.adminIds]);

  const removedIds = chat.removedUserIds || [];

  const subscribersList = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return chat.memberIds
      .filter((id) => !removedIds.includes(id))
      .map((id) => userMap.get(id))
      .filter(Boolean)
      .filter((u) => {
        const usr = u as SGUser;
        return (
          !q ||
          usr.name.toLowerCase().includes(q) ||
          usr.username.toLowerCase().includes(q)
        );
      }) as SGUser[];
  }, [chat.memberIds, removedIds, userMap, subSearch]);

  const addableSubscribers = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return users
      .filter(
        (u) =>
          !u.isBanned &&
          u.id !== 'bot-maker' &&
          !chat.memberIds.includes(u.id) &&
          !removedIds.includes(u.id)
      )
      .filter(
        (u) =>
          !q ||
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [users, chat.memberIds, removedIds, subSearch]);

  const removedUsersList = useMemo(
    () => removedIds.map((id) => userMap.get(id)).filter(Boolean) as SGUser[],
    [removedIds, userMap]
  );

  const linkableGroups = useMemo(
    () => allChats.filter((c) => c.type === 'group' && c.id !== chat.id),
    [allChats, chat.id]
  );

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return recentActions;
    return recentActions.filter((l) => l.action === logFilter);
  }, [recentActions, logFilter]);

  const groupedLogs = useMemo(() => groupLogsByDate(filteredLogs), [filteredLogs]);

  // Statistics computed from live channel data
  const stats = useMemo(() => {
    const totalSubs = Math.max(1, chat.memberIds.length);
    const totalPosts = messages.filter((m) => !m.isDeleted && m.kind !== 'system').length;
    const totalViews = messages.reduce(
      (sum, m) => sum + (m.viewsCount || (m.kind !== 'system' ? Math.max(1, Math.min(totalSubs, 1 + (m.readBy?.length || 0))) : 0)),
      0
    );
    const totalReactions = messages.reduce(
      (sum, m) => sum + (m.reactions || []).reduce((s, r) => s + r.userIds.length, 0),
      0
    );
    const avgViews = totalPosts > 0 ? Math.round(totalViews / totalPosts) : 0;
    const engagementPct =
      totalViews > 0 ? Math.min(100, Math.round((totalReactions / totalViews) * 100)) : 0;
    const recentJoins = recentActions.filter((a) => a.action === 'join').length;
    const recentLeaves = recentActions.filter((a) => a.action === 'leave').length;
    return { totalSubs, totalPosts, totalViews, totalReactions, avgViews, engagementPct, recentJoins, recentLeaves };
  }, [chat.memberIds.length, messages, recentActions]);

  const inviteUrl = getInviteLink(
    chat.id,
    isPrivate ? undefined : slug.trim() || chat.username,
    inviteCode
  );

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const url = await compressImageFile(f, 512, 0.84);
      setAvatarUrl(url);
    } catch {
      onNotify('تعذر قراءة الصورة');
    }
  };

  const handleRevokeInvite = () => {
    const nextCode = `sg_${Math.random().toString(36).slice(2, 10)}`;
    setInviteCode(nextCode);
    onNotify('تم توليد رابط دعوة جديد');
  };

  const handleCopyInvite = () => {
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    onNotify('تم نسخ رابط الدعوة');
  };

  const toggleAllowedReaction = (em: string) => {
    setAllowedReactions((prev) =>
      prev.includes(em) ? (prev.length > 1 ? prev.filter((x) => x !== em) : prev) : [...prev, em]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const cleanSlug = slug
      .trim()
      .replace(/^(?:https?:\/\/)?sg\.me\//i, '')
      .replace(/^@+/, '')
      .toLowerCase();
    if (!isPrivate && cleanSlug && !/^[a-z0-9_]{3,32}$/.test(cleanSlug)) {
      onNotify('الرابط القصير يجب أن يكون أحرف إنجليزية وأرقام فقط (3 أحرف على الأقل)');
      return;
    }
    setSaving(true);
    try {
      await onSaveInfo({
        title: title.trim(),
        description: description.trim(),
        username: isPrivate ? '' : cleanSlug,
        avatarUrl,
        isPrivateChannel: isPrivate,
        inviteCode,
        allowComments,
        discussionChatId: discussionChatId || null,
        allowDirectMessages,
        autoTranslate,
        reactionsEnabled,
        allowedReactions,
        welcomeEnabled,
        welcomeMessage: welcomeMessage.trim(),
        signMessages,
        themeAccent,
      });
      onNotify(`تم حفظ إعدادات ${entityLabel}`);
    } finally {
      setSaving(false);
    }
  };

  const startEditAdmin = (u: SGUser) => {
    setEditingUserId(u.id);
    const existing = chat.adminPermissions?.[u.id];
    setPermDraft({
      canChangeInfo: existing?.canChangeInfo ?? false,
      canPost: existing?.canPost ?? true,
      canEditMessages: existing?.canEditMessages ?? true,
      canDelete: existing?.canDelete ?? true,
      canInviteUsers: existing?.canInviteUsers ?? true,
      canAddAdmins: existing?.canAddAdmins ?? false,
    });
  };

  const saveAdminPerms = async () => {
    if (!editingUserId) return;
    await onSetAdmin(editingUserId, permDraft);
    setEditingUserId(null);
    onNotify('تم تحديث صلاحيات المشرف');
  };

  const navItems: { id: ManageSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'edit', label: 'الإعدادات', icon: <Edit3 className="h-3.5 w-3.5" /> },
    { id: 'admins', label: 'المشرفون', icon: <Shield className="h-3.5 w-3.5" />, badge: currentAdmins.length },
    { id: 'subscribers', label: 'المشتركون', icon: <Users className="h-3.5 w-3.5" />, badge: subscribersList.length },
    { id: 'removed', label: 'المزالة', icon: <Ban className="h-3.5 w-3.5" />, badge: removedUsersList.length || undefined },
    { id: 'stats', label: 'الإحصائيات', icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: 'logs', label: 'الإجراءات', icon: <History className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-1.5 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sg-glass-strong sg-sheet-up flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-[30px] shadow-2xl"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[var(--sg-glass-hairline)] bg-[#17212B]/80 px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <Avatar
              name={title || chat.title}
              imageUrl={avatarUrl}
              gradient={chat.avatarGradient}
              size="sm"
              kind={isGroup ? 'group' : 'channel'}
            />
            <div>
              <h2 className="text-[15.5px] font-bold leading-tight">إدارة {entityLabel}</h2>
              <p className="text-[11px] text-slate-400">
                {isPrivate ? `${entityLabel} خاصة` : `${entityLabel} عامة`} •{' '}
                <span className="sg-tabular">{subscribersList.length}</span>{' '}
                {isGroup ? 'عضو' : 'مشترك'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="sg-glass-btn flex h-9 w-9 items-center justify-center rounded-full text-slate-200 hover:bg-white/15"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Scrollable Clean Vector Navigation Strip */}
        <div className="sg-no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--sg-glass-hairline)] bg-slate-900/5 px-2.5 py-2 dark:bg-[#0E1621]/70">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition active:scale-95 ${
                  active
                    ? 'bg-[#2AABEE] text-white shadow-sm'
                    : 'sg-glass-btn text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`sg-tabular rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      active ? 'bg-white/25 text-white' : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="sg-scrollbar flex-1 overflow-y-auto p-4">
          {/* ── 1) Edit Channel / Settings ── */}
          {section === 'edit' && (
            <form onSubmit={handleSave} className="space-y-4 pb-2">
              <div className="flex flex-col items-center">
                <div className="relative rounded-full">
                  <Avatar
                    name={title || chat.title}
                    imageUrl={avatarUrl}
                    gradient={chat.avatarGradient}
                    size="xl"
                    kind={isGroup ? 'group' : 'channel'}
                  />
                  <label className="absolute bottom-0 left-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[#17212B] bg-[#2AABEE] text-white shadow">
                    <Camera className="h-3.5 w-3.5" />
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                </div>
              </div>

              {/* Name & Description */}
              <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                <div className="px-4 py-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    اسم {entityLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-transparent text-[15px] font-medium outline-none"
                  />
                </div>
                <div className="px-4 py-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                    الوصف
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="اكتب وصفاً مختصراً للقناة..."
                    className="w-full resize-none bg-transparent text-[14px] outline-none"
                  />
                </div>
              </div>

              {/* Channel Type: Public / Private + Invite Link */}
              <div className="sg-card-solid space-y-3 rounded-2xl p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  {isPrivate ? <Lock className="h-3.5 w-3.5 text-amber-400" /> : <Globe className="h-3.5 w-3.5 text-[#2AABEE]" />}
                  <span>نوع {entityLabel}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-900/6 p-1 dark:bg-black/25">
                  <button
                    type="button"
                    onClick={() => setIsPrivate(false)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
                      !isPrivate ? 'bg-[#2AABEE] text-white' : 'text-slate-400'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>عامة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPrivate(true)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
                      isPrivate ? 'bg-[#2AABEE] text-white' : 'text-slate-400'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>خاصة</span>
                  </button>
                </div>

                {!isPrivate ? (
                  <div className="rounded-xl bg-slate-900/6 px-3 py-2.5 dark:bg-black/25">
                    <label className="mb-1 block text-[10.5px] font-semibold text-slate-400">
                      المعرّف العام ({entityLabel})
                    </label>
                    <div className="flex items-center gap-0.5" dir="ltr">
                      <span className="text-[13.5px] font-semibold text-[#2AABEE]">sg.me/</span>
                      <input
                        type="text"
                        value={slug}
                        onChange={(e) =>
                          setSlug(e.target.value.replace(/^(?:https?:\/\/)?sg\.me\//i, '').replace(/^@+/, ''))
                        }
                        placeholder="channel_name"
                        className="w-full bg-transparent text-left text-[13.5px] font-medium outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 rounded-xl bg-slate-900/6 p-3 dark:bg-black/25">
                    <div className="text-[10.5px] font-semibold text-slate-400">رابط الدعوة الخاص</div>
                    <div dir="ltr" className="truncate text-left text-[13px] font-semibold text-[#2AABEE]">
                      {inviteUrl}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleCopyInvite}
                        className="sg-glass-btn flex h-8 flex-1 items-center justify-center gap-1.5 rounded-xl text-[11.5px] font-semibold text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ الرابط</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRevokeInvite}
                        className="sg-glass-btn flex h-8 items-center justify-center gap-1.5 rounded-xl px-3 text-[11.5px] font-semibold text-amber-400"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>تجديد</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Channel Feature Toggles (Exact Telegram Suite) */}
              <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                <SettingSwitchRow
                  icon={<MessagesSquare className="h-4 w-4 text-sky-400" />}
                  label="المناقشات والتعليقات"
                  desc="السماح للمشتركين بالتعليق على المنشورات"
                  checked={allowComments}
                  onChange={setAllowComments}
                />
                {allowComments && linkableGroups.length > 0 && (
                  <div className="px-4 py-2.5">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      مجموعة المناقشة المرتبطة
                    </label>
                    <select
                      value={discussionChatId}
                      onChange={(e) => setDiscussionChatId(e.target.value)}
                      className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-black/30"
                    >
                      <option value="">تعليقات مدمجة تلقائياً</option>
                      {linkableGroups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <SettingSwitchRow
                  icon={<MessageSquare className="h-4 w-4 text-emerald-400" />}
                  label="مراسلة القناة"
                  desc="تفعيل الرسائل المباشرة بين المتابعين والمشرفين"
                  checked={allowDirectMessages}
                  onChange={setAllowDirectMessages}
                />
                <SettingSwitchRow
                  icon={<Languages className="h-4 w-4 text-indigo-400" />}
                  label="ترجمة تلقائية للرسائل"
                  desc="عرض زر ترجمة سريع للمنشورات بلغات أجنبية"
                  checked={autoTranslate}
                  onChange={setAutoTranslate}
                />
                <SettingSwitchRow
                  icon={<PenTool className="h-4 w-4 text-amber-400" />}
                  label="توقيع الرسائل"
                  desc="إظهار اسم المشرف أسفل كل منشور"
                  checked={signMessages}
                  onChange={setSignMessages}
                />
                <SettingSwitchRow
                  icon={<SmilePlus className="h-4 w-4 text-pink-400" />}
                  label="التفاعلات"
                  desc="السماح بالتفاعل على منشورات القناة"
                  checked={reactionsEnabled}
                  onChange={setReactionsEnabled}
                />
                {reactionsEnabled && (
                  <div className="space-y-2 px-4 py-3">
                    <div className="text-[11px] font-semibold text-slate-400">
                      التفاعلات المسموحة ({allowedReactions.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {AVAILABLE_CHANNEL_REACTIONS.map((em) => {
                        const selected = allowedReactions.includes(em);
                        return (
                          <button
                            key={em}
                            type="button"
                            onClick={() => toggleAllowedReaction(em)}
                            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition active:scale-90 ${
                              selected
                                ? 'border-[#2AABEE] bg-[#2AABEE]/20'
                                : 'border-white/10 bg-white/5 opacity-45'
                            }`}
                          >
                            <AppleEmoji emoji={em} size={20} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Welcome Message */}
              <div className="sg-card-solid overflow-hidden rounded-2xl">
                <SettingSwitchRow
                  icon={<MessageSquare className="h-4 w-4 text-cyan-400" />}
                  label="رسالة ترحيبية"
                  desc="إرسال رسالة تلقائية للمنضمين الجدد"
                  checked={welcomeEnabled}
                  onChange={setWelcomeEnabled}
                />
                {welcomeEnabled && (
                  <div className="border-t border-[var(--sg-glass-hairline)] px-4 py-3">
                    <textarea
                      rows={2}
                      value={welcomeMessage}
                      onChange={(e) => setWelcomeMessage(e.target.value)}
                      placeholder="أهلاً بك في القناة..."
                      className="w-full resize-none rounded-xl bg-slate-900/6 p-2.5 text-xs outline-none dark:bg-black/25"
                    />
                  </div>
                )}
              </div>

              {/* Appearance Accent Picker */}
              <div className="sg-card-solid space-y-2.5 rounded-2xl p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                  <Palette className="h-3.5 w-3.5 text-[#2AABEE]" />
                  <span>مظهر {entityLabel}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setThemeAccent(preset.id)}
                      title={preset.label}
                      className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition ${
                        themeAccent === preset.id
                          ? 'border-white/40 bg-white/12 text-white'
                          : 'border-white/8 bg-white/4 text-slate-400'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: preset.id }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#2AABEE] text-sm font-bold text-white shadow-lg shadow-sky-500/20 transition active:scale-[0.98] disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
              </button>

              {isOwner && (
                <div className="pt-1">
                  {confirmDelete ? (
                    <div className="space-y-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-center">
                      <p className="text-xs font-semibold text-rose-300">
                        هل أنت متأكد من حذف {entityLabel} نهائياً مع جميع المنشورات؟
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={onDeleteChannel}
                          className="h-10 flex-1 rounded-xl bg-rose-500 text-xs font-bold text-white"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="sg-glass-btn h-10 flex-1 rounded-xl text-xs font-semibold"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/8 text-sm font-bold text-rose-400 transition hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>حذف {entityLabel}</span>
                    </button>
                  )}
                </div>
              )}
            </form>
          )}

          {/* ── 2) Administrators (6 Granular Permissions) ── */}
          {section === 'admins' && (
            <div className="space-y-4">
              {editingUserId && (
                <div className="space-y-3 rounded-2xl border border-[#2AABEE]/30 bg-[#2AABEE]/10 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-300">
                      صلاحيات {userMap.get(editingUserId)?.name}
                    </span>
                    <button type="button" onClick={() => setEditingUserId(null)}>
                      <X className="h-4 w-4 text-slate-400" />
                    </button>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <PermToggle
                      label="تغيير معلومات القناة"
                      checked={Boolean(permDraft.canChangeInfo)}
                      onChange={(v) => setPermDraft((p) => ({ ...p, canChangeInfo: v }))}
                    />
                    <PermToggle
                      label="نشر الرسائل"
                      checked={permDraft.canPost}
                      onChange={(v) => setPermDraft((p) => ({ ...p, canPost: v }))}
                    />
                    <PermToggle
                      label="تعديل الرسائل"
                      checked={Boolean(permDraft.canEditMessages)}
                      onChange={(v) => setPermDraft((p) => ({ ...p, canEditMessages: v }))}
                    />
                    <PermToggle
                      label="حذف الرسائل"
                      checked={permDraft.canDelete}
                      onChange={(v) => setPermDraft((p) => ({ ...p, canDelete: v }))}
                    />
                    <PermToggle
                      label="دعوة مستخدمين"
                      checked={Boolean(permDraft.canInviteUsers)}
                      onChange={(v) => setPermDraft((p) => ({ ...p, canInviteUsers: v }))}
                    />
                    <PermToggle
                      label="إضافة مشرفين"
                      checked={permDraft.canAddAdmins}
                      onChange={(v) => setPermDraft((p) => ({ ...p, canAddAdmins: v }))}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={saveAdminPerms}
                      className="flex h-9 flex-1 items-center justify-center gap-1 rounded-xl bg-[#2AABEE] text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>حفظ الصلاحيات</span>
                    </button>
                    {chat.adminIds.includes(editingUserId) && (
                      <button
                        type="button"
                        onClick={async () => {
                          await onSetAdmin(editingUserId, null);
                          setEditingUserId(null);
                          onNotify('تمت إزالة المشرف');
                        }}
                        className="flex h-9 items-center justify-center gap-1 rounded-xl bg-rose-500/15 px-3 text-xs font-bold text-rose-400"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        <span>إزالة</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 px-1 text-xs font-bold text-slate-400">
                  المشرفون الحاليون ({currentAdmins.length})
                </div>
                <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                  {currentAdmins.map((u) => {
                    const ownerRow = u.id === chat.ownerId;
                    const p = chat.adminPermissions?.[u.id];
                    const permsSummary = [
                      p?.canChangeInfo ? 'معلومات' : null,
                      (p?.canPost ?? true) ? 'نشر' : null,
                      p?.canEditMessages ? 'تعديل' : null,
                      (p?.canDelete ?? true) ? 'حذف' : null,
                      p?.canInviteUsers ? 'دعوة' : null,
                      p?.canAddAdmins ? 'إدارة' : null,
                    ]
                      .filter(Boolean)
                      .join(' • ');
                    return (
                      <div key={u.id} className="flex items-center gap-3 px-3.5 py-2.5">
                        <Avatar name={u.name} imageUrl={u.avatarUrl} gradient={u.avatarGradient} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 text-sm font-semibold">
                            <span className="truncate">{u.name}</span>
                            <VerifiedBadge badge={u.badge} size="sm" />
                            {u.isBot && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-400">
                                <Bot className="h-2.5 w-2.5" />
                                بوت
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {ownerRow
                              ? 'المالك'
                              : `تمت الترقية · ${permsSummary || 'مشرف'}`}
                          </div>
                        </div>
                        {!ownerRow && canManageAdmins && (
                          <button
                            type="button"
                            onClick={() => startEditAdmin(u)}
                            className="sg-glass-btn rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-[#2AABEE]"
                          >
                            الصلاحيات
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {canManageAdmins && (
                <div>
                  <div className="mb-2 px-1 text-xs font-bold text-slate-400">إضافة مشرف</div>
                  <div className="relative mb-2">
                    <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={adminSearch}
                      onChange={(e) => setAdminSearch(e.target.value)}
                      placeholder="ابحث بالاسم أو اليوزر..."
                      className="h-10 w-full rounded-xl bg-slate-900/6 pr-9 pl-3 text-xs outline-none dark:bg-white/8"
                    />
                  </div>
                  <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                    {candidateAdmins.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        لا توجد حسابات متاحة للإضافة
                      </div>
                    ) : (
                      candidateAdmins.map((u) => (
                        <div key={u.id} className="flex items-center gap-3 px-3.5 py-2.5">
                          <Avatar name={u.name} imageUrl={u.avatarUrl} gradient={u.avatarGradient} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-sm font-semibold">
                              <span className="truncate">{u.name}</span>
                              <VerifiedBadge badge={u.badge} size="sm" />
                            </div>
                            <div dir="ltr" className="text-right text-[11px] text-slate-400">
                              @{u.username}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => startEditAdmin(u)}
                            className="flex h-8 items-center gap-1 rounded-xl bg-[#2AABEE] px-2.5 text-[11px] font-bold text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>إضافة</span>
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── 3) Subscribers ── */}
          {section === 'subscribers' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddSub((v) => !v)}
                  className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#2AABEE] text-xs font-bold text-white"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{showAddSub ? 'إخفاء القائمة' : 'إضافة مشتركين'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="sg-glass-btn flex h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold text-[#2AABEE]"
                >
                  <Link2 className="h-4 w-4" />
                  <span>الدعوة عبر رابط</span>
                </button>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder="بحث في المشتركين..."
                  className="h-10 w-full rounded-xl bg-slate-900/6 pr-9 pl-3 text-xs outline-none dark:bg-white/8"
                />
              </div>

              {showAddSub && (
                <div className="space-y-1.5">
                  <div className="px-1 text-xs font-bold text-slate-400">إضافة من المستخدمين</div>
                  <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                    {addableSubscribers.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-400">لا يوجد مستخدمون آخرون</div>
                    ) : (
                      addableSubscribers.map((u) => (
                        <div key={u.id} className="flex items-center gap-3 px-3.5 py-2.5">
                          <Avatar name={u.name} imageUrl={u.avatarUrl} gradient={u.avatarGradient} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 text-sm font-semibold">
                              <span className="truncate">{u.name}</span>
                              <VerifiedBadge badge={u.badge} size="sm" />
                            </div>
                            <div dir="ltr" className="text-right text-[11px] text-slate-400">@{u.username}</div>
                          </div>
                          {onAddSubscriber && (
                            <button
                              type="button"
                              onClick={() => onAddSubscriber(u.id)}
                              className="flex h-8 items-center gap-1 rounded-xl bg-[#2AABEE] px-2.5 text-[11px] font-bold text-white"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>إضافة</span>
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                {subscribersList.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">لا يوجد مشتركون مطابقون</div>
                ) : (
                  subscribersList.map((u) => {
                    const joinedIso = chat.memberJoinedAt?.[u.id] || chat.createdAt;
                    const botHasAccess = chat.adminIds.includes(u.id);
                    const canRemove = isOwner && u.id !== chat.ownerId && Boolean(onRemoveSubscriber);
                    return (
                      <div key={u.id} className="flex items-center gap-3 px-3.5 py-2.5">
                        <Avatar name={u.name} imageUrl={u.avatarUrl} gradient={u.avatarGradient} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 text-sm font-semibold">
                            <span className="truncate">{u.name}</span>
                            <VerifiedBadge badge={u.badge} size="sm" />
                          </div>
                          <div className="sg-tabular text-[11px] text-slate-400">
                            {u.isBot
                              ? botHasAccess
                                ? 'يمكنه الوصول للرسائل'
                                : 'لا يمكنه الوصول للرسائل'
                              : `انضم ${formatDateTime12h(joinedIso)}`}
                          </div>
                        </div>
                        {u.id === chat.ownerId ? (
                          <span className="rounded-md bg-[#2AABEE]/15 px-2 py-0.5 text-[10px] font-bold text-[#2AABEE]">
                            المالك
                          </span>
                        ) : chat.adminIds.includes(u.id) ? (
                          <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                            مشرف
                          </span>
                        ) : null}
                        {canRemove && (
                          <button
                            type="button"
                            onClick={() => onRemoveSubscriber?.(u.id)}
                            aria-label="إزالة"
                            className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/12"
                          >
                            <UserMinus className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ── 4) Removed / Banned Users ── */}
          {section === 'removed' && (
            <div className="space-y-3">
              <div className="px-1 text-xs text-slate-400">
                المستخدمون المحظورون أو المزالون من {entityLabel} ({removedUsersList.length})
              </div>
              {removedUsersList.length === 0 ? (
                <div className="sg-card-solid flex flex-col items-center justify-center rounded-2xl py-12 text-center">
                  <Ban className="mb-2 h-8 w-8 text-slate-500/60" />
                  <p className="text-xs font-medium text-slate-400">لا يوجد مستخدمون مزالون حالياً</p>
                </div>
              ) : (
                <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                  {removedUsersList.map((u) => (
                    <div key={u.id} className="flex items-center gap-3 px-3.5 py-2.5">
                      <Avatar name={u.name} imageUrl={u.avatarUrl} gradient={u.avatarGradient} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 text-sm font-semibold">
                          <span className="truncate">{u.name}</span>
                          <VerifiedBadge badge={u.badge} size="sm" />
                        </div>
                        <div className="text-[11px] text-rose-400">تمت إزالته من قبل الإدارة</div>
                      </div>
                      {onRestoreSubscriber && (
                        <button
                          type="button"
                          onClick={() => onRestoreSubscriber(u.id)}
                          className="sg-glass-btn flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-bold text-emerald-400"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          <span>فك الحظر</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── 5) Statistics ── */}
          {section === 'stats' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <StatCard icon={<Users className="h-4 w-4 text-[#2AABEE]" />} label="إجمالي المشتركين" value={String(stats.totalSubs)} />
                <StatCard icon={<Eye className="h-4 w-4 text-emerald-400" />} label="إجمالي المشاهدات" value={String(stats.totalViews)} />
                <StatCard icon={<TrendingUp className="h-4 w-4 text-amber-400" />} label="معدل المشاهدة / منشور" value={String(stats.avgViews)} />
                <StatCard icon={<SmilePlus className="h-4 w-4 text-pink-400" />} label="نسبة التفاعل" value={`${stats.engagementPct}%`} />
              </div>
              <div className="sg-card-solid space-y-3 rounded-2xl p-4">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>ملخص النشاط</span>
                  <span className="sg-tabular text-slate-400">{stats.totalPosts} منشور</span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">انضمامات جديدة</span>
                    <span className="sg-tabular font-bold text-emerald-400">+{stats.recentJoins}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">مغادرات</span>
                    <span className="sg-tabular font-bold text-rose-400">-{stats.recentLeaves}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">إجمالي التفاعلات</span>
                    <span className="sg-tabular font-bold text-sky-400">{stats.totalReactions}</span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-[#2AABEE] to-emerald-400 transition-all"
                    style={{ width: `${Math.max(8, stats.engagementPct)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── 6) Recent Actions (Grouped by Date + Bottom Filter Bar) ── */}
          {section === 'logs' && (
            <div className="space-y-3">
              {groupedLogs.length === 0 ? (
                <div className="sg-card-solid flex flex-col items-center justify-center rounded-2xl py-12 text-center">
                  <History className="mb-2 h-8 w-8 text-slate-500/60" />
                  <p className="text-xs font-medium text-slate-400">لا توجد إجراءات مطابقة</p>
                </div>
              ) : (
                groupedLogs.map((group) => (
                  <div key={group.label} className="space-y-2">
                    <div className="flex justify-center">
                      <span className="sg-date-pill rounded-full px-3 py-1 text-[11px] font-semibold">
                        {group.label}
                      </span>
                    </div>
                    <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                      {group.items.map((log) => (
                        <div key={log.id} className="px-4 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#2AABEE]">{log.actorName}</span>
                            <span className="sg-tabular text-[10.5px] text-slate-400">
                              {formatDateTime12h(log.createdAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-200">
                            {log.summary}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}

              {/* Filter Chips */}
              <div className="sg-no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-1">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'post', label: 'منشورات' },
                    { id: 'edit', label: 'تعديلات' },
                    { id: 'delete', label: 'حذف' },
                    { id: 'admin', label: 'مشرفون' },
                    { id: 'join', label: 'انضمام' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLogFilter(f.id)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                      logFilter === f.id
                        ? 'bg-[#2AABEE] text-white'
                        : 'sg-glass-btn text-slate-400'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const SettingSwitchRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ icon, label, desc, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right transition hover:bg-white/[0.03]"
  >
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/8">
        {icon}
      </span>
      <div className="min-w-0">
        <div className="text-[13.5px] font-semibold">{label}</div>
        {desc && <div className="truncate text-[11px] text-slate-400">{desc}</div>}
      </div>
    </div>
    <span
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-[#2AABEE]' : 'bg-slate-600/50'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
          checked ? 'left-0.5' : 'right-0.5'
        }`}
      />
    </span>
  </button>
);

const PermToggle: React.FC<{
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}> = ({ label, checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between rounded-xl bg-black/20 px-3 py-2 text-right transition hover:bg-black/30"
  >
    <span className="font-semibold">{label}</span>
    <span className="flex items-center gap-1.5">
      <ChevronLeft className="h-3.5 w-3.5 text-slate-500" />
      <span
        className={`relative h-5 w-9 rounded-full transition-colors ${
          checked ? 'bg-[#2AABEE]' : 'bg-slate-600/60'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
            checked ? 'left-0.5' : 'right-0.5'
          }`}
        />
      </span>
    </span>
  </button>
);

const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
}> = ({ icon, label, value }) => (
  <div className="sg-card-solid rounded-2xl p-3.5">
    <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-white/8">
      {icon}
    </div>
    <div className="sg-tabular text-xl font-bold">{value}</div>
    <div className="text-[11px] text-slate-400">{label}</div>
  </div>
);
