import React, { useState } from 'react';

// Regex matching Unicode emoji sequences (ZWJ, skin tones, variation selectors, flags)
const EMOJI_REGEX =
  /(\p{Regional_Indicator}{2}|(?:\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*))/gu;

export function emojiToAppleCdnUrl(emoji: string): string {
  const codepoints: string[] = [];
  for (const ch of Array.from(emoji)) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    // Strip variation selector FE0F for emoji-datasource-apple filename match when standalone
    if (cp === 0xfe0f) continue;
    codepoints.push(cp.toString(16).toLowerCase());
  }
  const slug = codepoints.join('-');
  return `https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/${slug}.png`;
}

export function isLikelyAppleDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod|Macintosh/i.test(ua) && !/Android/i.test(ua);
}

const USE_NATIVE_APPLE = isLikelyAppleDevice();

export const AppleEmoji: React.FC<{
  emoji: string;
  size?: number | string;
  className?: string;
}> = ({ emoji, size = '1.15em', className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (!emoji) return null;

  // On real Apple devices native Apple Color Emoji is identical & instantaneous
  if (USE_NATIVE_APPLE || failed) {
    return (
      <span className={`sg-emoji inline-block align-middle ${className}`} style={{ fontSize: typeof size === 'number' ? `${size}px` : undefined }}>
        {emoji}
      </span>
    );
  }

  const dim = typeof size === 'number' ? `${size}px` : size;
  return (
    <img
      src={emojiToAppleCdnUrl(emoji)}
      alt={emoji}
      draggable={false}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{ width: dim, height: dim }}
      className={`inline-block shrink-0 select-none align-[-0.18em] object-contain ${className}`}
    />
  );
};

export function renderAppleEmojiText(text: string, size?: number | string): React.ReactNode {
  if (!text) return text;
  if (USE_NATIVE_APPLE) return text;
  const parts = text.split(EMOJI_REGEX);
  if (parts.length <= 1) return text;
  return parts.map((part, idx) => {
    if (!part) return null;
    EMOJI_REGEX.lastIndex = 0;
    if (EMOJI_REGEX.test(part)) {
      EMOJI_REGEX.lastIndex = 0;
      return <AppleEmoji key={`em-${idx}`} emoji={part} size={size || '1.18em'} className="mx-[0.5px]" />;
    }
    return <React.Fragment key={`tx-${idx}`}>{part}</React.Fragment>;
  });
}

export const AppleEmojiText: React.FC<{
  text: string;
  emojiSize?: number | string;
  className?: string;
}> = ({ text, emojiSize, className }) => {
  if (className) {
    return <span className={className}>{renderAppleEmojiText(text, emojiSize)}</span>;
  }
  return <>{renderAppleEmojiText(text, emojiSize)}</>;
};
