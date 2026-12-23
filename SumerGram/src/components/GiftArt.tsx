import React, { useEffect, useState } from 'react';
import type { GiftIconKey, GiftRarity } from '../data/gifts';

const ACCENT_BY_KEY: Record<GiftIconKey, string> = {
  teddy: '#f59e0b',
  heart: '#fb7185',
  rose: '#f43f5e',
  butterfly: '#38bdf8',
  strawberry: '#f43f5e',
  lips: '#e11d48',
  headphones: '#818cf8',
  rocket: '#38bdf8',
  trophy: '#facc15',
  diamond: '#22d3ee',
  crown: '#facc15',
  cake: '#ec4899',
  iraq_flag: '#f59e0b',
  ziggurat: '#fbbf24',
  palm: '#10b981',
  dallah: '#f59e0b',
  cigarette: '#94a3b8',
};

const EMOJI_BY_KEY: Record<GiftIconKey, string> = {
  teddy: '🧸',
  heart: '💘',
  rose: '🌷',
  butterfly: '🦋',
  strawberry: '🍓',
  lips: '💋',
  headphones: '🎧',
  rocket: '🚀',
  trophy: '🏆',
  diamond: '💎',
  crown: '👑',
  cake: '🎂',
  iraq_flag: '🇮🇶',
  ziggurat: '🏛️',
  palm: '🌴',
  dallah: '🫖',
  cigarette: '🚬',
};

const APPLE_BASE_URLS = [
  'https://em-content.zobj.net/source/apple/391',
  'https://em-content.zobj.net/source/apple/354',
];

const APPLE_FILE_BY_KEY: Record<GiftIconKey, { file: string; alt: string }> = {
  teddy: { file: 'teddy-bear_1f9f8.png', alt: 'تيدي' },
  heart: { file: 'heart-with-arrow_1f498.png', alt: 'قلب' },
  rose: { file: 'tulip_1f337.png', alt: 'وردة' },
  butterfly: { file: 'butterfly_1f98b.png', alt: 'فراشة' },
  strawberry: { file: 'strawberry_1f353.png', alt: 'فراولة' },
  lips: { file: 'kiss-mark_1f48b.png', alt: 'شفاه' },
  headphones: { file: 'headphone_1f3a7.png', alt: 'سماعة' },
  rocket: { file: 'rocket_1f680.png', alt: 'صاروخ' },
  trophy: { file: 'trophy_1f3c6.png', alt: 'كأس' },
  diamond: { file: 'gem-stone_1f48e.png', alt: 'الماسة' },
  crown: { file: 'crown_1f451.png', alt: 'تاج' },
  cake: { file: 'birthday-cake_1f382.png', alt: 'كعكة' },
  palm: { file: 'palm-tree_1f334.png', alt: 'نخلة' },
  iraq_flag: { file: 'flag-iraq_1f1ee-1f1f6.png', alt: 'علم العراق' },
  dallah: { file: 'teapot_1fad6.png', alt: 'دلة' },
  cigarette: { file: 'cigarette_1f6ac.png', alt: 'جكارة' },
  ziggurat: { file: 'classical-building_1f3db-fe0f.png', alt: 'زقورة سومر' },
};

const CollectibleImage: React.FC<{
  iconKey: GiftIconKey;
  fallbackEmoji: string;
  className: string;
}> = ({ iconKey, fallbackEmoji, className }) => {
  const meta = APPLE_FILE_BY_KEY[iconKey] || APPLE_FILE_BY_KEY.teddy;
  const candidates = APPLE_BASE_URLS.map((base) => `${base}/${meta.file}`);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setAttempt(0);
  }, [iconKey]);

  if (attempt >= candidates.length) {
    return (
      <span
        role="img"
        aria-label={meta.alt}
        className={`${className} inline-flex select-none items-center justify-center text-4xl leading-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]`}
      >
        {fallbackEmoji}
      </span>
    );
  }

  return (
    <img
      src={candidates[attempt]}
      alt={meta.alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setAttempt((prev) => prev + 1)}
      className={`${className} select-none object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]`}
    />
  );
};

export const GiftArt: React.FC<{
  iconKey?: GiftIconKey;
  rarity?: GiftRarity;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  pattern?: string;
  backdropGradient?: string;
  customImageUrl?: string;
  customEmoji?: string;
  frameless?: boolean;
  animated?: boolean;
}> = ({
  iconKey = 'teddy',
  size = 'md',
  customImageUrl,
  customEmoji,
  frameless = true,
  animated = true,
}) => {
  const safeKey: GiftIconKey = APPLE_FILE_BY_KEY[iconKey] ? iconKey : 'teddy';
  const fallbackEmoji = customEmoji || EMOJI_BY_KEY[safeKey] || '🎁';
  const accentHex = ACCENT_BY_KEY[safeKey] || '#f59e0b';

  const stageSize =
    size === 'xl'
      ? 'h-32 w-32'
      : size === 'lg'
        ? 'h-22 w-22'
        : size === 'md'
          ? 'h-16 w-16'
          : size === 'xs'
            ? 'h-7 w-7'
            : 'h-11 w-11';

  const mediaSize =
    size === 'xl'
      ? 'h-28 w-28'
      : size === 'lg'
        ? 'h-20 w-20'
        : size === 'md'
          ? 'h-14 w-14'
          : size === 'xs'
            ? 'h-6 w-6'
            : 'h-10 w-10';

  const showSpotlight = size !== 'xs';
  const spotlightAlpha = frameless ? '42' : '50';

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center ${stageSize}`}>
      <style>{`
        @keyframes sgGiftFloat {
          0%, 100% { transform: translateY(0px) rotate(0deg) scale(1); }
          50% { transform: translateY(-4px) rotate(3deg) scale(1.05); }
        }
        .sg-gift-anim {
          animation: sgGiftFloat 2.8s ease-in-out infinite;
          will-change: transform;
        }
      `}</style>

      {showSpotlight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[-15%] rounded-full blur-md"
          style={{
            background: `radial-gradient(circle, ${accentHex}${spotlightAlpha} 0%, ${accentHex}1a 45%, transparent 74%)`,
          }}
        />
      )}

      <div className={`relative z-10 inline-flex items-center justify-center ${animated ? 'sg-gift-anim' : ''}`}>
        {customImageUrl ? (
          <img
            src={customImageUrl}
            alt="هدية سومرگرام"
            loading="lazy"
            referrerPolicy="no-referrer"
            className={`${mediaSize} rounded-2xl object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)]`}
          />
        ) : (
          <CollectibleImage
            iconKey={safeKey}
            fallbackEmoji={fallbackEmoji}
            className={mediaSize}
          />
        )}
      </div>
    </div>
  );
};
