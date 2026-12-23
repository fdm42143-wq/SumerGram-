import React, { useState } from 'react';
import { Bookmark, Users } from 'lucide-react';

interface AvatarProps {
  name: string;
  imageUrl?: string;
  gradient?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  isOnline?: boolean;
  hasStory?: boolean;
  storySeen?: boolean;
  kind?: 'user' | 'group' | 'channel' | 'saved';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-8 h-8 text-xs',
  sm: 'w-10 h-10 text-sm',
  md: 'w-12 h-12 text-base',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-20 h-20 text-2xl',
  '2xl': 'w-28 h-28 text-4xl',
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  imageUrl,
  gradient = 'from-sky-500 to-blue-600',
  size = 'md',
  isOnline = false,
  hasStory = false,
  storySeen = false,
  kind = 'user',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const initials = (name || 'س')
    .trim()
    .split(/\s+/)
    .slice(0, kind === 'channel' ? 1 : 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const inner = (
    <div
      className={`relative flex aspect-square shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br font-semibold text-white shadow-sm ${gradient} ${SIZE_MAP[size]}`}
    >
      {imageUrl && !imgFailed ? (
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full rounded-full object-cover"
        />
      ) : kind === 'saved' ? (
        <Bookmark className="h-1/2 w-1/2 fill-white/90 text-white" />
      ) : kind === 'group' ? (
        <Users className="h-[46%] w-[46%] text-white" />
      ) : (
        <span className="select-none">{initials || 'س'}</span>
      )}
    </div>
  );

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${className}`}>
      {hasStory ? (
        <div
          className={`rounded-full p-[2.5px] ${
            storySeen
              ? 'bg-slate-400/50 dark:bg-slate-600/70'
              : 'bg-gradient-to-tr from-sky-400 via-blue-500 to-indigo-500'
          }`}
        >
          <div className="rounded-full bg-[var(--sg-bg-mid)] p-[1.5px]">{inner}</div>
        </div>
      ) : (
        inner
      )}
      {isOnline && kind === 'user' && (
        <span
          aria-label="متصل الآن"
          className="absolute bottom-0 left-0 h-3 w-3 rounded-full border-2 border-[var(--sg-glass-bg-strong)] bg-emerald-500"
        />
      )}
    </div>
  );
};
