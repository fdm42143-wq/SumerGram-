import React, { useState } from 'react';
import { Check, FolderPlus, Trash2, X } from 'lucide-react';
import type { ChatType, CustomFolder, SGChat } from '../types/sumergram';
import { Avatar } from './Avatar';

interface FoldersManagerModalProps {
  folders: CustomFolder[];
  chats: SGChat[];
  onSaveFolders: (next: CustomFolder[]) => void;
  onClose: () => void;
}

export const FoldersManagerModal: React.FC<FoldersManagerModalProps> = ({
  folders,
  chats,
  onSaveFolders,
  onClose,
}) => {
  const [editing, setEditing] = useState<CustomFolder | null>(null);
  const [name, setName] = useState('');
  const [chatIds, setChatIds] = useState<string[]>([]);
  const [includeTypes, setIncludeTypes] = useState<ChatType[]>([]);

  const startCreate = () => {
    setEditing({
      id: `fld-${Date.now()}`,
      name: '',
      icon: '',
      chatIds: [],
      includeTypes: [],
    });
    setName('');
    setChatIds([]);
    setIncludeTypes([]);
  };

  const startEdit = (f: CustomFolder) => {
    setEditing(f);
    setName(f.name);
    setChatIds(f.chatIds || []);
    setIncludeTypes(f.includeTypes || []);
  };

  const toggleChat = (id: string) => {
    setChatIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleType = (t: ChatType) => {
    setIncludeTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const saveEditing = () => {
    if (!editing || !name.trim()) return;
    const updated: CustomFolder = {
      ...editing,
      name: name.trim(),
      icon: '',
      chatIds,
      includeTypes,
    };
    const exists = folders.some((f) => f.id === updated.id);
    const next = exists ? folders.map((f) => (f.id === updated.id ? updated : f)) : [...folders, updated];
    onSaveFolders(next);
    setEditing(null);
  };

  const deleteFolder = (id: string) => {
    onSaveFolders(folders.filter((f) => f.id !== id));
    if (editing?.id === id) setEditing(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 backdrop-blur-xs sm:items-center">
      <div className="sg-glass-strong sg-sheet-up flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-[30px] shadow-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-[var(--sg-glass-hairline)] px-5 py-4">
          <h3 className="text-base font-bold">
            {editing ? (folders.some((f) => f.id === editing.id) ? 'تعديل المجلد' : 'مجلد جديد') : 'مجلدات المحادثات'}
          </h3>
          <button
            type="button"
            onClick={() => (editing ? setEditing(null) : onClose())}
            className="sg-glass-btn flex h-9 w-9 items-center justify-center rounded-full"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </header>

        <div className="sg-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
          {!editing ? (
            <>
              <p className="text-xs font-semibold text-slate-400">
                أنشئ مجلدات نصية نظيفة لتنظيم محادثاتك ومجموعاتك وقنواتك بسهولة.
              </p>

              <div className="space-y-2">
                {folders.length === 0 ? (
                  <div className="sg-card-solid rounded-2xl p-6 text-center text-xs text-slate-400">
                    لا توجد مجلدات مخصصة بعد. لن يظهر شريط المجلدات في الشاشة الرئيسية حتى تنشئ أول مجلد.
                  </div>
                ) : (
                  folders.map((f) => (
                    <div
                      key={f.id}
                      className="sg-card-solid flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                    >
                      <button
                        type="button"
                        onClick={() => startEdit(f)}
                        className="min-w-0 flex-1 text-right"
                      >
                        <div className="truncate text-[15px] font-bold">{f.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {`${f.chatIds.length} محادثة محددة${
                            f.includeTypes?.length ? ` · ${f.includeTypes.length} نوع` : ''
                          }`}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFolder(f.id)}
                        aria-label="حذف المجلد"
                        className="flex h-8 w-8 items-center justify-center rounded-full text-rose-400 hover:bg-rose-500/12"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={startCreate}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#2AABEE] text-sm font-bold text-white shadow-md transition active:scale-[0.98]"
              >
                <FolderPlus className="h-4.5 w-4.5" />
                <span>إنشاء مجلد جديد</span>
              </button>
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-400">اسم المجلد</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: الشغل، العائلة، المفضلة..."
                  className="h-11 w-full rounded-2xl bg-slate-900/6 px-4 text-sm font-semibold outline-none dark:bg-black/30"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-400">تضمين أنواع تلقائية</label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'private', label: 'خاص' },
                      { id: 'group', label: 'مجموعات' },
                      { id: 'channel', label: 'قنوات' },
                    ] as const
                  ).map((t) => {
                    const active = includeTypes.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => toggleType(t.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'bg-[#2AABEE] text-white'
                            : 'sg-glass-btn text-slate-400'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-400">
                  اختر المحادثات المضمنة ({chatIds.length})
                </label>
                <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                  {chats.map((c) => {
                    const picked = chatIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleChat(c.id)}
                        className={`flex w-full items-center justify-between gap-2.5 px-3 py-2.5 text-right transition ${
                          picked ? 'bg-[#2AABEE]/12' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar
                            name={c.title}
                            imageUrl={c.avatarUrl}
                            gradient={c.avatarGradient}
                            size="xs"
                            kind={c.type === 'saved' ? 'saved' : c.type === 'channel' ? 'channel' : c.type === 'group' ? 'group' : 'user'}
                          />
                          <span className="truncate text-sm font-semibold">{c.title}</span>
                        </div>
                        <span
                          className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 transition ${
                            picked
                              ? 'border-[#2AABEE] bg-[#2AABEE] text-white'
                              : 'border-slate-500/60 bg-transparent'
                          }`}
                        >
                          {picked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {editing && (
          <div className="flex gap-2 border-t border-[var(--sg-glass-hairline)] p-4">
            <button
              type="button"
              onClick={saveEditing}
              disabled={!name.trim()}
              className="h-11 flex-1 rounded-2xl bg-[#2AABEE] text-sm font-bold text-white disabled:opacity-50"
            >
              حفظ المجلد
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="sg-glass-btn h-11 rounded-2xl px-5 text-sm font-bold"
            >
              إلغاء
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
