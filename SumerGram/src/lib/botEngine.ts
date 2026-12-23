import { BOTMAKER_AVATAR_SVG } from './brandAssets';
import type {
  ChannelAdminPermissions,
  ChannelRecentAction,
  InlineBotButton,
  SGUser,
} from '../types/sumergram';

export const BOTMAKER_USER: SGUser = {
  id: 'bot-maker',
  name: 'صانع البوتات',
  username: 'botmaker',
  bio: 'الأداة الرسمية لإنشاء وإدارة بوتات سومرگرام: تواصل، إدارة قنوات، ردود تلقائية، واستطلاعات.',
  botDescription: 'أرسل /start لإنشاء بوت جديد أو تعديل إعدادات بوتاتك الحالية.',
  avatarUrl: BOTMAKER_AVATAR_SVG,
  avatarGradient: 'from-[#2AABEE] via-sky-500 to-indigo-600',
  badge: 'blue',
  role: 'user',
  isBanned: false,
  isOnline: true,
  lastSeen: new Date().toISOString(),
  createdAt: '2025-01-01T00:00:00.000Z',
  isBot: true,
  botKind: 'maker',
};

const USER_BOTS_KEY = 'sumergram_user_bots_v1';
const BOT_SESSIONS_KEY = 'sumergram_bot_sessions_v1';
const CHANNEL_META_KEY = 'sumergram_channel_meta_v1';
const CHANNEL_LOGS_KEY = 'sumergram_channel_logs_v1';
const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;

export type CreatableBotKind = 'contact' | 'channel' | 'autoreply' | 'poll';

export const BOT_KIND_LABELS: Record<string, string> = {
  maker: 'صانع البوتات',
  contact: 'بوت تواصل',
  channel: 'بوت إدارة ونشر قنوات',
  autoreply: 'بوت ردود تلقائية',
  poll: 'بوت استطلاعات وتصويت',
  custom: 'بوت عام',
};

export function loadUserBots(): SGUser[] {
  try {
    const raw = JSON.parse(localStorage.getItem(USER_BOTS_KEY) || '[]');
    return Array.isArray(raw) ? (raw as SGUser[]) : [];
  } catch {
    return [];
  }
}

export function saveUserBots(bots: SGUser[]) {
  try {
    localStorage.setItem(USER_BOTS_KEY, JSON.stringify(bots));
  } catch {
    // ignore quota errors
  }
}

export interface BotMakerSession {
  step: 'idle' | 'await_name' | 'await_username';
  kind?: CreatableBotKind;
  draftName?: string;
}

export function loadBotSession(userId: string): BotMakerSession {
  try {
    const all = JSON.parse(localStorage.getItem(BOT_SESSIONS_KEY) || '{}') as Record<
      string,
      BotMakerSession
    >;
    return all[userId] || { step: 'idle' };
  } catch {
    return { step: 'idle' };
  }
}

