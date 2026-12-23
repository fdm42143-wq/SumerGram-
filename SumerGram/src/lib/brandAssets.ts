// Exclusive SumerGram (سومرگرام) inline SVG brand assets — zero broken local imports across Vite / APK / WebView builds

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Ultra-clean Apple-style geometric "S" wave monogram emblem — deep sapphire blue (#007AFF -> #2AABEE) with subtle warm gold accent
export const APP_LOGO_SVG_DATA = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="sgSquircle" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0A84FF"/>
      <stop offset="52%" stop-color="#007AFF"/>
      <stop offset="100%" stop-color="#0C3E82"/>
    </linearGradient>
    <radialGradient id="sgSheen" cx="28%" cy="18%" r="65%">
      <stop offset="0%" stop-color="#80D8FF" stop-opacity="0.65"/>
      <stop offset="48%" stop-color="#2AABEE" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#003266" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sgWaveTop" x1="26" y1="22" x2="100" y2="74" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="68%" stop-color="#E6F5FF"/>
      <stop offset="100%" stop-color="#A8DEFF"/>
    </linearGradient>
    <linearGradient id="sgWaveBot" x1="28" y1="54" x2="102" y2="106" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#D6F0FF"/>
      <stop offset="100%" stop-color="#76C7FF"/>
    </linearGradient>
    <linearGradient id="sgGoldAccent" x1="42" y1="30" x2="90" y2="96" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFF1B8"/>
      <stop offset="48%" stop-color="#F5A623"/>
      <stop offset="100%" stop-color="#D97706"/>
    </linearGradient>
    <filter id="sgSoftShadow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#001D4A" flood-opacity="0.34"/>
    </filter>
  </defs>
  <rect width="128" height="128" rx="30" fill="url(#sgSquircle)"/>
  <rect width="128" height="128" rx="30" fill="url(#sgSheen)"/>
  <rect x="1.2" y="1.2" width="125.6" height="125.6" rx="28.8" fill="none" stroke="#FFFFFF" stroke-opacity="0.22" stroke-width="1.6"/>
  <!-- Sculpted Minimal Winged S-Wave Monogram -->
  <g filter="url(#sgSoftShadow)">
    <!-- Upper sweeping wing curve -->
    <path d="M88 30 C64 21, 31 28, 30 49 C29 66, 51 67, 67 70 C54 60, 46 53, 50 45 C54 37, 73 36, 94 42 Z" fill="url(#sgWaveTop)"/>
    <!-- Lower sweeping wing curve -->
    <path d="M40 98 C64 107, 97 100, 98 79 C99 62, 77 61, 61 58 C74 68, 82 75, 78 83 C74 91, 55 92, 34 86 Z" fill="url(#sgWaveBot)"/>
    <!-- Refined warm gold horizon ribbon -->
    <path d="M42 62 C55 57, 73 59, 86 66 C73 71, 55 69, 42 62 Z" fill="url(#sgGoldAccent)"/>
  </g>
</svg>
`.trim());

export const OFFICIAL_CHANNEL_AVATAR_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="sgOffGrad" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0A84FF"/>
      <stop offset="55%" stop-color="#007AFF"/>
      <stop offset="100%" stop-color="#0B3B7B"/>
    </linearGradient>
    <linearGradient id="sgOffGold" x1="36" y1="42" x2="92" y2="86" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFF1B8"/>
      <stop offset="50%" stop-color="#F5A623"/>
      <stop offset="100%" stop-color="#D97706"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="64" fill="url(#sgOffGrad)"/>
  <circle cx="64" cy="64" r="57" fill="none" stroke="#FFFFFF" stroke-opacity="0.24" stroke-width="1.8"/>
  <path d="M86 33 C64 25, 34 31, 33 50 C32 65, 52 66, 67 69 C55 60, 48 53, 51 46 C55 39, 72 38, 91 44 Z" fill="#FFFFFF"/>
  <path d="M42 95 C64 103, 94 97, 95 78 C96 63, 76 62, 61 59 C73 68, 80 75, 77 82 C73 89, 56 90, 37 84 Z" fill="#CDEAFF"/>
  <path d="M44 62 C56 58, 72 60, 84 66 C72 70, 56 68, 44 62 Z" fill="url(#sgOffGold)"/>
  <circle cx="97" cy="97" r="14" fill="#F5A623" stroke="#0C2D5E" stroke-width="4"/>
  <path d="M91 97l4 4 8-8" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
</svg>
`.trim());

