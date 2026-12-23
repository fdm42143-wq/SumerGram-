import React from 'react';
import { Disc3, Mic, Pause, Play, X } from 'lucide-react';
import type { AudioTrack } from '../types/sumergram';

interface MiniAudioPlayerProps {
  track: AudioTrack;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  speed: 1 | 1.5 | 2;
  onTogglePlay: () => void;
  onSeek: (pct: number) => void;
  onCycleSpeed: () => void;
  onClose: () => void;
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export const MiniAudioPlayer: React.FC<MiniAudioPlayerProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  speed,
  onTogglePlay,
  onSeek,
  onCycleSpeed,
  onClose,
}) => {
  const total = duration > 0 ? duration : track.duration || 0;
  const pct = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0;

  return (
    <div className="pt-safe pointer-events-none fixed inset-x-0 top-[58px] z-35 flex justify-center px-3 lg:pr-[402px]">
      <div className="sg-glass-strong sg-pop pointer-events-auto relative flex w-full max-w-xl items-center gap-2.5 overflow-hidden rounded-full py-1.5 pr-2 pl-2 shadow-xl shadow-slate-900/15">
        {/* Progress bar along bottom edge */}
        <div
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (rect.right - e.clientX) / rect.width));
            onSeek(ratio * 100);
          }}
          className="absolute inset-x-3 bottom-0 h-1 cursor-pointer rounded-full bg-slate-900/8 dark:bg-white/10"
        >
          <div
            className="h-full rounded-full bg-[#007aff] transition-[width] duration-150 dark:bg-sky-400"
            style={{ width: `${pct}%` }}
          />
        </div>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
          className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full bg-[#007aff] text-white shadow-sm transition active:scale-95"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[0.5px]" />}
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-2">
          {track.isVoice ? (
            <Mic className="h-3.5 w-3.5 shrink-0 text-[#007aff] dark:text-sky-400" />
          ) : (
            <Disc3
              className={`h-4 w-4 shrink-0 text-[#007aff] dark:text-sky-400 ${
                isPlaying ? 'animate-spin' : ''
              }`}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12.5px] font-bold leading-tight text-slate-900 dark:text-white">
              {track.title}
            </div>
            <div className="flex items-center gap-1.5 truncate text-[10.5px] text-slate-500 dark:text-slate-300">
              {track.artist && <span className="truncate">{track.artist}</span>}
              <span className="sg-tabular shrink-0 opacity-80">
                {fmtSec(currentTime)}
                {total > 0 ? ` / ${fmtSec(total)}` : ''}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onCycleSpeed}
          className="sg-tabular h-7 rounded-full bg-slate-900/8 px-2 text-[11px] font-bold text-[#007aff] transition active:scale-95 dark:bg-white/12 dark:text-sky-300"
        >
          {speed}x
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق المشغل"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-900/8 dark:text-slate-300 dark:hover:bg-white/12"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
