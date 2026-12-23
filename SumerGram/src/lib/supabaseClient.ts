import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  SGAppSettings,
  SGChat,
  SGMessage,
  SGReport,
  SGSticker,
  SGStory,
  SGUser,
  SupabaseConfig,
  VerificationBadge,
} from '../types/sumergram';

const SUPABASE_CONFIG_KEY = 'sumergram_supabase_config';

export function getSavedSupabaseConfig(): SupabaseConfig | null {
  const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (envUrl && envKey && envUrl.startsWith('http')) {
    return { url: envUrl.trim(), anonKey: envKey.trim() };
  }
  try {
    const raw = localStorage.getItem(SUPABASE_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabaseConfig;
    if (parsed?.url && parsed?.anonKey && parsed.url.startsWith('http')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSupabaseConfig(config: SupabaseConfig | null): void {
  if (!config) {
    localStorage.removeItem(SUPABASE_CONFIG_KEY);
    cachedClient = null;
    cachedKey = '';
    return;
  }
  localStorage.setItem(
    SUPABASE_CONFIG_KEY,
    JSON.stringify({ url: config.url.trim(), anonKey: config.anonKey.trim() })
  );
  cachedClient = null;
  cachedKey = '';
}

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSavedSupabaseConfig();
  if (!cfg) return null;
  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedKey === sig) return cachedClient;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { params: { eventsPerSecond: 15 } },
  });
  cachedKey = sig;
  return cachedClient;
}

export async function testSupabaseConnection(config: SupabaseConfig): Promise<{ ok: boolean; message: string }> {
  try {
    if (!config.url.startsWith('https://') && !config.url.startsWith('http://')) {
      return { ok: false, message: 'رابط المشروع يجب أن يبدأ بـ https://' };
    }
    const client = createClient(config.url.trim(), config.anonKey.trim(), {
      auth: { persistSession: false },
    });
    const { error } = await client.from('sg_app_settings').select('id').limit(1);
    if (error) {
      return {
        ok: false,
        message: error.message.includes('does not exist') || error.message.includes('schema cache')
          ? 'تم الاتصال بالمشروع لكن الجداول غير موجودة بعد — نفذ كود SQL داخل Supabase SQL Editor أولاً.'
          : `فشل الاتصال: ${error.message}`,
      };
    }
    return { ok: true, message: 'تم الاتصال بقاعدة بيانات Supabase بنجاح!' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'تعذر الاتصال بسوبربيس' };
  }
}

function mapUser(r: Record<string, unknown>): SGUser {
  return {
    id: String(r.id),
    name: String(r.name ?? ''),
    username: String(r.username ?? ''),
    bio: String(r.bio ?? ''),
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    avatarGradient: String(r.avatar_gradient ?? 'from-sky-500 to-blue-600'),
    badge: (r.badge as VerificationBadge) ?? 'none',
    role: (r.role as SGUser['role']) ?? 'user',
    isBanned: Boolean(r.is_banned),
    isOnline: Boolean(r.is_online),
    lastSeen: String(r.last_seen_at ?? r.last_seen ?? new Date().toISOString()),
    createdAt: String(r.created_at ?? new Date().toISOString()),
    starsBalance: typeof r.stars_balance === 'number' ? r.stars_balance : undefined,
  };
}

