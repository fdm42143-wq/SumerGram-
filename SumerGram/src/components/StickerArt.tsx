import React from 'react';
import type { SGSticker } from '../types/sumergram';

interface StickerBubbleProps {
  sticker: Pick<SGSticker, 'emoji' | 'label' | 'imageUrl' | 'bgColor'>;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const StickerArt: React.FC<StickerBubbleProps> = ({ sticker, size = 'lg', className = '' }) => {
  const dims = size === 'sm' ? 'h-16 w-16' : size === 'md' ? 'h-24 w-24' : 'h-36 w-36';

  if (sticker.imageUrl) {
    return (
      <div
        className={`relative flex select-none items-center justify-center overflow-hidden rounded-3xl transition-transform duration-150 ${dims} ${className}`}
      >
        <img
          src={sticker.imageUrl}
          alt={sticker.label}
          referrerPolicy="no-referrer"
          className="h-full w-full rounded-2xl object-cover drop-shadow-md"
        />
        {size === 'lg' && sticker.label && (
          <span className="absolute bottom-1.5 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
            {sticker.label}
          </span>
        )}
      </div>
    );
  }

  const bg = sticker.bgColor || '#007aff';
  const emojiSize = size === 'sm' ? 'text-3xl' : size === 'md' ? 'text-5xl' : 'text-6xl';
  const labelSize = size === 'sm' ? 'text-[9px] px-1.5' : size === 'md' ? 'text-[10px] px-2' : 'text-xs px-3 py-0.5';

  return (
    <div
      className={`relative flex select-none flex-col items-center justify-center rounded-[28px] border-[3px] border-white/90 shadow-lg transition-transform duration-150 ${dims} ${className}`}
      style={{
        background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.34), transparent 60%), linear-gradient(145deg, ${bg}, #0f172a 140%)`,
      }}
    >
      <span className={`sg-emoji leading-none drop-shadow-md ${emojiSize}`}>{sticker.emoji}</span>
      {sticker.label && (
        <span
          className={`mt-1.5 max-w-[90%] truncate rounded-full bg-white font-bold text-slate-900 shadow-sm ${labelSize}`}
        >
          {sticker.label}
        </span>
      )}
    </div>
  );
};
