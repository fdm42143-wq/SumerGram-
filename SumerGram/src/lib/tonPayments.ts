export interface TonStarPackage {
  id: string;
  stars: number;
  bonusStars?: number;
  tonAmount: number;
  labelAr: string;
  labelEn: string;
  popular?: boolean;
}

export interface TonPremiumPackage {
  id: string;
  months: number;
  tonAmount: number;
  labelAr: string;
  labelEn: string;
  saveBadge?: string;
}

export type TonOrderType = 'stars' | 'premium';
export type TonOrderStatus = 'pending' | 'approved' | 'rejected';

export interface TonPaymentOrder {
  id: string;
  userId: string;
  userName: string;
  userHandle: string;
  type: TonOrderType;
  packageId: string;
  packageLabel: string;
  tonAmount: number;
  starsAmount?: number;
  premiumMonths?: number;
  memo: string;
  txHashOrNote: string;
  status: TonOrderStatus;
  createdAt: number;
  resolvedAt?: number;
}

export const TON_STAR_PACKAGES: TonStarPackage[] = [
  {
    id: 'stars_100',
    stars: 100,
    tonAmount: 0.5,
    labelAr: '100 نجمة',
    labelEn: '100 Stars',
  },
  {
    id: 'stars_250',
    stars: 250,
    bonusStars: 15,
    tonAmount: 1.15,
    labelAr: '250 نجمة',
    labelEn: '250 Stars',
    popular: true,
  },
  {
    id: 'stars_500',
    stars: 500,
    bonusStars: 50,
    tonAmount: 2.2,
    labelAr: '500 نجمة',
    labelEn: '500 Stars',
  },
  {
    id: 'stars_1000',
    stars: 1000,
    bonusStars: 150,
    tonAmount: 4.0,
    labelAr: '1000 نجمة',
    labelEn: '1000 Stars',
  },
];

export const TON_PREMIUM_PACKAGES: TonPremiumPackage[] = [
  {
    id: 'premium_1m',
    months: 1,
    tonAmount: 1.5,
    labelAr: 'اشتراك شهر واحد',
    labelEn: '1 Month Premium',
  },
  {
    id: 'premium_12m',
    months: 12,
    tonAmount: 12.0,
    labelAr: 'اشتراك سنة كاملة',
    labelEn: '1 Year Premium',
    saveBadge: 'وفّر 33%',
  },
];

const WALLET_STORAGE_KEY = 'sumergram_ton_owner_wallet_v1';
const ORDERS_STORAGE_KEY = 'sumergram_ton_orders_v1';

// Placeholder non-empty default wallet format; owner updates it in Developer Panel
export const DEFAULT_TON_WALLET = 'UQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAJKZ';

export function getTonOwnerWallet(): string {
  try {
    const saved = localStorage.getItem(WALLET_STORAGE_KEY);
    if (saved && saved.trim().length > 10) return saved.trim();
  } catch {
    // ignore storage errors
  }
  return DEFAULT_TON_WALLET;
}

export function saveTonOwnerWallet(address: string): void {
  try {
    const clean = address.trim();
    if (clean) {
      localStorage.setItem(WALLET_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(WALLET_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isConfiguredTonWallet(address: string): boolean {
  const clean = address.trim();
  return clean.length >= 20 && clean !== DEFAULT_TON_WALLET;
}

export function buildTonTransferUrl(wallet: string, tonAmount: number, memo: string): string {
  const cleanWallet = wallet.trim() || DEFAULT_TON_WALLET;
  const nanotons = Math.max(1, Math.round(tonAmount * 1_000_000_000));
  const encodedMemo = encodeURIComponent(memo.trim());
  return `ton://transfer/${cleanWallet}?amount=${nanotons}&text=${encodedMemo}`;
}

export function buildTonkeeperWebUrl(wallet: string, tonAmount: number, memo: string): string {
  const cleanWallet = wallet.trim() || DEFAULT_TON_WALLET;
  const nanotons = Math.max(1, Math.round(tonAmount * 1_000_000_000));
  const encodedMemo = encodeURIComponent(memo.trim());
  return `https://app.tonkeeper.com/transfer/${cleanWallet}?amount=${nanotons}&text=${encodedMemo}`;
}

export function loadTonOrders(): TonPaymentOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTonOrders(orders: TonPaymentOrder[]): void {
  try {
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders.slice(0, 200)));
  } catch {
    // ignore storage errors
  }
}

export function appendTonOrder(order: TonPaymentOrder): TonPaymentOrder[] {
  const current = loadTonOrders();
  const next = [order, ...current.filter((o) => o.id !== order.id)];
  saveTonOrders(next);
  return next;
}

export function updateTonOrderStatus(
  orderId: string,
  status: TonOrderStatus
): { orders: TonPaymentOrder[]; updated?: TonPaymentOrder } {
  const current = loadTonOrders();
  let updated: TonPaymentOrder | undefined;
  const next = current.map((o) => {
    if (o.id === orderId) {
      updated = { ...o, status, resolvedAt: Date.now() };
      return updated;
    }
    return o;
  });
  saveTonOrders(next);
  return { orders: next, updated };
}
