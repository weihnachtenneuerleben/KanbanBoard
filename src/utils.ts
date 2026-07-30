// ponytail: Tag-Strip per Regex statt DOMParser — reicht für Suche/Preview/Zeichenzähler
// und läuft auch in Node (Vitest).
export function htmlToText(html: string | undefined | null): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

// Google-Drive-Share-Links (/file/d/<id>/view) sind nicht direkt abspielbar —
// ins Download-Direktformat umschreiben. Andere URLs unverändert zurückgeben.
export function driveDirectUrl(url: string): string {
  const match = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
  return match ? `https://drive.google.com/uc?export=download&id=${match[1]}` : url;
}

export function isAudioUrl(url: string): boolean {
  return /\.(mp3|wav|m4a|ogg|aac|flac)([?#]|$)/i.test(url);
}

export function isDriveUrl(url: string): boolean {
  return /drive\.google\.com\/file\/d\//.test(url);
}

// Medien-Links dürfen nur http(s) sein — javascript:-URLs in href/src wären
// Stored XSS für alle Teammitglieder.
export function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

// 'YYYY-MM-DD' als LOKALE Mitternacht parsen — new Date('YYYY-MM-DD') wäre
// UTC-Mitternacht und verschiebt das Datum in westlichen Zeitzonen um einen Tag.
export function parseLocalDate(value: string): Date {
  return new Date(value + 'T00:00:00');
}

// Farb-Presets für Task-Farben (Modals)
export const PRESET_COLORS = [
  '#ef4444',
  '#f59e0b',
  '#10b981',
  '#3b82f6',
  '#a855f7',
  '#ec4899',
  '#6b7280',
];

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(n => n.charAt(0))
    .join('')
    .toUpperCase()
    .slice(0, 2);
}
