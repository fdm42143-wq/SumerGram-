// Fast client-side utilities: image compression, passcode SHA-256 hashing, accurate UTC Last Seen & strict 12-hour Arabic time formatting

export async function compressImageFile(file: File, maxDim = 1280, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(objectUrl);
        resolve(compressed);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('تعذر قراءة الصورة'));
      };
      reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
      reader.readAsDataURL(file);
    };
    img.src = objectUrl;
  });
}

export async function hashPasscode(pin: string): Promise<string> {
  const salted = `sumergram-lock-v1:${pin}`;
  if (window.crypto?.subtle) {
    const data = new TextEncoder().encode(salted);
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb-${(h >>> 0).toString(16)}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'ملف';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

/** Strict 12-hour Arabic format: e.g. "4:16 م" or "11:30 ص" (NEVER 24-hour) */
export function formatTime12h(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  let hours = d.getHours();
  const minutes = d.getMinutes();
  const period = hours >= 12 ? 'م' : 'ص';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes.toString().padStart(2, '0')} ${period}`;
}

/** 12-hour Arabic date & time format: e.g. "21 ديسمبر الساعة 8:45 م" */
export function formatDateTime12h(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const day = d.getDate();
  const month = ARABIC_MONTHS[d.getMonth()] || '';
  return `${day} ${month} الساعة ${formatTime12h(iso)}`;
}

/** Accurate UTC/server timestamp Last Seen calculation matching Telegram iOS */
export function formatLastSeenArabic(
  iso?: string,
  isOnline?: boolean,
  hideLastSeen?: boolean,
  nowMs: number = Date.now()
): string {
  const parsedMs = iso ? new Date(iso).getTime() : NaN;
  const hasValidTs = Number.isFinite(parsedMs);
  const diffMs = hasValidTs ? Math.max(0, nowMs - parsedMs) : Infinity;

  if (hideLastSeen) {
    if (!hasValidTs || diffMs < 3 * 24 * 60 * 60 * 1000) return 'آخر ظهور مؤخراً';
    if (diffMs < 7 * 24 * 60 * 60 * 1000) return 'آخر ظهور خلال أسبوع';
    return 'آخر ظهور خلال شهر';
  }

  // Online strictly if flag is true AND last heartbeat was within 45 seconds
  if (isOnline && (!hasValidTs || diffMs < 45 * 1000)) {
    return 'متصل';
  }

  if (!hasValidTs) return 'آخر ظهور منذ قليل';

  if (diffMs < 60 * 1000) {
    return 'آخر ظهور منذ قليل';
  }

  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 60) {
    if (diffMin === 1) return 'آخر ظهور قبل دقيقة';
    if (diffMin === 2) return 'آخر ظهور قبل دقيقتين';
    if (diffMin <= 10) return `آخر ظهور قبل ${diffMin} دقائق`;
    return `آخر ظهور قبل ${diffMin} دقيقة`;
  }

  const d = new Date(parsedMs);
  const now = new Date(nowMs);
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (isSameDay(d, now)) {
    return `آخر ظهور اليوم الساعة ${formatTime12h(iso)}`;
  }

  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (isSameDay(d, yest)) {
    return `آخر ظهور أمس الساعة ${formatTime12h(iso)}`;
  }

  return `آخر ظهور ${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} الساعة ${formatTime12h(iso)}`;
}

export function isUserCurrentlyOnline(iso?: string, isOnline?: boolean, nowMs: number = Date.now()): boolean {
  if (!isOnline) return false;
  if (!iso) return true;
  const parsedMs = new Date(iso).getTime();
  if (!Number.isFinite(parsedMs)) return true;
  return Math.max(0, nowMs - parsedMs) < 45 * 1000;
}

export function formatDateSeparator(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (isSameDay(d, now)) return 'اليوم';
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (isSameDay(d, yest)) return 'أمس';
  return `${d.getDate()} ${ARABIC_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function getInviteLink(chatId: string, username?: string, inviteCode?: string): string {
  if (username) {
    const clean = username.trim().replace(/^@+/, '').toLowerCase();
    return `sg.me/${clean}`;
  }
  return `sg.me/+${inviteCode || chatId}`;
}

export function formatCompactCount(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
}

function inferExtensionFromUrl(url: string, fallbackExt: string): string {
  if (url.startsWith('data:')) {
    const match = url.match(/^data:([^;,]+)/i);
    const mime = (match?.[1] || '').toLowerCase();
    if (mime.includes('png')) return 'png';
    if (mime.includes('webp')) return 'webp';
    if (mime.includes('gif')) return 'gif';
    if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
    if (mime.includes('mp4')) return 'mp4';
    if (mime.includes('webm')) return mime.startsWith('audio/') ? 'webm' : 'webm';
    if (mime.includes('ogg')) return 'ogg';
    if (mime.includes('mpeg') || mime.includes('mp3')) return 'mp3';
    if (mime.includes('wav')) return 'wav';
    if (mime.includes('m4a') || mime.includes('aac')) return 'm4a';
    if (mime.includes('pdf')) return 'pdf';
    return fallbackExt;
  }
  try {
    const pathname = new URL(url, window.location.origin).pathname;
    const extMatch = pathname.match(/\.([a-z0-9]{2,5})$/i);
    if (extMatch?.[1]) return extMatch[1].toLowerCase();
  } catch {
    // Ignore malformed URLs and fall back
  }
  return fallbackExt;
}

export function getSuggestedMediaFilename(
  kind: 'image' | 'video' | 'voice' | 'audio' | 'file' | string,
  originalName?: string,
  mediaUrl?: string,
  id?: string
): string {
  const cleanOriginal = (originalName || '').trim().replace(/[\\/:*?"<>|]+/g, '_');
  if (cleanOriginal && /\.[a-z0-9]{2,5}$/i.test(cleanOriginal)) {
    return cleanOriginal;
  }
  const fallbackExt =
    kind === 'image'
      ? 'jpg'
      : kind === 'video'
        ? 'mp4'
        : kind === 'voice'
          ? 'webm'
          : kind === 'audio'
            ? 'mp3'
            : 'bin';
  const ext = mediaUrl ? inferExtensionFromUrl(mediaUrl, fallbackExt) : fallbackExt;
  const suffix = (id || String(Date.now())).replace(/[^a-z0-9_-]/gi, '').slice(-8) || 'media';
  const prefix =
    cleanOriginal ||
    (kind === 'image'
      ? `sumergram-photo-${suffix}`
      : kind === 'video'
        ? `sumergram-video-${suffix}`
        : kind === 'voice'
          ? `sumergram-voice-${suffix}`
          : kind === 'audio'
            ? `sumergram-audio-${suffix}`
            : `sumergram-file-${suffix}`);
  return `${prefix}.${ext}`;
}

export async function saveMediaFile(url: string, fileName?: string): Promise<boolean> {
  if (!url || typeof document === 'undefined') return false;
  const safeName = (fileName || `sumergram-media.${inferExtensionFromUrl(url, 'bin')}`)
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_');

  const triggerDownload = (href: string, revokeAfter?: boolean) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = safeName;
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (revokeAfter) {
      window.setTimeout(() => URL.revokeObjectURL(href), 2000);
    }
  };

  try {
    if (url.startsWith('data:') || url.startsWith('blob:')) {
      triggerDownload(url, false);
      return true;
    }
    const response = await fetch(url);
    if (!response.ok) throw new Error('fetch failed');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    triggerDownload(objectUrl, true);
    return true;
  } catch {
    try {
      triggerDownload(url, false);
      return true;
    } catch {
      return false;
    }
  }
}
