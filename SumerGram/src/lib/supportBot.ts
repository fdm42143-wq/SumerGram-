import type { SGUser } from '../types/sumergram';

export const SUPPORT_BOT_ID = 'bot-sumer-support';

export const SUPPORT_BOT_USER: SGUser = {
  id: SUPPORT_BOT_ID,
  name: 'دعم سومرگرام',
  username: 'SumerSupport',
  bio: 'البوت الرسمي لدعم سومرگرام — أرسل سؤالك وسنجيبك فوراً أو عبر فريق الدعم.',
  avatarGradient: 'from-[#2AABEE] to-indigo-600',
  badge: 'blue',
  role: 'moderator',
  isBanned: false,
  isOnline: true,
  lastSeen: new Date().toISOString(),
  createdAt: '2025-01-01T00:00:00.000Z',
  isBot: true,
  botKind: 'contact',
  botDescription: 'بوت الدعم الرسمي لتطبيق سومرگرام',
};

export interface SupportInboxItem {
  id: string;
  userId: string;
  userName: string;
  userUsername: string;
  chatId: string;
  text: string;
  fromOwner: boolean;
  createdAt: string;
}

const SUPPORT_INBOX_KEY = 'sumergram_support_inbox_v1';

export function loadSupportInbox(): SupportInboxItem[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SUPPORT_INBOX_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function appendSupportInbox(item: Omit<SupportInboxItem, 'id' | 'createdAt'>): SupportInboxItem {
  const entry: SupportInboxItem = {
    ...item,
    id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  try {
    const all = loadSupportInbox();
    const next = [...all, entry].slice(-200);
    localStorage.setItem(SUPPORT_INBOX_KEY, JSON.stringify(next));
  } catch {
    // ignore quota
  }
  return entry;
}

export function getSupportAutoReply(input: string, lang: 'ar' | 'en' = 'ar'): string | null {
  const q = input.trim().toLowerCase();
  if (!q) return null;

  if (q === '/start' || q === 'مرحبا' || q === 'هلو' || q === 'السلام عليكم' || q === 'hi' || q === 'hello') {
    return lang === 'en'
      ? 'Welcome to SumerGram Support! Ask about verification, Premium, Stars, gifts, or privacy. Our team also reviews every message live.'
      : 'أهلاً بك في دعم سومرگرام الرسمي. يمكنك السؤال عن التوثيق، سومرگرام المُميز، النجوم، الهدايا، أو الخصوصية — كما يراجع فريق الدعم رسالتك مباشرة.';
  }

  if (q.includes('توثيق') || q.includes('شارة') || q.includes('verif') || q.includes('badge')) {
    return lang === 'en'
      ? 'Verification badges (blue & gold) are granted exclusively by the SumerGram developer team based on identity or official channel activity.'
      : 'تُمنح شارات التوثيق (الزرقاء والذهبية) حصرياً من فريق مطور سومرگرام للحسابات والقنوات الرسمية والنشطة.';
  }

  if (q.includes('مميز') || q.includes('مُميز') || q.includes('premium') || q.includes('بريميوم')) {
    return lang === 'en'
      ? 'SumerGram Premium unlocks unlimited daily stories, 5+ multi-accounts, DM privacy control, wearable gift status next to your name, and custom header accents. Currently granted by the developer panel.'
      : 'سومرگرام المُميز يمنحك قصصاً يومية غير محدودة، تبديل حتى 5 حسابات، التحكم بمن يمكنه مراسلتك، وارتداء أي هدية كشارة بجانب اسمك. يُفعّل حالياً من لوحة المطور فقط.';
  }

  if (q.includes('نجوم') || q.includes('نجمة') || q.includes('stars') || q.includes('رصيد')) {
    return lang === 'en'
      ? 'Your Star balance is 100% private and visible only inside Settings → SumerGram Stars. You can send Iraqi collectible gifts or boost channels with Stars.'
      : 'رصيد نجومك خاص بك 100% ولا يظهر للآخرين، ويمكنك مشاهدته فقط داخل الإعدادات ← نجوم سومرگرام. تُستخدم النجوم لإرسال الهدايا العراقية وتعزيز القنوات.';
  }

  if (q.includes('هدايا') || q.includes('هدية') || q.includes('gift') || q.includes('علم العراق')) {
    return lang === 'en'
      ? 'Open any friend profile or channel and tap Gift to send classic or rare upgraded Iraqi collectibles (Golden Flag, Sumerian Ziggurat, Dallah, Palm). Received gifts can be shown, worn (Premium), or converted back to Stars.'
      : 'افتح ملف أي صديق أو قناة واضغط على زر «هدية» لإرسال هدايا عراقية عادية أو مطورة نادرة (علم العراق الذهبي، زقورة سومر، الدلة، النخلة). يمكنك عرض الهدية، ارتداؤها كشارة (للمميز)، أو تحويلها إلى نجوم.';
  }

  if (q.includes('خصوصية') || q.includes('حظر') || q.includes('privacy') || q.includes('block')) {
    return lang === 'en'
      ? 'Control Last Seen, Profile Photo, Forwards, Calls, Group Invites, and (for Premium) who can DM you from Settings → Privacy & Security.'
      : 'يمكنك ضبط خصوصية آخر ظهور، الصورة، الرسائل المحوّلة، المكالمات، ومن يمكنه مراسلتك (للمميز) من الإعدادات ← الخصوصية والأمان.';
  }

  return lang === 'en'
    ? 'Thanks for reaching out! Your message has been sent to the SumerGram Support Inbox. Our team will reply here soon.'
    : 'شكراً لتواصلك! وصلت رسالتك إلى صندوق دعم سومرگرام وسيقوم فريق الدعم بالرد عليك هنا مباشرة.';
}
