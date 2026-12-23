import React, { useMemo, useState } from 'react';
import { Clock, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { EMOJI_CATEGORIES } from '../data/stickers';
import { AppleEmoji } from '../lib/appleEmoji';
import { compressImageFile } from '../lib/mediaUtils';
import type { SGSticker } from '../types/sumergram';
import { StickerArt } from './StickerArt';

interface StickerEmojiPanelProps {
  stickers: SGSticker[];
  recentStickerIds: string[];
  onPickEmoji: (emoji: string) => void;
  onSendSticker: (sticker: SGSticker) => void;
  onCreateStickerPack?: (packName: string, images: string[]) => Promise<void>;
  onAddStickerToPack?: (packId: string, packName: string, imageUrl: string) => Promise<void>;
  onDeleteStickerPack?: (packId: string) => Promise<void>;
  onNotify?: (msg: string) => void;
  onClose: () => void;
}

export const StickerEmojiPanel: React.FC<StickerEmojiPanelProps> = ({
  stickers,
  recentStickerIds,
  onPickEmoji,
  onSendSticker,
  onCreateStickerPack,
  onAddStickerToPack,
  onDeleteStickerPack,
  onNotify,
  onClose,
}) => {
  const [tab, setTab] = useState<'stickers' | 'emojis'>('stickers');
  const [emojiCategory, setEmojiCategory] = useState(EMOJI_CATEGORIES[0].id);
  const [activePackId, setActivePackId] = useState<string>('recent');
  const [creatingPack, setCreatingPack] = useState(false);
  const [packNameDraft, setPackNameDraft] = useState('');
  const [packImagesDraft, setPackImagesDraft] = useState<string[]>([]);
  const [savingPack, setSavingPack] = useState(false);

  const packs = useMemo(() => {
    const map = new Map<string, { id: string; name: string; items: SGSticker[] }>();
    for (const s of stickers) {
      if (!map.has(s.packId)) map.set(s.packId, { id: s.packId, name: s.packName, items: [] });
      map.get(s.packId)!.items.push(s);
    }
    return Array.from(map.values());
  }, [stickers]);

  const recentStickers = useMemo(() => {
    const byId = new Map<string, SGSticker>();
    stickers.forEach((s) => byId.set(s.id, s));
    return recentStickerIds.map((id) => byId.get(id)).filter(Boolean) as SGSticker[];
  }, [stickers, recentStickerIds]);

  const displayedPack = useMemo(() => {
    if (activePackId === 'recent') return null;
    return packs.find((p) => p.id === activePackId) || packs[0] || null;
  }, [activePackId, packs]);

  const activeEmojis = useMemo(() => {
    const cat = EMOJI_CATEGORIES.find((c) => c.id === emojiCategory) ?? EMOJI_CATEGORIES[0];
    return cat.emojis;
  }, [emojiCategory]);

  const handlePickPackImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    const compressed: string[] = [];
    for (const f of files.slice(0, 12)) {
      try {
        const url = await compressImageFile(f, 512, 0.82);
        compressed.push(url);
      } catch {
        // skip
      }
    }
    setPackImagesDraft((prev) => [...prev, ...compressed].slice(0, 24));
  };

  const handleSaveNewPack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateStickerPack || !packNameDraft.trim() || packImagesDraft.length === 0) return;
    setSavingPack(true);
    try {
      await onCreateStickerPack(packNameDraft.trim(), packImagesDraft);
      setPackNameDraft('');
      setPackImagesDraft([]);
      setCreatingPack(false);
      onNotify?.('تم إنشاء حزمة الملصقات بنجاح');
    } catch {
      onNotify?.('تعذر إنشاء الحزمة');
    } finally {
      setSavingPack(false);
    }
  };

  const handleAddSingleSticker = async (
    packId: string,
    packName: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || !onAddStickerToPack) return;
    try {
      const url = await compressImageFile(f, 512, 0.82);
      await onAddStickerToPack(packId, packName, url);
      onNotify?.('تمت إضافة الملصق إلى الحزمة');
    } catch {
      onNotify?.('تعذر قراءة الصورة');
    }
  };

  return (
    <div className="sg-glass-strong sg-pop flex h-[340px] w-full flex-col overflow-hidden rounded-[28px] shadow-2xl shadow-slate-900/20">
      {/* Header tabs */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--sg-glass-hairline)] px-3 py-2">
        <div className="flex items-center gap-1 rounded-xl bg-slate-900/5 p-1 dark:bg-white/6">
          <button
            type="button"
            onClick={() => {
              setTab('stickers');
              setCreatingPack(false);
            }}
            className={`flex min-h-[32px] items-center rounded-lg px-3.5 text-xs font-semibold transition whitespace-nowrap ${
              tab === 'stickers'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-[#007aff] dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            الملصقات
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('emojis');
              setCreatingPack(false);
            }}
            className={`flex min-h-[32px] items-center rounded-lg px-3.5 text-xs font-semibold transition whitespace-nowrap ${
              tab === 'emojis'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-[#007aff] dark:text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            الإيموجي
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق"
          className="flex h-8.5 w-8.5 items-center justify-center rounded-full text-slate-500 hover:bg-slate-900/6 dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {tab === 'stickers' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Telegram-style Top Horizontal Pack Strip: Recent -> Pack Thumbnails -> (+) */}
          <div className="sg-no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--sg-glass-hairline)] px-2.5 py-2">
            <button
              type="button"
              onClick={() => {
                setCreatingPack(false);
                setActivePackId('recent');
              }}
              aria-label="الأخيرة"
              title="المستخدمة مؤخراً"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                !creatingPack && activePackId === 'recent'
                  ? 'bg-[#007aff] text-white shadow-sm'
                  : 'bg-slate-900/5 text-slate-500 hover:bg-slate-900/10 dark:bg-white/8 dark:text-slate-300'
              }`}
            >
              <Clock className="h-4.5 w-4.5" />
            </button>

            {packs.map((pack) => {
              const cover = pack.items[0];
              const isActive = !creatingPack && activePackId === pack.id;
              return (
                <button
                  key={pack.id}
                  type="button"
                  onClick={() => {
                    setCreatingPack(false);
                    setActivePackId(pack.id);
                  }}
                  title={pack.name}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border transition ${
                    isActive
                      ? 'border-[#007aff] bg-[#007aff]/15 ring-2 ring-[#007aff]/30'
                      : 'border-transparent bg-slate-900/5 hover:bg-slate-900/10 dark:bg-white/8'
                  }`}
                >
                  {cover?.imageUrl ? (
                    <img
                      src={cover.imageUrl}
                      alt={pack.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <AppleEmoji emoji={cover?.emoji || '🔥'} size={22} />
                  )}
                </button>
              );
            })}

            {onCreateStickerPack && (
              <button
                type="button"
                onClick={() => {
                  setCreatingPack(true);
                  setPackNameDraft('');
                  setPackImagesDraft([]);
                }}
                aria-label="إنشاء حزمة ملصقات جديدة"
                title="إنشاء حزمة جديدة"
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                  creatingPack
                    ? 'bg-[#007aff] text-white shadow-sm'
                    : 'bg-[#007aff]/12 text-[#007aff] hover:bg-[#007aff]/20 dark:text-sky-300'
                }`}
              >
                <Plus className="h-5 w-5" />
              </button>
            )}
          </div>

          <div className="sg-scrollbar flex-1 overflow-y-auto px-3 py-2.5">
            {creatingPack ? (
              <form onSubmit={handleSaveNewPack} className="space-y-2.5">
                <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  إنشاء حزمة ملصقات جديدة
                </div>
                <input
                  type="text"
                  required
                  value={packNameDraft}
                  onChange={(e) => setPackNameDraft(e.target.value)}
                  placeholder="اسم الحزمة (مثال: ملصقاتي)"
                  className="h-9.5 w-full rounded-xl bg-slate-900/6 px-3 text-xs outline-none dark:bg-white/10"
                />
                <label className="flex h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[#007aff]/40 bg-[#007aff]/6 text-[11.5px] font-semibold text-[#007aff] dark:text-sky-300">
                  <ImagePlus className="h-5 w-5" />
                  <span>اختر صوراً من جهازك</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handlePickPackImages}
                    className="hidden"
                  />
                </label>
                {packImagesDraft.length > 0 && (
                  <div className="grid grid-cols-5 gap-1.5">
                    {packImagesDraft.map((img, i) => (
                      <div key={i} className="relative aspect-square overflow-hidden rounded-xl">
                        <img src={img} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setPackImagesDraft((p) => p.filter((_, idx) => idx !== i))}
                          className="absolute top-0.5 left-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-black/70 text-white"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingPack || !packNameDraft.trim() || packImagesDraft.length === 0}
                    className="h-9.5 flex-1 rounded-xl bg-[#007aff] text-xs font-bold text-white disabled:opacity-45"
                  >
                    {savingPack ? 'جاري الحفظ...' : `حفظ الحزمة (${packImagesDraft.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreatingPack(false)}
                    className="h-9.5 rounded-xl bg-slate-900/8 px-3 text-xs font-semibold dark:bg-white/10"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            ) : activePackId === 'recent' ? (
              recentStickers.length > 0 ? (
                <div>
                  <div className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    المستخدمة مؤخراً
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                    {recentStickers.map((stk) => (
                      <button
                        key={stk.id}
                        type="button"
                        onClick={() => onSendSticker(stk)}
                        className="flex flex-col items-center justify-center rounded-2xl p-1.5 transition hover:scale-105 hover:bg-slate-900/5 active:scale-95 dark:hover:bg-white/8"
                      >
                        <StickerArt sticker={stk} size="sm" />
                      </button>
                    ))}
                  </div>
                </div>
              ) : packs.length > 0 ? (
                <div className="space-y-4">
                  {packs.map((pack) => (
                    <div key={pack.id}>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {pack.name}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                        {pack.items.map((stk) => (
                          <button
                            key={stk.id}
                            type="button"
                            onClick={() => onSendSticker(stk)}
                            className="flex flex-col items-center justify-center rounded-2xl p-1.5 transition hover:scale-105 hover:bg-slate-900/5 active:scale-95 dark:hover:bg-white/8"
                          >
                            <StickerArt sticker={stk} size="sm" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 py-8 text-center">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    لا توجد حزم ملصقات بعد
                  </p>
                  <button
                    type="button"
                    onClick={() => setCreatingPack(true)}
                    className="flex h-9 items-center gap-1 rounded-full bg-[#007aff] px-4 text-xs font-bold text-white shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>إنشاء أول حزمة</span>
                  </button>
                </div>
              )
            ) : displayedPack ? (
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-slate-700 dark:text-slate-200">
                    {displayedPack.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onAddStickerToPack && (
                      <label className="flex h-7 cursor-pointer items-center gap-1 rounded-full bg-[#007aff]/12 px-2.5 text-[11px] font-semibold text-[#007aff] dark:text-sky-300">
                        <Plus className="h-3 w-3" />
                        <span>إضافة</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleAddSingleSticker(displayedPack.id, displayedPack.name, e)
                          }
                          className="hidden"
                        />
                      </label>
                    )}
                    {onDeleteStickerPack && (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteStickerPack(displayedPack.id);
                          setActivePackId('recent');
                        }}
                        aria-label="حذف الحزمة"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-rose-500 hover:bg-rose-500/12"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
                  {displayedPack.items.map((stk) => (
                    <button
                      key={stk.id}
                      type="button"
                      onClick={() => onSendSticker(stk)}
                      className="flex flex-col items-center justify-center rounded-2xl p-1.5 transition hover:scale-105 hover:bg-slate-900/5 active:scale-95 dark:hover:bg-white/8"
                    >
                      <StickerArt sticker={stk} size="sm" />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="sg-no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-[var(--sg-glass-hairline)] px-2 py-1.5">
            {EMOJI_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setEmojiCategory(cat.id)}
                className={`flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition ${
                  emojiCategory === cat.id
                    ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                    : 'text-slate-500 hover:bg-slate-900/5 dark:hover:bg-white/6'
                }`}
              >
                <AppleEmoji emoji={cat.icon} size={15} />
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          <div className="sg-scrollbar flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-8 gap-1">
              {activeEmojis.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onPickEmoji(em)}
                  className="flex h-10 w-full items-center justify-center rounded-xl transition hover:scale-115 hover:bg-slate-900/6 active:scale-95 dark:hover:bg-white/10"
                >
                  <AppleEmoji emoji={em} size={26} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