export function saveBotSession(userId: string, session: BotMakerSession) {
  try {
    const all = JSON.parse(localStorage.getItem(BOT_SESSIONS_KEY) || '{}') as Record<
      string,
      BotMakerSession
    >;
    all[userId] = session;
    localStorage.setItem(BOT_SESSIONS_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export interface ChannelMetaOverride {
  title?: string;
  description?: string;
  username?: string;
  avatarUrl?: string;
  adminIds?: string[];
  adminPermissions?: Record<string, ChannelAdminPermissions>;
  isPrivateChannel?: boolean;
  inviteCode?: string;
  allowComments?: boolean;
  discussionChatId?: string | null;
  allowDirectMessages?: boolean;
  autoTranslate?: boolean;
  reactionsEnabled?: boolean;
  allowedReactions?: string[];
  welcomeEnabled?: boolean;
  welcomeMessage?: string;
  signMessages?: boolean;
  removedUserIds?: string[];
  memberJoinedAt?: Record<string, string>;
  themeAccent?: string;
}

export function loadChannelMeta(): Record<string, ChannelMetaOverride> {
  try {
    return JSON.parse(localStorage.getItem(CHANNEL_META_KEY) || '{}') as Record<
      string,
      ChannelMetaOverride
    >;
  } catch {
    return {};
  }
}

export function saveChannelMeta(chatId: string, patch: ChannelMetaOverride) {
  try {
    const all = loadChannelMeta();
    all[chatId] = { ...(all[chatId] || {}), ...patch };
    localStorage.setItem(CHANNEL_META_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
}

export function loadChannelLogs(chatId: string): ChannelRecentAction[] {
  try {
    const all = JSON.parse(localStorage.getItem(CHANNEL_LOGS_KEY) || '{}') as Record<
      string,
      ChannelRecentAction[]
    >;
    const cutoff = Date.now() - FORTY_EIGHT_HOURS_MS;
    const list = Array.isArray(all[chatId]) ? all[chatId] : [];
    return list.filter((item) => new Date(item.createdAt).getTime() >= cutoff);
  } catch {
    return [];
  }
}

export function appendChannelLog(
  entry: Omit<ChannelRecentAction, 'id' | 'createdAt'>
): ChannelRecentAction[] {
  const newEntry: ChannelRecentAction = {
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  try {
    const all = JSON.parse(localStorage.getItem(CHANNEL_LOGS_KEY) || '{}') as Record<
      string,
      ChannelRecentAction[]
    >;
    const cutoff = Date.now() - FORTY_EIGHT_HOURS_MS;
    const prev = (Array.isArray(all[entry.chatId]) ? all[entry.chatId] : []).filter(
      (item) => new Date(item.createdAt).getTime() >= cutoff
    );
    const next = [newEntry, ...prev].slice(0, 120);
    all[entry.chatId] = next;
    localStorage.setItem(CHANNEL_LOGS_KEY, JSON.stringify(all));
    return next;
  } catch {
    return [newEntry];
  }
}

export const BOTMAKER_MAIN_BUTTONS: InlineBotButton[] = [
  { label: 'إنشاء بوت تواصل', action: 'new_contact' },
  { label: 'بوت إدارة ونشر في القنوات', action: 'new_channel' },
  { label: 'بوت ردود تلقائية ذكية', action: 'new_autoreply' },
  { label: 'بوت استطلاعات وتصويت', action: 'new_poll' },
  { label: 'بوتاتي وإعداداتها', action: 'my_bots' },
];

export interface BotMakerResponse {
  text: string;
  inlineButtons?: InlineBotButton[];
  nextSession: BotMakerSession;
  createdBot?: SGUser;
  openSettingsBotId?: string;
}

const DEFAULT_GRADIENTS: Record<CreatableBotKind, string> = {
  contact: 'from-emerald-500 to-teal-600',
  channel: 'from-[#007aff] to-indigo-600',
  autoreply: 'from-amber-500 to-orange-600',
  poll: 'from-violet-500 to-purple-600',
};

const DEFAULT_BIOS: Record<CreatableBotKind, string> = {
  contact: 'بوت تواصل — أرسل رسالتك وستصل مباشرة إلى صاحب البوت.',
  channel: 'بوت إدارة ونشر في القنوات مع أزرار تفاعلية.',
  autoreply: 'بوت ردود تلقائية ذكية على الكلمات المفتاحية والأوامر.',
  poll: 'بوت استطلاعات وتصويت تفاعلي للقنوات والمجموعات.',
};

export function processBotMakerInput(params: {
  input: string;
  action?: string;
  session: BotMakerSession;
  ownerId: string;
  existingUsernames: string[];
  ownerBots: SGUser[];
}): BotMakerResponse {
  const { input, action, session, ownerId, existingUsernames, ownerBots } = params;
  const trimmed = input.trim();
  const cmd = action || trimmed.toLowerCase();

  if (cmd.startsWith('manage_bot:')) {
    const botId = cmd.replace('manage_bot:', '');
    const target = ownerBots.find((b) => b.id === botId);
    if (target) {
      return {
        text: `فتح إعدادات البوت «${target.name}» (@${target.username}) — يمكنك تغيير صورته، اسمه، نبذته، الأوامر، الردود التلقائية، الأزرار، أو إيقافه وحذفه.`,
        inlineButtons: BOTMAKER_MAIN_BUTTONS,
        nextSession: { step: 'idle' },
        openSettingsBotId: botId,
      };
    }
  }

  if (cmd === '/start' || cmd === 'start' || cmd === '/cancel' || cmd === 'إلغاء') {
    return {
      text: 'أهلاً بك في صانع البوتات الرسمي لسومرگرام.\nاختر نوع البوت الذي تريد إنشاءه أو افتح إعدادات بوتاتك:',
      inlineButtons: BOTMAKER_MAIN_BUTTONS,
      nextSession: { step: 'idle' },
    };
  }

  if (cmd === 'my_bots' || cmd === '/mybots' || trimmed === 'بوتاتي' || trimmed === 'بوتاتي وإعداداتها') {
    if (ownerBots.length === 0) {
      return {
        text: 'ليس لديك أي بوتات بعد.\nاختر نوع البوت من القائمة أدناه لإنشاء أول بوت:',
        inlineButtons: BOTMAKER_MAIN_BUTTONS,
        nextSession: { step: 'idle' },
      };
    }
    const lines = ownerBots
      .map(
        (b, i) =>
          `${i + 1}. ${b.name} (@${b.username}) — ${BOT_KIND_LABELS[b.botKind || 'custom']}${
            b.botDisabled ? ' [متوقف]' : ''
          }`
      )
      .join('\n');
    const manageButtons: InlineBotButton[] = ownerBots.map((b) => ({
      label: `إعدادات: ${b.name} (@${b.username})`,
      action: `manage_bot:${b.id}`,
    }));
    manageButtons.push({ label: 'العودة للقائمة الرئيسية', action: '/start' });
    return {
      text: `بوتاتك (${ownerBots.length}):\n\n${lines}\n\nاضغط على أي بوت لفتح لوحة إعداداته الكاملة (الصورة، الاسم، الوصف، الأوامر، الأزرار، الحذف):`,
      inlineButtons: manageButtons,
      nextSession: { step: 'idle' },
    };
  }

  const startCreation = (kind: CreatableBotKind, desc: string): BotMakerResponse => ({
    text: `${desc}\n\nأرسل الآن الاسم الذي تريده للبوت:`,
    nextSession: { step: 'await_name', kind },
  });

  if (cmd === 'new_contact' || trimmed === 'إنشاء بوت تواصل') {
    return startCreation(
      'contact',
      'إنشاء بوت تواصل: يستقبل رسائل المستخدمين ويرسلها لك فوراً مع اسم المرسل وترد عليهم عبر البوت.'
    );
  }
  if (cmd === 'new_channel' || trimmed === 'بوت إدارة ونشر في القنوات') {
    return startCreation(
      'channel',
      'إنشاء بوت إدارة ونشر في القنوات: ينشر منشورات وأزراراً تفاعلية مباشرة في قنواتك.'
    );
  }
  if (cmd === 'new_autoreply' || trimmed === 'بوت ردود تلقائية ذكية') {
    return startCreation(
      'autoreply',
      'إنشاء بوت ردود تلقائية ذكية: يرد تلقائياً على الكلمات المفتاحية والأوامر التي تحددها.'
    );
  }
  if (cmd === 'new_poll' || trimmed === 'بوت استطلاعات وتصويت') {
    return startCreation(
      'poll',
      'إنشاء بوت استطلاعات وتصويت: ينشئ تصويتات حية في المحادثات والقنوات والمجموعات.'
    );
  }

  if (session.step === 'await_name') {
    if (trimmed.length < 2) {
      return {
        text: 'الاسم قصير جداً. أرسل اسماً واضحاً للبوت (حرفان على الأقل):',
        nextSession: session,
      };
    }
    return {
      text: `تم اختيار الاسم: ${trimmed}\n\nالآن أرسل يوزر البوت باللغة الإنجليزية (يجب أن ينتهي بـ bot، مثال: my_helper_bot):`,
      nextSession: { step: 'await_username', kind: session.kind || 'contact', draftName: trimmed },
    };
  }

  if (session.step === 'await_username') {
    const clean = trimmed.replace(/^@+/, '').toLowerCase();
    if (!/^[a-z][a-z0-9_]{2,28}bot$/.test(clean)) {
      return {
        text: 'اليوزر غير صالح.\nيجب أن يبدأ بحرف إنجليزي، ويحتوي على أحرف وأرقام و (_) فقط، وينتهي بـ bot (مثال: sumer_help_bot).',
        nextSession: session,
      };
    }
    if (existingUsernames.map((u) => u.toLowerCase()).includes(clean)) {
      return {
        text: `اليوزر @${clean} مستخدم بالفعل.\nاختر يوزراً آخر ينتهي بـ bot:`,
        nextSession: session,
      };
    }

    const kind: CreatableBotKind = session.kind || 'contact';
    const name = session.draftName || clean;
    const now = new Date().toISOString();
    const createdBot: SGUser = {
      id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      username: clean,
      bio: DEFAULT_BIOS[kind],
      botDescription: DEFAULT_BIOS[kind],
      avatarGradient: DEFAULT_GRADIENTS[kind],
      badge: 'none',
      role: 'user',
      isBanned: false,
      isOnline: true,
      lastSeen: now,
      createdAt: now,
      isBot: true,
      botKind: kind,
      botOwnerId: ownerId,
      botDisabled: false,
      botCommands: [
        { command: 'start', description: 'بدء المحادثة مع البوت', replyText: `أهلاً بك في ${name}!` },
      ],
      botButtons: [],
      botAutoReplies:
        kind === 'autoreply'
          ? [{ id: 'ar-1', keyword: 'مرحبا', reply: `أهلاً بك! معك ${name}.` }]
          : [],
    };

    return {
      text: `تم إنشاء «${name}» بنجاح!\nالنوع: ${BOT_KIND_LABELS[kind]}\nاليوزر: @${clean}\n\nيمكنك فتح إعداداته الآن لتغيير الصورة والنبذة والأوامر والأزرار:`,
      inlineButtons: [
        { label: `إعدادات: ${name}`, action: `manage_bot:${createdBot.id}` },
        ...BOTMAKER_MAIN_BUTTONS,
      ],
      nextSession: { step: 'idle' },
      createdBot,
    };
  }

  return {
    text: 'اختر من الأزرار أدناه أو أرسل /start لإدارة بوتاتك:',
    inlineButtons: BOTMAKER_MAIN_BUTTONS,
    nextSession: { step: 'idle' },
  };
}
