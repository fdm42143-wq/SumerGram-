import type { GiftIconKey } from '../types/sumergram';

export type GiftRarity = 'normal' | 'rare' | 'upgraded';
export type { GiftIconKey };

export interface GiftCatalogItem {
  id: string;
  iconKey: GiftIconKey;
  emoji: string;
  title: string;
  titleEn: string;
  description: string;
  starsCost: number;
  rarity: GiftRarity;
  gradient: string;
  accentHex: string;
  pattern?: string;
  supplyLabel?: string;
  serialPrefix?: string;
  customImageUrl?: string;
  customEmoji?: string;
  stockLimit?: number;
  stockSold?: number;
  isCustom?: boolean;
}

export const SUMERGRAM_GIFTS_CATALOG: GiftCatalogItem[] = [
  {
    id: 'gift-teddy',
    iconKey: 'teddy',
    emoji: '🧸',
    title: 'تيدي',
    titleEn: 'Teddy',
    description: 'دب تيدي لطيف لإسعاد أصدقائك وتزيين ملفهم.',
    starsCost: 15,
    rarity: 'normal',
    gradient: 'from-amber-600 to-orange-800',
    accentHex: '#F59E0B',
    supplyLabel: 'هدية',
    serialPrefix: 'TD',
  },
  {
    id: 'gift-heart',
    iconKey: 'heart',
    emoji: '💘',
    title: 'قلب',
    titleEn: 'Heart',
    description: 'قلب يعبر عن المحبة والتقدير الصادق.',
    starsCost: 15,
    rarity: 'normal',
    gradient: 'from-rose-500 via-red-600 to-pink-700',
    accentHex: '#FB7185',
    supplyLabel: 'هدية',
    serialPrefix: 'HT',
  },
  {
    id: 'gift-rose',
    iconKey: 'rose',
    emoji: '🌷',
    title: 'وردة',
    titleEn: 'Rose',
    description: 'وردة أنيقة لمناسباتك ولحظاتك الجميلة.',
    starsCost: 15,
    rarity: 'normal',
    gradient: 'from-pink-600 to-rose-700',
    accentHex: '#F43F5E',
    supplyLabel: 'هدية',
    serialPrefix: 'RS',
  },
  {
    id: 'gift-butterfly',
    iconKey: 'butterfly',
    emoji: '🦋',
    title: 'فراشة',
    titleEn: 'Butterfly',
    description: 'فراشة زرقاء رقيقة تضيف لمسة جمال للملف الشخصي.',
    starsCost: 20,
    rarity: 'normal',
    gradient: 'from-sky-500 via-blue-600 to-indigo-700',
    accentHex: '#38BDF8',
    supplyLabel: 'هدية',
    serialPrefix: 'BF',
  },
  {
    id: 'gift-strawberry',
    iconKey: 'strawberry',
    emoji: '🍓',
    title: 'فراولة',
    titleEn: 'Strawberry',
    description: 'فراولة حلوة ومميزة لإهدائها لأعز الأصدقاء.',
    starsCost: 20,
    rarity: 'normal',
    gradient: 'from-red-500 via-rose-600 to-pink-700',
    accentHex: '#F43F5E',
    supplyLabel: 'هدية',
    serialPrefix: 'SB',
  },
  {
    id: 'gift-lips',
    iconKey: 'lips',
    emoji: '💋',
    title: 'شفاه',
    titleEn: 'Lips',
    description: 'هدية مميزة للتعبير عن المودة والاهتمام.',
    starsCost: 25,
    rarity: 'normal',
    gradient: 'from-rose-600 via-red-600 to-pink-800',
    accentHex: '#E11D48',
    supplyLabel: 'هدية',
    serialPrefix: 'LP',
  },
  {
    id: 'gift-headphones',
    iconKey: 'headphones',
    emoji: '🎧',
    title: 'سماعة',
    titleEn: 'Headphones',
    description: 'سماعة أنيقة لعشاق الموسيقى والأجواء الهادئة.',
    starsCost: 25,
    rarity: 'normal',
    gradient: 'from-indigo-500 via-purple-600 to-slate-800',
    accentHex: '#818CF8',
    supplyLabel: 'هدية',
    serialPrefix: 'HP',
  },
  {
    id: 'gift-rocket',
    iconKey: 'rocket',
    emoji: '🚀',
    title: 'صاروخ',
    titleEn: 'Rocket',
    description: 'صاروخ منطلق نحو النجوم يرمز للطموح والتميز.',
    starsCost: 25,
    rarity: 'normal',
    gradient: 'from-sky-500 via-blue-600 to-indigo-800',
    accentHex: '#38BDF8',
    supplyLabel: 'هدية',
    serialPrefix: 'RK',
  },
];

export const TELEGRAM_GIFTS_CATALOG = SUMERGRAM_GIFTS_CATALOG;

export const GIFT_TITLE_BY_ICON_KEY: Record<GiftIconKey, string> = {
  teddy: 'تيدي',
  heart: 'قلب',
  rose: 'وردة',
  butterfly: 'فراشة',
  strawberry: 'فراولة',
  lips: 'شفاه',
  headphones: 'سماعة',
  rocket: 'صاروخ',
  trophy: 'كأس',
  diamond: 'الماسة',
  crown: 'تاج',
  cake: 'كعكة',
  iraq_flag: 'علم العراق',
  ziggurat: 'زقورة سومر',
  palm: 'نخلة',
  dallah: 'دلة',
  cigarette: 'جكارة',
};

export function generateGiftSerial(prefix = 'SG'): string {
  const num = 100 + Math.floor(Math.random() * 899);
  return `${prefix} #${num}`;
}

export function getRarityLabel(rarity?: GiftRarity, lang: 'ar' | 'en' = 'ar'): string {
  if (rarity === 'upgraded') return lang === 'en' ? 'Upgraded · Rare' : 'مطورة · نادرة';
  if (rarity === 'rare') return lang === 'en' ? 'Limited' : 'إصدار محدود';
  return lang === 'en' ? 'Classic' : 'هدية عادية';
}