export async function uploadVideoToSupabaseStorage(
  file: File,
  folder: 'stories' | 'messages' = 'stories'
): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  try {
    const ext = file.name.split('.').pop()?.toLowerCase() || (file.type.includes('webm') ? 'webm' : file.type.includes('quicktime') ? 'mov' : 'mp4');
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const contentType = file.type || (ext === 'webm' ? 'video/webm' : ext === 'mov' ? 'video/quicktime' : 'video/mp4');
    const { error } = await sb.storage.from('sumergram-media').upload(path, file, {
      contentType,
      upsert: false,
      cacheControl: '3600',
    });
    if (error) return null;
    const { data } = sb.storage.from('sumergram-media').getPublicUrl(path);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

export async function uploadAudioToSupabaseStorage(
  blob: Blob,
  mimeType: string
): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  try {
    const ext = mimeType.includes('mp4')
      ? 'm4a'
      : mimeType.includes('ogg')
        ? 'ogg'
        : mimeType.includes('mpeg')
          ? 'mp3'
          : 'webm';
    const path = `voices/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb.storage.from('sumergram-media').upload(path, blob, {
      contentType: mimeType || 'audio/webm',
      upsert: false,
      cacheControl: '3600',
    });
    if (error) return null;
    const { data } = sb.storage.from('sumergram-media').getPublicUrl(path);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}

function mapChat(r: Record<string, unknown>): SGChat {
  return {
    id: String(r.id),
    type: (r.type as SGChat['type']) ?? 'group',
    title: String(r.title ?? ''),
    username: r.username ? String(r.username) : undefined,
    description: r.description ? String(r.description) : undefined,
    avatarUrl: r.avatar_url ? String(r.avatar_url) : undefined,
    avatarGradient: String(r.avatar_gradient ?? 'from-sky-500 to-blue-600'),
    badge: (r.badge as VerificationBadge) ?? 'none',
    ownerId: String(r.owner_id ?? 'system'),
    memberIds: Array.isArray(r.member_ids) ? (r.member_ids as string[]) : [],
    adminIds: Array.isArray(r.admin_ids) ? (r.admin_ids as string[]) : [],
    pinnedMessageId: r.pinned_message_id ? String(r.pinned_message_id) : null,
    lastMessageText: r.last_message_text ? String(r.last_message_text) : '',
    lastMessageAt: String(r.last_message_at ?? r.created_at ?? new Date().toISOString()),
    lastMessageSenderId: r.last_message_sender_id ? String(r.last_message_sender_id) : undefined,
    unreadCount: 0,
    createdAt: String(r.created_at ?? new Date().toISOString()),
  };
}

export function mapSupabaseMessage(r: Record<string, unknown>): SGMessage {
  const rawKind = (r.kind as SGMessage['kind']) ?? 'text';
  const rawText = String(r.text ?? '');
  let kind: SGMessage['kind'] = rawKind;
  let text = rawText;
  let fileName: string | undefined;
  let audioTitle: string | undefined;
  let audioArtist: string | undefined;
  let latitude: number | undefined;
  let longitude: number | undefined;

  if (rawKind === 'text' && rawText.startsWith('[SG_LOC:')) {
    const match = rawText.match(/^\[SG_LOC:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)\]\s*(.*)$/);
    if (match) {
      kind = 'location';
      latitude = Number(match[1]);
      longitude = Number(match[2]);
      text = match[3] || 'موقع مشترك';
    }
  } else if (rawKind === 'text' && rawText.startsWith('[SG_VID]') && r.media_url) {
    kind = 'video';
    text = rawText.replace(/^\[SG_VID\]\s*/, '');
  } else if ((rawKind === 'voice' || rawKind === 'text') && rawText.startsWith('[SG_AUD:') && r.media_url) {
    const endIdx = rawText.indexOf(']');
    if (endIdx > 8) {
      try {
        const meta = JSON.parse(rawText.slice(8, endIdx)) as { title?: string; artist?: string };
        kind = 'audio';
        audioTitle = meta.title || 'مقطع صوتي';
        audioArtist = meta.artist || '';
        text = rawText.slice(endIdx + 1).trim();
      } catch {
        // fallback as voice
      }
    }
  } else if (rawKind === 'text' && rawText.startsWith('📎 ') && r.media_url) {
    kind = 'file';
    fileName = rawText.slice(2).trim() || 'file';
    text = fileName;
  }

  return {
    id: String(r.id),
    chatId: String(r.chat_id),
    senderId: String(r.sender_id),
    senderName: String(r.sender_name ?? ''),
    senderBadge: (r.sender_badge as VerificationBadge) ?? 'none',
    kind,
    text,
    mediaUrl: r.media_url ? String(r.media_url) : undefined,
    fileName,
    audioTitle,
    audioArtist,
    latitude,
    longitude,
    stickerId: r.sticker_id ? String(r.sticker_id) : undefined,
    stickerEmoji: r.sticker_emoji ? String(r.sticker_emoji) : undefined,
    stickerLabel: r.sticker_label ? String(r.sticker_label) : undefined,
    voiceDuration: r.voice_duration ? Number(r.voice_duration) : undefined,
    replyToId: r.reply_to_id ? String(r.reply_to_id) : null,
    replyToSender: r.reply_to_sender ? String(r.reply_to_sender) : undefined,
    replyToText: r.reply_to_text ? String(r.reply_to_text) : undefined,
    forwardedFrom: r.forwarded_from ? String(r.forwarded_from) : undefined,
    reactions: Array.isArray(r.reactions) ? (r.reactions as SGMessage['reactions']) : [],
    readBy: Array.isArray(r.read_by) ? (r.read_by as string[]) : [],
    isEdited: Boolean(r.is_edited),
    isDeleted: Boolean(r.is_deleted),
    createdAt: String(r.created_at ?? new Date().toISOString()),
  };
}

export async function sbRegister(
  name: string,
  username: string,
  password: string,
  avatarGradient: string,
  claimDeveloper: boolean
): Promise<SGUser> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('لم يتم ربط Supabase بعد');
  const { data, error } = await sb.rpc('sg_register', {
    p_name: name,
    p_username: username,
    p_password: password,
    p_avatar_gradient: avatarGradient,
    p_claim_developer: claimDeveloper,
  });
  if (error) throw new Error(error.message);
  return mapUser(data as Record<string, unknown>);
}

export async function sbLogin(username: string, password: string): Promise<SGUser> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('لم يتم ربط Supabase بعد');
  const { data, error } = await sb.rpc('sg_login', {
    p_username: username,
    p_password: password,
  });
  if (error) throw new Error(error.message);
  return mapUser(data as Record<string, unknown>);
}

export async function sbFetchAllData(): Promise<{
  users: SGUser[];
  chats: SGChat[];
  messages: Record<string, SGMessage[]>;
  stickers: SGSticker[];
  stories: SGStory[];
  reports: SGReport[];
  settings: SGAppSettings;
}> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('لم يتم ربط Supabase بعد');

  const [usersRes, chatsRes, msgsRes, stkRes, storiesRes, reportsRes, settingsRes] = await Promise.all([
    sb.from('sg_users_public').select('*').order('created_at', { ascending: true }),
    sb.from('sg_chats').select('*').order('last_message_at', { ascending: false }),
    sb.from('sg_messages').select('*').order('created_at', { ascending: true }).limit(500),
    sb.from('sg_stickers').select('*').order('created_at', { ascending: true }),
    sb.from('sg_stories').select('*').gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }),
    sb.from('sg_reports').select('*').order('created_at', { ascending: false }),
    sb.from('sg_app_settings').select('*').eq('id', 1).maybeSingle(),
  ]);

  const messages: Record<string, SGMessage[]> = {};
  (msgsRes.data ?? []).forEach((row) => {
    const m = mapSupabaseMessage(row as Record<string, unknown>);
    if (!messages[m.chatId]) messages[m.chatId] = [];
    messages[m.chatId].push(m);
  });

  const s = settingsRes.data as Record<string, unknown> | null;
  return {
    users: (usersRes.data ?? []).map((u) => mapUser(u as Record<string, unknown>)),
    chats: (chatsRes.data ?? []).map((c) => mapChat(c as Record<string, unknown>)),
    messages,
    stickers: (stkRes.data ?? []).map((k: Record<string, unknown>) => ({
      id: String(k.id),
      packId: String(k.pack_id),
      packName: String(k.pack_name),
      emoji: String(k.emoji),
      label: String(k.label),
      imageUrl: k.image_url ? String(k.image_url) : undefined,
      bgColor: k.bg_color ? String(k.bg_color) : '#007aff',
    })),
    stories: (storiesRes.data ?? []).map((st: Record<string, unknown>) => {
      const rawText = String(st.text ?? '');
      const rawImg = st.image_url ? String(st.image_url) : undefined;
      const isVideoUrl =
        Boolean(st.video_url) ||
        rawText.startsWith('[SG_VID]') ||
        Boolean(rawImg && (rawImg.startsWith('data:video/') || /\.(mp4|webm|mov)(\?|$)/i.test(rawImg)));
      const cleanText = rawText.replace(/^\[SG_VID\]\s*/, '');
      return {
        id: String(st.id),
        userId: String(st.user_id),
        userName: String(st.user_name),
        userBadge: (st.user_badge as VerificationBadge) ?? 'none',
        avatarUrl: st.avatar_url ? String(st.avatar_url) : undefined,
        avatarGradient: String(st.avatar_gradient ?? 'from-sky-500 to-blue-600'),
        text: cleanText,
        caption: isVideoUrl ? cleanText || undefined : undefined,
        mediaType: isVideoUrl ? 'video' : rawImg ? 'image' : 'text',
        bgGradient: String(st.bg_gradient ?? 'from-sky-600 via-blue-700 to-indigo-800'),
        imageUrl: isVideoUrl ? undefined : rawImg,
        videoUrl: st.video_url ? String(st.video_url) : isVideoUrl ? rawImg : undefined,
        viewerIds: Array.isArray(st.viewer_ids) ? (st.viewer_ids as string[]) : [],
        createdAt: String(st.created_at),
        expiresAt: String(st.expires_at),
      };
    }),
    reports: (reportsRes.data ?? []).map((rp: Record<string, unknown>) => ({
      id: String(rp.id),
      reporterId: String(rp.reporter_id),
      reporterName: String(rp.reporter_name),
      targetType: (rp.target_type as SGReport['targetType']) ?? 'message',
      targetId: String(rp.target_id),
      reason: String(rp.reason),
      status: (rp.status as SGReport['status']) ?? 'open',
      createdAt: String(rp.created_at),
    })),
    settings: s
      ? {
          allowRegistration: Boolean(s.allow_registration),
          welcomeNotice: String(s.welcome_notice ?? 'أهلاً بكم في سومرگرام'),
          appName: String(s.app_name ?? 'سومرگرام'),
          maintenanceMode: Boolean(s.maintenance_mode),
        }
      : {
          allowRegistration: true,
          welcomeNotice: 'أهلاً بكم في سومرگرام',
          appName: 'سومرگرام',
          maintenanceMode: false,
        },
  };
}
