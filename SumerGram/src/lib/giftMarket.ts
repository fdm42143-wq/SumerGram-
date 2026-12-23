import type { UserGift } from '../types/sumergram';
import { getSupabaseClient } from './supabaseClient';

export type MarketCurrency = 'stars' | 'ton';

export interface GiftMarketListing {
  id: string;
  gift: UserGift;
  sellerId: string;
  sellerName: string;
  sellerHandle: string;
  currency: MarketCurrency;
  priceStars: number;
  priceTon: number;
  createdAt: number;
}

const STORAGE_KEY = 'sumergram_gift_market_v1';

function mapRowToListing(row: any): GiftMarketListing | null {
  if (!row || !row.id || !row.gift_data) return null;
  return {
    id: String(row.id),
    gift: row.gift_data as UserGift,
    sellerId: String(row.seller_id || ''),
    sellerName: String(row.seller_name || 'مستخدم'),
    sellerHandle: String(row.seller_handle || ''),
    currency: row.currency === 'ton' ? 'ton' : 'stars',
    priceStars: Number(row.price_stars || 0),
    priceTon: Number(row.price_ton || 0),
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
  };
}

export function loadLocalMarketListings(): GiftMarketListing[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalMarketListings(items: GiftMarketListing[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export async function loadMarketListings(): Promise<GiftMarketListing[]> {
  const local = loadLocalMarketListings();
  const sb = getSupabaseClient();
  if (!sb) return local;
  try {
    const { data, error } = await sb
      .from('gift_market_listings')
      .select('*')
      .order('created_at', { ascending: false });
    if (error || !Array.isArray(data)) return local;
    const remote = data
      .map(mapRowToListing)
      .filter((x): x is GiftMarketListing => Boolean(x));
    saveLocalMarketListings(remote);
    return remote;
  } catch {
    return local;
  }
}

export async function createMarketListing(
  listing: GiftMarketListing
): Promise<GiftMarketListing[]> {
  const current = loadLocalMarketListings().filter(
    (item) => item.id !== listing.id && item.gift.id !== listing.gift.id
  );
  const next = [listing, ...current];
  saveLocalMarketListings(next);

  const sb = getSupabaseClient();
  if (sb) {
    try {
      await sb.from('gift_market_listings').upsert({
        id: listing.id,
        gift_data: listing.gift,
        seller_id: listing.sellerId,
        seller_name: listing.sellerName,
        seller_handle: listing.sellerHandle,
        currency: listing.currency,
        price_stars: listing.priceStars,
        price_ton: listing.priceTon,
      });
    } catch {
      // table optional until SQL migration is executed
    }
  }
  return next;
}

export async function removeMarketListing(listingId: string): Promise<GiftMarketListing[]> {
  const current = loadLocalMarketListings();
  const next = current.filter((item) => item.id !== listingId);
  saveLocalMarketListings(next);

  const sb = getSupabaseClient();
  if (sb) {
    try {
      await sb.from('gift_market_listings').delete().eq('id', listingId);
    } catch {
      // ignore if table not migrated yet
    }
  }
  return next;
}
