import React, { useState } from 'react';
import { Music, Send, X } from 'lucide-react';
import { formatFileSize } from '../lib/mediaUtils';

interface AudioSendModalProps {
  fileName: string;
  fileSize: number;
  duration?: number;
  initialTitle: string;
  initialArtist: string;
  onSend: (meta: { title: string; artist: string; caption: string }) => void;
  onClose: () => void;
}

function fmtDur(sec?: number): string {
  if (!sec || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AudioSendModal: React.FC<AudioSendModalProps> = ({
  fileName,
  fileSize,
  duration,
  initialTitle,
  initialArtist,
  onSend,
  onClose,
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [artist, setArtist] = useState(initialArtist);
  const [caption, setCaption] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSend({
      title: title.trim() || fileName.replace(/\.[^.]+$/, ''),
      artist: artist.trim(),
      caption: caption.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 backdrop-blur-md sm:items-center"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="sg-glass-strong sg-sheet-up w-full max-w-md space-y-4 rounded-[30px] p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#007aff] text-white shadow-md">
              <Music className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-[15.5px] font-bold">إرسال مقطع صوتي / أغنية</h3>
              <p className="sg-tabular text-[11px] text-slate-500 dark:text-slate-300">
                {formatFileSize(fileSize)}
                {duration ? ` • ${fmtDur(duration)}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/6 dark:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-[var(--sg-glass-hairline)] overflow-hidden rounded-2xl border border-[var(--sg-glass-hairline)] bg-white/55 dark:bg-white/6">
          <div className="px-3.5 py-2.5">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-300">
              اسم الأغنية / العنوان
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: يا عراق"
              className="w-full bg-transparent text-[14.5px] font-semibold outline-none"
            />
          </div>
          <div className="px-3.5 py-2.5">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-300">
              اسم الفنان / الحقوق
            </label>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="مثال: كاظم الساهر أو @username"
              className="w-full bg-transparent text-[14px] outline-none"
            />
          </div>
          <div className="px-3.5 py-2.5">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500 dark:text-slate-300">
              وصف مرافق (اختياري)
            </label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="أضف تعليقاً..."
              className="w-full bg-transparent text-[13.5px] outline-none"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#007aff] text-sm font-bold text-white shadow-lg shadow-sky-500/25 transition active:scale-[0.98]"
          >
            <Send className="h-4 w-4 -scale-x-100" />
            <span>إرسال الآن</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-2xl bg-slate-900/8 px-4 text-sm font-semibold dark:bg-white/10"
          >
            إلغاء
          </button>
        </div>
      </form>
    </div>
  );
};
