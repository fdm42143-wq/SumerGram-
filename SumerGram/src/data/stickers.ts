import type { SGSticker } from '../types/sumergram';

// No pre-made stickers — all sticker packs are created by the user themselves.
export const DEFAULT_STICKERS: SGSticker[] = [];

export interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: string[];
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'recent',
    label: 'الشائعة',
    icon: '🕒',
    emojis: ['😀', '😂', '🥰', '😍', '😎', '😭', '❤️', '🔥', '👍', '🙏', '✨', '🎉', '🤝', '🫡', '💯', '🌹'],
  },
  {
    id: 'faces',
    label: 'الوجوه',
    icon: '😀',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '🫠', '😉', '😊', '😇', '🥰', '😍',
      '🤩', '😘', '😗', '😚', '😙', '🥲', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🫢', '🤫',
      '🤔', '🫡', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '😮‍💨', '🤥', '😌', '😔', '😪',
      '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '🥸',
      '😎', '🤓', '🧐', '😕', '🫤', '😟', '🙁', '😮', '😯', '😲', '😳', '🥺', '🥹', '😦', '😧', '😨',
      '😰', '😥', '😢', '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡', '😠', '🤬',
    ],
  },
  {
    id: 'hearts',
    label: 'القلوب',
    icon: '❤️',
    emojis: [
      '❤️', '🩷', '🧡', '💛', '💚', '💙', '🩵', '💜', '🤎', '🖤', '🩶', '🤍', '💔', '❤️‍🔥', '❤️‍🩹', '❣️',
      '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '🫶', '💌', '💋', '🫂', '🌹', '🌸', '🌺', '🌷',
    ],
  },
  {
    id: 'hands',
    label: 'الإيماءات',
    icon: '👍',
    emojis: [
      '👋', '🤚', '🖐️', '✋', '🖖', '🫱', '🫲', '👌', '🤌', '🤏', '✌️', '🤞', '🫰', '🤟', '🤘', '🤙',
      '👈', '👉', '👆', '👇', '☝️', '🫵', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '🫶', '👐',
      '🤲', '🤝', '🙏', '✍️', '💪', '🦾', '🎉', '🎊', '🔥', '⭐', '🌟', '✨', '💫', '⚡', '💥', '💯',
    ],
  },
  {
    id: 'life',
    label: 'منوعات',
    icon: '☕',
    emojis: [
      '☕', '🍵', '🧃', '🍰', '🍕', '🍔', '🍟', '🌮', '🌯', '🥙', '🥗', '🍉', '🍓', '🍒', '🍇', '🍋',
      '🚗', '✈️', '🚀', '🛸', '🏠', '🕌', '🌙', '☀️', '🌈', '⛈️', '❄️', '💎', '👑', '🏆', '🎯', '🎮',
      '🎧', '🎤', '📱', '💻', '⌚', '📷', '🔔', '🔒', '🔑', '📌', '📍', '✅', '❌', '⚠️', '🎵', '🎶',
    ],
  },
];

export const QUICK_REACTIONS = ['❤️', '👍', '😂', '🔥', '😮', '😢'];

export const AVATAR_GRADIENTS = [
  'from-sky-500 to-blue-600',
  'from-indigo-500 to-violet-600',
  'from-emerald-500 to-teal-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-600',
  'from-cyan-500 to-sky-600',
  'from-slate-600 to-slate-800',
  'from-fuchsia-500 to-purple-600',
];

export const STORY_GRADIENTS = [
  'from-sky-600 via-blue-700 to-indigo-900',
  'from-rose-500 via-pink-600 to-purple-800',
  'from-emerald-500 via-teal-600 to-cyan-800',
  'from-amber-500 via-orange-600 to-rose-700',
  'from-slate-700 via-slate-800 to-slate-950',
];
