import React from 'react';
import { Check, Plus, X } from 'lucide-react';
import type { SGSticker } from '../types/sumergram';
import { StickerArt } from './StickerArt';

interface StickerPackSheetProps {
  packName: string;
  stickers: SGSticker[];
  isAlreadySaved: boolean;
  onAddPack: () => void;
  onSendSticker: (stk: SGSticker) => void;
  onClose: () => void;
}

export const StickerPackSheet: React.FC<StickerPackSheetProps> = ({
  packName,
  stickers,
  isAlreadySaved,
  onAddPack,
  onSendSticker,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-md sm:items-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sg-glass-strong sg-sheet-up flex max-h-[78vh] w-full max-w-md flex-col overflow-hidden rounded-[30px] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--sg-glass-hairline)] px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="truncate text-[16px] font-bold">{packName || 'حزمة ملصقات'}</h3>
            <p className="sg-tabular text-[11.5px] text-slate-500 dark:text-slate-300">
              {stickers.length} ملصق
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/6 dark:bg-white/10"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="sg-scrollbar flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {stickers.map((stk) => (
              <button
                key={stk.id}
                type="button"
                onClick={() => {
                  onSendSticker(stk);
                  onClose();
                }}
                className="flex flex-col items-center justify-center rounded-2xl p-1.5 transition hover:scale-105 hover:bg-slate-900/5 active:scale-95 dark:hover:bg-white/8"
              >
                <StickerArt sticker={stk} size="sm" />
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[var(--sg-glass-hairline)] p-4">
          {isAlreadySaved ? (
            <button
              type="button"
              disabled
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500/15 text-sm font-bold text-emerald-600 dark:text-emerald-300"
            >
              <Check className="h-4.5 w-4.5" />
              <span>الحزمة مضافة في حسابك</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onAddPack();
                onClose();
              }}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#007aff] text-sm font-bold text-white shadow-lg shadow-sky-500/25 transition hover:bg-[#0066d6] active:scale-[0.98]"
            >
              <Plus className="h-4.5 w-4.5" />
              <span>إضافة الحزمة ({stickers.length} ملصق)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