export const BOTMAKER_AVATAR_SVG = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="bmBg" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2AABEE"/>
      <stop offset="100%" stop-color="#4F46E5"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="64" fill="url(#bmBg)"/>
  <line x1="64" y1="24" x2="64" y2="38" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
  <circle cx="64" cy="22" r="6" fill="#E0F2FE"/>
  <rect x="30" y="38" width="68" height="54" rx="18" fill="#fff" fill-opacity="0.96"/>
  <rect x="20" y="54" width="10" height="22" rx="5" fill="#E0F2FE"/>
  <rect x="98" y="54" width="10" height="22" rx="5" fill="#E0F2FE"/>
  <circle cx="49" cy="62" r="7" fill="#1E40AF"/>
  <circle cx="79" cy="62" r="7" fill="#1E40AF"/>
  <circle cx="51" cy="60" r="2.2" fill="#fff"/>
  <circle cx="81" cy="60" r="2.2" fill="#fff"/>
  <path d="M48 77c4 4 28 4 32 0" stroke="#1E40AF" stroke-width="4.5" stroke-linecap="round" fill="none"/>
</svg>
`.trim());

// Seamless subtle geometric Sumerian-inspired chat doodle tile SVG pattern
export const WALLPAPER_DARK_DOODLE_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
  <g fill="none" stroke="#FFFFFF" stroke-opacity="0.042" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M24 38c0-7 6-12 13-12h12c7 0 13 5 13 12v8c0 7-6 12-13 12H36l-10 8v-8c-1.5-2-2-4-2-6z"/>
    <polygon points="116,20 120,30 130,34 120,38 116,48 112,38 102,34 112,30"/>
    <rect x="176" y="34" width="26" height="8" rx="1.5"/>
    <rect x="181" y="26" width="16" height="8" rx="1.5"/>
    <circle cx="66" cy="116" r="14"/>
    <path d="M60 112h.01M72 112h.01M60 121c3 3 9 3 12 0"/>
    <path d="M148 104c-4-5-12-5-15 1-3 6 4 13 15 21 11-8 18-15 15-21-3-6-11-6-15-1z"/>
    <path d="M204 114a12 12 0 1 1-12-12"/>
    <rect x="24" y="176" width="26" height="18" rx="4"/>
    <path d="M24 181l13 8 13-8"/>
    <path d="M110 176v22a6 6 0 1 1-4-5.6V180l18-5v17a6 6 0 1 1-4-5.6"/>
    <circle cx="192" cy="186" r="13"/>
    <path d="M186 186l4 4 8-8"/>
  </g>
</svg>
`.trim());

export const WALLPAPER_LIGHT_DOODLE_URI = svgToDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
  <g fill="none" stroke="#0F172A" stroke-opacity="0.055" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <path d="M24 38c0-7 6-12 13-12h12c7 0 13 5 13 12v8c0 7-6 12-13 12H36l-10 8v-8c-1.5-2-2-4-2-6z"/>
    <polygon points="116,20 120,30 130,34 120,38 116,48 112,38 102,34 112,30"/>
    <rect x="176" y="34" width="26" height="8" rx="1.5"/>
    <rect x="181" y="26" width="16" height="8" rx="1.5"/>
    <circle cx="66" cy="116" r="14"/>
    <path d="M60 112h.01M72 112h.01M60 121c3 3 9 3 12 0"/>
    <path d="M148 104c-4-5-12-5-15 1-3 6 4 13 15 21 11-8 18-15 15-21-3-6-11-6-15-1z"/>
    <path d="M204 114a12 12 0 1 1-12-12"/>
    <rect x="24" y="176" width="26" height="18" rx="4"/>
    <path d="M24 181l13 8 13-8"/>
    <path d="M110 176v22a6 6 0 1 1-4-5.6V180l18-5v17a6 6 0 1 1-4-5.6"/>
    <circle cx="192" cy="186" r="13"/>
    <path d="M186 186l4 4 8-8"/>
  </g>
</svg>
`.trim());
