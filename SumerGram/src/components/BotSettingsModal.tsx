import React, { useState } from 'react';
import {
  Camera,
  PauseCircle,
  PlayCircle,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { BOT_KIND_LABELS } from '../lib/botEngine';
import { compressImageFile } from '../lib/mediaUtils';
import type {
  BotAutoReply,
  BotCommand,
  InlineBotButton,
  PollData,
  SGChat,
  SGUser,
} from '../types/sumergram';
import { Avatar } from './Avatar';

interface BotSettingsModalProps {
  bot: SGUser;
  ownedChannels: SGChat[];
  onClose: () => void;
  onUpdateBot: (botId: string, patch: Partial<SGUser>) => void;
  onDeleteBot: (botId: string) => void;
  onPublishToChannel?: (
    channelId: string,
    payload: { text: string; inlineButtons?: InlineBotButton[]; poll?: PollData }
  ) => void;
  onNotify: (msg: string) => void;
}

export const BotSettingsModal: React.FC<BotSettingsModalProps> = ({
  bot,
  ownedChannels,
  onClose,
  onUpdateBot,
  onDeleteBot,
  onPublishToChannel,
  onNotify,
}) => {
  const [tab, setTab] = useState<'general' | 'commands' | 'tools'>('general');
  const [name, setName] = useState(bot.name);
  const [bio, setBio] = useState(bot.bio || '');
  const [description, setDescription] = useState(bot.botDescription || '');
  const [avatarUrl, setAvatarUrl] = useState(bot.avatarUrl);
  const [commands, setCommands] = useState<BotCommand[]>(bot.botCommands || []);
  const [buttons, setButtons] = useState<InlineBotButton[]>(bot.botButtons || []);
  const [autoReplies, setAutoReplies] = useState<BotAutoReply[]>(bot.botAutoReplies || []);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Add command inputs
  const [cmdName, setCmdName] = useState('');
  const [cmdDesc, setCmdDesc] = useState('');
  const [cmdReply, setCmdReply] = useState('');

  // Add button inputs
  const [btnLabel, setBtnLabel] = useState('');
  const [btnAction, setBtnAction] = useState('');

  // Add auto-reply inputs
  const [arKeyword, setArKeyword] = useState('');
  const [arReply, setArReply] = useState('');

  // Channel post / poll publisher
  const [targetChannelId, setTargetChannelId] = useState(ownedChannels[0]?.id || '');
  const [postText, setPostText] = useState('');
  const [postBtnLabel, setPostBtnLabel] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOpt1, setPollOpt1] = useState('');
  const [pollOpt2, setPollOpt2] = useState('');
  const [pollOpt3, setPollOpt3] = useState('');

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const url = await compressImageFile(f, 512, 0.85);
      setAvatarUrl(url);
      onUpdateBot(bot.id, { avatarUrl: url });
      onNotify('تم تحديث صورة البوت');
    } catch {
      onNotify('تعذر قراءة الصورة');
    }
  };

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateBot(bot.id, {
      name: name.trim(),
      bio: bio.trim(),
      botDescription: description.trim(),
      avatarUrl,
      botCommands: commands,
      botButtons: buttons,
      botAutoReplies: autoReplies,
    });
    onNotify('تم حفظ إعدادات البوت');
  };

  const addCommand = () => {
    const c = cmdName.trim().replace(/^\/+/, '').toLowerCase();
    if (!c) return;
    const next = [...commands, { command: c, description: cmdDesc.trim() || c, replyText: cmdReply.trim() }];
    setCommands(next);
    onUpdateBot(bot.id, { botCommands: next });
    setCmdName('');
    setCmdDesc('');
    setCmdReply('');
  };

  const addButton = () => {
    if (!btnLabel.trim()) return;
    const next = [
      ...buttons,
      { label: btnLabel.trim(), action: btnAction.trim() || `btn_${Date.now()}` },
    ];
    setButtons(next);
    onUpdateBot(bot.id, { botButtons: next });
    setBtnLabel('');
    setBtnAction('');
  };

  const addAutoReply = () => {
    if (!arKeyword.trim() || !arReply.trim()) return;
    const next = [...autoReplies, { id: `ar-${Date.now()}`, keyword: arKeyword.trim(), reply: arReply.trim() }];
    setAutoReplies(next);
    onUpdateBot(bot.id, { botAutoReplies: next });
    setArKeyword('');
    setArReply('');
  };

  const publishChannelPost = () => {
    if (!targetChannelId || !postText.trim() || !onPublishToChannel) {
      onNotify('اختر قناة واكتب نص المنشور');
      return;
    }
    onPublishToChannel(targetChannelId, {
      text: postText.trim(),
      inlineButtons: postBtnLabel.trim()
        ? [{ label: postBtnLabel.trim(), action: `channel_btn_${Date.now()}` }]
        : undefined,
    });
    setPostText('');
    setPostBtnLabel('');
    onNotify('تم النشر في القناة عبر البوت');
  };

  const publishPoll = () => {
    const opts = [pollOpt1, pollOpt2, pollOpt3].map((s) => s.trim()).filter(Boolean);
    if (!targetChannelId || !pollQuestion.trim() || opts.length < 2 || !onPublishToChannel) {
      onNotify('أدخل القناة وسؤال التصويت وخيارين على الأقل');
      return;
    }
    const poll: PollData = {
      id: `poll-${Date.now()}`,
      question: pollQuestion.trim(),
      options: opts.map((label, i) => ({ id: `opt-${i}`, label, voterIds: [] })),
    };
    onPublishToChannel(targetChannelId, { text: poll.question, poll });
    setPollQuestion('');
    setPollOpt1('');
    setPollOpt2('');
    setPollOpt3('');
    onNotify('تم نشر الاستطلاع بنجاح');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sg-glass-strong sg-sheet-up flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[30px] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--sg-glass-hairline)] px-4 py-3">
          <div>
            <h2 className="text-[16px] font-bold">إعدادات البوت</h2>
            <p dir="ltr" className="text-right text-[11px] text-[#007aff] dark:text-sky-400">
              @{bot.username} • {BOT_KIND_LABELS[bot.botKind || 'custom']}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/6 dark:bg-white/10"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 border-b border-[var(--sg-glass-hairline)] bg-slate-900/4 p-1.5 dark:bg-white/4">
          {(
            [
              { id: 'general', label: 'عام' },
              { id: 'commands', label: 'الأوامر والأزرار' },
              {
                id: 'tools',
                label:
                  bot.botKind === 'autoreply'
                    ? 'الردود الذكية'
                    : bot.botKind === 'poll'
                      ? 'الاستطلاعات'
                      : 'النشر بالقناة',
              },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[36px] rounded-xl text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-white text-[#007aff] shadow-sm dark:bg-[#007aff] dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="sg-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
          {tab === 'general' && (
            <form onSubmit={handleSaveGeneral} className="space-y-4">
              <div className="flex flex-col items-center">
                <div className="relative rounded-full">
                  <Avatar name={name || bot.name} imageUrl={avatarUrl} gradient={bot.avatarGradient} size="xl" />
                  <label className="absolute bottom-0 left-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--sg-bg-mid)] bg-[#007aff] text-white shadow">
                    <Camera className="h-3.5 w-3.5" />
                    <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="sg-card-solid divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl">
                <div className="px-4 py-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">اسم البوت</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-transparent text-[15px] font-medium outline-none"
                  />
                </div>
                <div className="px-4 py-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">النبذة (Bio)</label>
                  <input
                    type="text"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full bg-transparent text-[14.5px] outline-none"
                  />
                </div>
                <div className="px-4 py-3">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500">الوصف الكامل</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full resize-none bg-transparent text-[14.5px] outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="flex h-11 w-full items-center justify-center rounded-2xl bg-[#007aff] text-sm font-bold text-white shadow-lg"
              >
                حفظ التغييرات
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateBot(bot.id, { botDisabled: !bot.botDisabled });
                    onNotify(bot.botDisabled ? 'تم تفعيل البوت' : 'تم إيقاف البوت مؤقتاً');
                  }}
                  className="sg-card-solid flex h-11 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold text-amber-600 dark:text-amber-400"
                >
                  {bot.botDisabled ? <PlayCircle className="h-4 w-4" /> : <PauseCircle className="h-4 w-4" />}
                  <span>{bot.botDisabled ? 'تفعيل البوت' : 'إيقاف مؤقت'}</span>
                </button>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-rose-500/12 text-xs font-bold text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>حذف البوت</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteBot(bot.id);
                      onClose();
                    }}
                    className="flex h-11 items-center justify-center rounded-2xl bg-rose-500 text-xs font-bold text-white"
                  >
                    تأكيد الحذف
                  </button>
                )}
              </div>
            </form>
          )}

          {tab === 'commands' && (
            <div className="space-y-4">
              {/* Commands */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-500">أوامر البوت (Commands)</div>
                <div className="sg-card-solid space-y-2 rounded-2xl p-3">
                  <input
                    dir="ltr"
                    value={cmdName}
                    onChange={(e) => setCmdName(e.target.value)}
                    placeholder="/help"
                    className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-left text-xs outline-none dark:bg-white/8"
                  />
                  <input
                    value={cmdDesc}
                    onChange={(e) => setCmdDesc(e.target.value)}
                    placeholder="وصف الأمر"
                    className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                  />
                  <input
                    value={cmdReply}
                    onChange={(e) => setCmdReply(e.target.value)}
                    placeholder="نص الرد عند تنفيذ الأمر"
                    className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                  />
                  <button
                    type="button"
                    onClick={addCommand}
                    className="flex h-9 w-full items-center justify-center gap-1 rounded-xl bg-[#007aff] text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة أمر</span>
                  </button>
                </div>
                {commands.map((c, idx) => (
                  <div key={`${c.command}-${idx}`} className="sg-card-solid flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                    <div>
                      <span dir="ltr" className="font-bold text-[#007aff]">/{c.command}</span>
                      <span className="mr-2 text-slate-500">{c.description}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = commands.filter((_, i) => i !== idx);
                        setCommands(next);
                        onUpdateBot(bot.id, { botCommands: next });
                      }}
                      className="text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Inline Buttons */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-500">الأزرار التفاعلية (Buttons)</div>
                <div className="sg-card-solid space-y-2 rounded-2xl p-3">
                  <input
                    value={btnLabel}
                    onChange={(e) => setBtnLabel(e.target.value)}
                    placeholder="نص الزر (مثال: تواصل معنا)"
                    className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                  />
                  <input
                    value={btnAction}
                    onChange={(e) => setBtnAction(e.target.value)}
                    placeholder="معرّف الأمر أو الرد"
                    className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                  />
                  <button
                    type="button"
                    onClick={addButton}
                    className="flex h-9 w-full items-center justify-center gap-1 rounded-xl bg-[#007aff] text-xs font-bold text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إضافة زر</span>
                  </button>
                </div>
                {buttons.map((b, idx) => (
                  <div key={`${b.action}-${idx}`} className="sg-card-solid flex items-center justify-between rounded-xl px-3 py-2 text-xs">
                    <span className="font-semibold">{b.label}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = buttons.filter((_, i) => i !== idx);
                        setButtons(next);
                        onUpdateBot(bot.id, { botButtons: next });
                      }}
                      className="text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'tools' && (
            <div className="space-y-4">
              {bot.botKind === 'autoreply' ? (
                <div className="space-y-3">
                  <div className="sg-card-solid space-y-2 rounded-2xl p-3">
                    <div className="text-xs font-bold text-slate-500">إضافة قاعدة رد تلقائي</div>
                    <input
                      value={arKeyword}
                      onChange={(e) => setArKeyword(e.target.value)}
                      placeholder="الكلمة المفتاحية (مثال: السعر)"
                      className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                    />
                    <textarea
                      rows={2}
                      value={arReply}
                      onChange={(e) => setArReply(e.target.value)}
                      placeholder="الرد التلقائي..."
                      className="w-full rounded-xl bg-slate-900/6 p-3 text-xs outline-none dark:bg-white/8"
                    />
                    <button
                      type="button"
                      onClick={addAutoReply}
                      className="flex h-9 w-full items-center justify-center gap-1 rounded-xl bg-[#007aff] text-xs font-bold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>إضافة رد تلقائي</span>
                    </button>
                  </div>
                  {autoReplies.map((ar) => (
                    <div key={ar.id} className="sg-card-solid flex items-start justify-between gap-2 rounded-xl p-3 text-xs">
                      <div>
                        <div className="font-bold text-[#007aff]">{ar.keyword}</div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-300">{ar.reply}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = autoReplies.filter((x) => x.id !== ar.id);
                          setAutoReplies(next);
                          onUpdateBot(bot.id, { botAutoReplies: next });
                        }}
                        className="text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-500">القناة المستهدفة</label>
                    <select
                      value={targetChannelId}
                      onChange={(e) => setTargetChannelId(e.target.value)}
                      className="h-10 w-full rounded-xl bg-slate-900/6 px-3 text-xs font-semibold outline-none dark:bg-white/10"
                    >
                      {ownedChannels.length === 0 ? (
                        <option value="">لا توجد قنوات متاحة</option>
                      ) : (
                        ownedChannels.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  {bot.botKind === 'poll' ? (
                    <div className="sg-card-solid space-y-2 rounded-2xl p-3">
                      <div className="text-xs font-bold">إنشاء استطلاع / تصويت</div>
                      <input
                        value={pollQuestion}
                        onChange={(e) => setPollQuestion(e.target.value)}
                        placeholder="سؤال التصويت..."
                        className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                      />
                      <input
                        value={pollOpt1}
                        onChange={(e) => setPollOpt1(e.target.value)}
                        placeholder="الخيار الأول"
                        className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                      />
                      <input
                        value={pollOpt2}
                        onChange={(e) => setPollOpt2(e.target.value)}
                        placeholder="الخيار الثاني"
                        className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                      />
                      <input
                        value={pollOpt3}
                        onChange={(e) => setPollOpt3(e.target.value)}
                        placeholder="الخيار الثالث (اختياري)"
                        className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                      />
                      <button
                        type="button"
                        onClick={publishPoll}
                        className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#007aff] text-xs font-bold text-white"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>نشر الاستطلاع</span>
                      </button>
                    </div>
                  ) : (
                    <div className="sg-card-solid space-y-2 rounded-2xl p-3">
                      <div className="text-xs font-bold">نشر منشور تفاعلي في القناة</div>
                      <textarea
                        rows={3}
                        value={postText}
                        onChange={(e) => setPostText(e.target.value)}
                        placeholder="نص المنشور..."
                        className="w-full rounded-xl bg-slate-900/6 p-3 text-xs outline-none dark:bg-white/8"
                      />
                      <input
                        value={postBtnLabel}
                        onChange={(e) => setPostBtnLabel(e.target.value)}
                        placeholder="نص زر تفاعلي أسفل المنشور (اختياري)"
                        className="h-9 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/8"
                      />
                      <button
                        type="button"
                        onClick={publishChannelPost}
                        className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#007aff] text-xs font-bold text-white"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>نشر في القناة الآن</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
