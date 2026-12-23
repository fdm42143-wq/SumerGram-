import { SGUser, InlineBotButton } from '../types/sumergram';
import { GiftCatalogItem } from '../data/gifts';

export const GIFTS_BOT_ID = 'bot-sumer-gifts';

export const GIFTS_BOT_USER: SGUser = {
  id: GIFTS_BOT_ID,
  name: 'بوت هدايا سومرگرام',
  username: 'SumerGiftsBot',
  bio: 'البوت الرسمي لإصدارات هدايا سومرگرام ثلاثية الأبعاد، متابعة المخزون المحدود، وتنبيهات المقتنيات الرقمية.',
  avatarGradient: 'from-amber-500 via-orange-600 to-rose-700',
  badge: 'gold',
  role: 'user',
  isBanned: false,
  isOnline: true,
  lastSeen: new Date().toISOString(),
  createdAt: '2025-01-01T00:00:00.000Z',
  isBot: true,
  botKind: 'custom',
  isPremium: true,
  botDescription: 'إدارة واستعراض هدايا سومرگرام النادرة والمطوّرة والمخزون الحصري.',
  botCommands: [
    { command: 'start', description: 'بدء الاستخدام واستعراض القائمة الرئيسية' },
    { command: 'gifts', description: 'عرض كتالوج الهدايا المتوفرة' },
    { command: 'stock', description: 'متابعة الهدايا ذات الكمية المحدودة' },
    { command: 'wallet', description: 'معرفة رصيدك الخاص من النجوم' },
    { command: 'newgift', description: 'فتح مدير الهدايا (للمالك فقط)' },
  ],
};

export interface GiftsBotReply {
  text: string;
  inlineButtons?: InlineBotButton[];
}

export function getGiftsBotReply(
  input: string,
  opts: {
    user: SGUser;
    isOwner: boolean;
    catalog: GiftCatalogItem[];
  }
): GiftsBotReply {
  const cmd = input.trim().toLowerCase();
  const limited = opts.catalog.filter((g) => typeof g.stockLimit === 'number');
  const upgradedCount = opts.catalog.filter((g) => g.rarity === 'upgraded').length;
  const rareCount = opts.catalog.filter((g) => g.rarity === 'rare').length;

  if (cmd === '/start' || cmd === 'start' || cmd === 'مرحبا' || cmd === 'اهلا') {
    const buttons: InlineBotButton[] = [
      { label: 'استعراض الكتالوج', action: 'gifts_cmd:/gifts' },
      { label: 'المخزون المحدود', action: 'gifts_cmd:/stock' },
      { label: 'رصيد النجوم', action: 'gifts_cmd:/wallet' },
    ];
    if (opts.isOwner) {
      buttons.push({ label: 'مدير الهدايا (المالك)', action: 'open_dev_gifts' });
    }
    return {
      text:
        `أهلاً بك يا ${opts.user.name} في @SumerGiftsBot\n` +
        `هنا يمكنك متابعة أحدث إصدارات هدايا سومرگرام ثلاثية الأبعاد والتحقق من الكميات المحدودة.\n\n` +
        `• إجمالي الهدايا المتوفرة: ${opts.catalog.length}\n` +
        `• هدايا مطوّرة / أسطورية: ${upgradedCount}\n` +
        `• هدايا نادرة / محدودة: ${rareCount}\n\n` +
        `الأوامر السريعة: /gifts • /stock • /wallet${opts.isOwner ? ' • /newgift' : ''}`,
      inlineButtons: buttons,
    };
  }

  if (cmd === '/gifts' || cmd.includes('كتالوج') || cmd.includes('هدايا')) {
    const top = opts.catalog.slice(0, 8);
    const lines = top.map((g) => {
      const rarityLabel =
        g.rarity === 'upgraded' ? 'مطوّرة' : g.rarity === 'rare' ? 'نادرة' : 'عادية';
      const stockLabel =
        typeof g.stockLimit === 'number'
          ? ` (متبقي ${Math.max(0, g.stockLimit - (g.stockSold || 0))}/${g.stockLimit})`
          : '';
      return `• ${g.title} — ${g.starsCost} نجمة [${rarityLabel}]${stockLabel}`;
    });
    return {
      text: `كتالوج الهدايا النشطة:\n\n${lines.join('\n')}\n\nيمكنك إرسال أي هدية من ملف أي مستخدم عبر زر "إرسال هدية".`,
      inlineButtons: opts.isOwner
        ? [{ label: 'إدارة وإضافة هدايا', action: 'open_dev_gifts' }]
        : [{ label: 'القائمة الرئيسية', action: 'gifts_cmd:/start' }],
    };
  }

  if (cmd === '/stock' || cmd.includes('مخزون') || cmd.includes('كمية')) {
    if (limited.length === 0) {
      return {
        text: 'جميع الهدايا الحالية متاحة بدون حد مخزون صارم. يمكن للمالك إضافة إصدارات محدودة جديدة من لوحة المطور.',
        inlineButtons: opts.isOwner
          ? [{ label: 'إنشاء إصدار محدود', action: 'open_dev_gifts' }]
          : undefined,
      };
    }
    const lines = limited.map((g) => {
      const left = Math.max(0, (g.stockLimit || 0) - (g.stockSold || 0));
      return `• ${g.title}: متبقي ${left} من أصل ${g.stockLimit}`;
    });
    return {
      text: `حالة المخزون المحدود:\n\n${lines.join('\n')}`,
      inlineButtons: opts.isOwner
        ? [{ label: 'تعديل المخزون', action: 'open_dev_gifts' }]
        : undefined,
    };
  }

  if (cmd === '/wallet' || cmd.includes('رصيد') || cmd.includes('نجوم')) {
    const stars = opts.user.starsBalance ?? 0;
    return {
      text:
        `رصيدك الحالي (خاص بك وحدك): ${stars} نجمة.\n` +
        `يمكنك شحن النجوم أو تفعيل اشتراك سومرگرام المميز عبر شبكة TON من الإعدادات ← نجوم سومرگرام.`,
      inlineButtons: [{ label: 'شحن النجوم عبر TON', action: 'open_stars_settings' }],
    };
  }

  if (cmd === '/newgift' || cmd.includes('اضافة هدية') || cmd.includes('انشاء هدية')) {
    if (!opts.isOwner) {
      return {
        text: 'هذا الأمر مخصص لمالك سومرگرام فقط لإصدار الهدايا الحصرية.',
      };
    }
    return {
      text: 'يمكنك إنشاء هدية جديدة بصورة أو GIF أو إيموجي وتحديد سعرها ومخزونها المحدود من مدير الهدايا والبوتات مباشرة.',
      inlineButtons: [{ label: 'فتح مدير الهدايا الآن', action: 'open_dev_gifts' }],
    };
  }

  return {
    text:
      `لم أفهم الأمر "${input.trim()}".\n` +
      `جرّب أحد الأوامر التالية:\n/gifts — عرض الكتالوج\n/stock — متابعة المخزون المحدود\n/wallet — عرض رصيدك الخاص${opts.isOwner ? '\n/newgift — فتح مدير الهدايا للمالك' : ''}`,
    inlineButtons: [{ label: 'القائمة الرئيسية', action: 'gifts_cmd:/start' }],
  };
}
