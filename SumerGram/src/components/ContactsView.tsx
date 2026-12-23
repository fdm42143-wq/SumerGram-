import React, { useMemo, useState } from 'react';
import { Check, Copy, Search, Share2, UserPlus, X } from 'lucide-react';
import { AppleEmojiText } from '../lib/appleEmoji';
import { formatLastSeenArabic, isUserCurrentlyOnline } from '../lib/mediaUtils';
import type { SGUser } from '../types/sumergram';
import { Avatar } from './Avatar';
import { VerifiedBadge } from './VerifiedBadge';

interface ContactsViewProps {
  currentUser: SGUser;
  users: SGUser[];
  contactAliases?: Record<string, string>;
  hideLastSeen: boolean;
  onStartChat: (userId: string) => void;
  onNotify: (msg: string) => void;
  onSaveContactAlias?: (userId: string, alias: string) => void;
}

export const ContactsView: React.FC<ContactsViewProps> = ({
  currentUser,
  users,
  contactAliases = {},
  hideLastSeen,
  onStartChat,
  onNotify,
  onSaveContactAlias,
}) => {
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [handleInput, setHandleInput] = useState('');
  const [addError, setAddError] = useState('');
  const [copied, setCopied] = useState(false);

  const getDisplayName = (u: SGUser) => {
    const alias = contactAliases?.[u.id]?.trim();
    return alias || u.name;
  };

  const isSavedContact = (u: SGUser) => {
    const alias = contactAliases?.[u.id]?.trim();
    return Boolean(alias);
  };

  const grouped = useMemo(() => {
    const raw = search.trim().toLowerCase();
    const cleanHandle = raw.replace(/^@+/, '');

    const list = users
      .filter((u) => u.id !== currentUser.id && !u.isBanned)
      .filter((u) => isSavedContact(u))
      .filter((u) => {
        if (!cleanHandle) return true;
        const alias = (contactAliases?.[u.id] || '').toLowerCase();
        const name = (u.name || '').toLowerCase();
        const username = (u.username || '').toLowerCase();
        return (
          alias.includes(raw) ||
          name.includes(raw) ||
          username.includes(cleanHandle)
        );
      })
      .sort((a, b) => getDisplayName(a).localeCompare(getDisplayName(b), 'ar'));

    const map = new Map<string, SGUser[]>();
    for (const u of list) {
      const displayName = getDisplayName(u);
      const letter = (displayName.trim()[0] || '#').toUpperCase();
      if (!map.has(letter)) map.set(letter, []);
      map.get(letter)!.push(u);
    }
    return Array.from(map.entries());
  }, [users, currentUser.id, search, contactAliases]);

  const handleAddByUsername = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = handleInput.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) return;
    const found = users.find(
      (u) => u.username.toLowerCase() === clean && u.id !== currentUser.id
    );
    if (!found) {
      setAddError('لم يتم العثور على مستخدم بهذا اليوزر');
      return;
    }

    if (onSaveContactAlias && !contactAliases?.[found.id]?.trim()) {
      onSaveContactAlias(found.id, found.name);
    }

    setAddOpen(false);
    setHandleInput('');
    setAddError('');
    onStartChat(found.id);
  };

  const handleInvite = () => {
    const link = `sg.me/${currentUser.username}`;
    if (navigator.share) {
      navigator
        .share({ title: 'سومرگرام', text: 'انضم إليّ على سومرگرام:', url: link })
        .catch(() => {});
    } else {
      navigator.clipboard?.writeText(link).catch(() => {});
      setCopied(true);
      onNotify('تم نسخ رابط الدعوة لمشاركته مع أصدقائك');
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--sg-bg-mid)]">
      {/* Transparent Floating Liquid Glass Header */}
      <header className="pt-safe z-20 shrink-0 bg-gradient-to-b from-[var(--sg-bg-mid)]/80 via-[var(--sg-bg-mid)]/40 to-transparent px-4 pb-3 pt-2.5 backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <div className="w-9" />
          <h1 className="sg-glass-strong rounded-full px-4 py-1.5 text-[15.5px] font-bold shadow-sm">
            جهات الاتصال
          </h1>
          <button
            type="button"
            onClick={() => {
              setAddError('');
              setAddOpen(true);
            }}
            aria-label="إضافة جهة اتصال"
            className="sg-glass-strong flex h-9 w-9 items-center justify-center rounded-full text-[#007aff] shadow-sm transition active:scale-95 dark:text-sky-400"
          >
            <UserPlus className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في جهات اتصالك..."
            className="sg-glass-strong h-10 w-full rounded-full pr-10 pl-9 text-sm shadow-sm outline-none placeholder:text-slate-500 dark:text-white dark:placeholder:text-slate-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      <div className="sg-scrollbar flex-1 overflow-y-auto px-3 pb-28 pt-2">
        {/* Invite Friends Row */}
        <div className="sg-card-solid mb-3 overflow-hidden rounded-2xl">
          <button
            type="button"
            onClick={handleInvite}
            className="flex min-h-[52px] w-full items-center gap-3 px-4 text-right text-[#007aff] transition hover:bg-slate-900/4 dark:text-sky-400 dark:hover:bg-white/6"
          >
            {copied ? (
              <Check className="h-5 w-5 text-emerald-500" />
            ) : (
              <Share2 className="h-5 w-5" />
            )}
            <span className="text-sm font-semibold">دعوة أصدقاء إلى سومرگرام</span>
            <Copy className="mr-auto h-4 w-4 opacity-50" />
          </button>
        </div>

        {grouped.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
            {search.trim()
              ? 'لا توجد نتائج مطابقة ضمن جهات اتصالك.'
              : 'لا توجد جهات اتصال محفوظة بعد — أضف صديقاً باليوزر أو احفظ اسمه من المحادثة.'}
          </div>
        ) : (
          grouped.map(([letter, list]) => (
            <div key={letter} className="mb-3">
              <div className="mb-1 px-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                {letter}
              </div>
              <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                {list.map((u) => {
                  const displayName = getDisplayName(u);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onStartChat(u.id)}
                      className="sg-no-select flex w-full items-center gap-3 px-3.5 py-2.5 text-right transition hover:bg-slate-900/4 dark:hover:bg-white/6"
                    >
                      <Avatar
                        name={displayName}
                        imageUrl={u.avatarUrl}
                        gradient={u.avatarGradient}
                        size="sm"
                        isOnline={
                          isUserCurrentlyOnline(u.lastSeen, u.isOnline) &&
                          !hideLastSeen
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="truncate text-[15px] font-semibold">
                            <AppleEmojiText text={displayName} />
                          </span>
                          <VerifiedBadge badge={u.badge} size="sm" />
                        </div>
                        <p
                          className={`truncate text-xs ${
                            isUserCurrentlyOnline(u.lastSeen, u.isOnline) &&
                            !hideLastSeen
                              ? 'font-medium text-[#2AABEE]'
                              : 'text-slate-500 dark:text-[#7F91A4]'
                          }`}
                        >
                          {formatLastSeenArabic(
                            u.lastSeen,
                            u.isOnline,
                            hideLastSeen
                          )}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Contact Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleAddByUsername}
            onClick={(e) => e.stopPropagation()}
            className="sg-glass-strong sg-pop w-full max-w-xs space-y-3 rounded-[28px] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">إضافة جهة اتصال</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl hover:bg-slate-900/6"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              dir="ltr"
              value={handleInput}
              onChange={(e) => {
                setHandleInput(e.target.value);
                setAddError('');
              }}
              placeholder="@username"
              className="h-11 w-full rounded-xl bg-white/80 px-3.5 text-left text-sm outline-none dark:bg-slate-900/60"
            />
            {addError && <p className="text-xs text-rose-500">{addError}</p>}
            <button
              type="submit"
              className="h-11 w-full rounded-2xl bg-[#007aff] text-sm font-semibold text-white"
            >
              بحث وفتح محادثة
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
