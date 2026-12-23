import { GiftCatalogItem, GiftRarity, SUMERGRAM_GIFTS_CATALOG } from '../data/gifts';
import { getSupabaseClient } from './supabaseClient';

const STORAGE_KEY = 'sumergram_custom_gifts_v1';

export interface CustomGiftRecord extends GiftCatalogItem {
  isCustom: true;
  createdAt: number;
  createdBy?: string;
}

function rarityToGradient(rarity: GiftRarity, accentHex: string): string {
  if (rarity === 'upgraded') return 'from-amber-600 via-yellow-700 to-stone-900';
  if (rarity === 'rare') return 'from-sky-600 via-indigo-700 to-slate-900';
  if (accentHex.toLowerCase().includes('34d399') || accentHex.toLowerCase().includes('10b981')) {
    return 'from-emerald-600 to-teal-900';
  }
  return 'from-slate-700 via-slate-800 to-zinc-900';
}

function mapRowToCustomGift(row: any): CustomGiftRecord | null {
  if (!row || !row.id) return null;
  const rarityRaw = String(row.rarity || 'normal');
  const rarity: GiftRarity =
    rarityRaw === 'upgraded' || rarityRaw === 'rare' || rarityRaw === 'normal'
      ? rarityRaw
      : 'normal';
  const accentHex = String(row.accent_hex || row.accent || '#F59E0B');
  return {
    id: String(row.id),
    iconKey: (row.icon_key || 'crown') as any,
    emoji: String(row.custom_emoji || row.emoji || '🎁'),
    title: String(row.title || row.name || 'هدية مخصصة'),
    titleEn: String(row.title_en || row.name_en || row.title || row.name || 'Custom Gift'),
    description: String(row.description || ''),
    starsCost: Number(row.stars_cost ?? row.price ?? 50),
    rarity,
    gradient: String(row.gradient || rarityToGradient(rarity, accentHex)),
    accentHex,
    serialPrefix: String(row.serial_prefix || 'SG'),
    supplyLabel: row.supply_label
      ? String(row.supply_label)
      : rarity === 'upgraded'
      ? 'أسطورية'
      : rarity === 'rare'
      ? 'نادرة'
      : undefined,
    customImageUrl: row.custom_image_url ? String(row.custom_image_url) : undefined,
    customEmoji: row.custom_emoji ? String(row.custom_emoji) : undefined,
    stockLimit: row.stock_limit != null ? Number(row.stock_limit) : undefined,
    stockSold: row.stock_sold != null ? Number(row.stock_sold) : 0,
    isCustom: true,
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    createdBy: row.created_by ? String(row.created_by) : undefined,
  };
}

export function loadLocalCustomGifts(): CustomGiftRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalCustomGifts(gifts: CustomGiftRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(gifts));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadCustomGifts(): Promise<CustomGiftRecord[]> {
  const local = loadLocalCustomGifts();
  const sb = getSupabaseClient();
  if (!sb) return local;
  try {
    const { data, error } = await sb
      .from('custom_gifts')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !Array.isArray(data)) return local;
    const remote = data
      .map(mapRowToCustomGift)
      .filter((x): x is CustomGiftRecord => Boolean(x));
    saveLocalCustomGifts(remote);
    return remote;
  } catch {
    return local;
  }
}

export async function saveCustomGift(gift: CustomGiftRecord): Promise<CustomGiftRecord[]> {
  const current = loadLocalCustomGifts();
  const exists = current.some((g) => g.id === gift.id);
  const next = exists
    ? current.map((g) => (g.id === gift.id ? gift : g))
    : [gift, ...current];
  saveLocalCustomGifts(next);

  const sb = getSupabaseClient();
  if (sb) {
    try {
      await sb.from('custom_gifts').upsert({
        id: gift.id,
        title: gift.title,
        title_en: gift.titleEn || gift.title,
        description: gift.description,
        stars_cost: gift.starsCost,
        rarity: gift.rarity,
        icon_key: gift.iconKey || 'crown',
        emoji: gift.customEmoji || gift.emoji || '🎁',
        gradient: gift.gradient,
        accent_hex: gift.accentHex,
        serial_prefix: gift.serialPrefix || 'SG',
        supply_label: gift.supplyLabel || null,
        custom_image_url: gift.customImageUrl || null,
        custom_emoji: gift.customEmoji || null,
        stock_limit: gift.stockLimit ?? null,
        stock_sold: gift.stockSold ?? 0,
        created_by: gift.createdBy || null,
      });
    } catch {
      // remote table may not be migrated yet; localStorage keeps it active
    }
  }
  return next;
}

export async function deleteCustomGift(giftId: string): Promise<CustomGiftRecord[]> {
  const current = loadLocalCustomGifts();
  const next = current.filter((g) => g.id !== giftId);
  saveLocalCustomGifts(next);

  const sb = getSupabaseClient();
  if (sb) {
    try {
      await sb.from('custom_gifts').delete().eq('id', giftId);
    } catch {
      // ignore if remote table missing
    }
  }
  return next;
}

export function incrementCustomGiftStockSold(giftId: string): CustomGiftRecord[] {
  const current = loadLocalCustomGifts();
  const target = current.find((g) => g.id === giftId);
  if (!target) return current;
  const updated: CustomGiftRecord = {
    ...target,
    stockSold: (target.stockSold || 0) + 1,
  };
  const next = current.map((g) => (g.id === giftId ? updated : g));
  saveLocalCustomGifts(next);
  const sb = getSupabaseClient();
  if (sb) {
    Promise.resolve(
      sb
        .from('custom_gifts')
        .update({ stock_sold: updated.stockSold })
        .eq('id', giftId)
    ).catch(() => {});
  }
  return next;
}

export function mergeCatalogWithCustomGifts(
  customGifts: CustomGiftRecord[]
): GiftCatalogItem[] {
  const customIds = new Set(customGifts.map((g) => g.id));
  const base = SUMERGRAM_GIFTS_CATALOG.filter((g) => !customIds.has(g.id));
  return [...customGifts, ...base];
}
