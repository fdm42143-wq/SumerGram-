import JSZip from 'jszip';
import { SUPABASE_SCHEMA_SQL } from './supabaseSchemaSql';

export async function downloadApkZipBundle(): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch('./api/export-apk-zip');
    if (res.ok && res.headers.get('content-type')?.includes('zip')) {
      const blob = await res.blob();
      triggerDownload(blob, 'SumerGram-HTML-to-APK.zip');
      return { ok: true, message: 'تم تحميل ملف SumerGram-HTML-to-APK.zip بنجاح!' };
    }
  } catch {
    // Fallback to client-side schema + guide bundle if running in offline static WebView
  }

  const zip = new JSZip();
  zip.file('supabase_schema.sql', SUPABASE_SCHEMA_SQL);
  zip.file(
    'README_HTML_TO_APK.txt',
    [
      'سومرگرام (SumerGram) — ملفات إعداد التطبيق وقاعدة البيانات',
      '1. نفّذ ملف supabase_schema.sql داخل Supabase SQL Editor.',
      '2. لتوليد ملف APK كامل استخدم مجلد dist/ بعد تشغيل npm run build.',
      '3. فعّل JavaScript و LocalStorage وصلاحية المايكروفون داخل تطبيق HTML to APK.',
    ].join('\n')
  );
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, 'SumerGram-Supabase-And-Guide.zip');
  return { ok: true, message: 'تم تحميل حزمة الإعداد والـ SQL بنجاح!' };
}

export function downloadSqlSchemaFile(): void {
  const blob = new Blob([SUPABASE_SCHEMA_SQL], { type: 'text/sql;charset=utf-8' });
  triggerDownload(blob, 'supabase_schema.sql');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
