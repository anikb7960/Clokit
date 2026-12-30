export const DELIVERY_PARTNER_NAME = 'Ekart';

const SEPARATOR = ' · ';

export function formatEkartTracking(awb: string, maxLen = 80): string {
  const cleanAwb = awb.trim().replace(/\s+/g, ' ');
  if (!cleanAwb) return '';
  return `${DELIVERY_PARTNER_NAME}${SEPARATOR}${cleanAwb}`.slice(0, maxLen);
}

export function parseEkartTracking(raw: string): {courier: string; awb: string} {
  const trimmed = (raw || '').trim();
  if (!trimmed) return {courier: '', awb: ''};

  const sepIdx = trimmed.indexOf(SEPARATOR);
  if (sepIdx > 0) {
    const rest = trimmed.slice(sepIdx + SEPARATOR.length).trim();
    if (rest) {
      return {courier: DELIVERY_PARTNER_NAME, awb: rest};
    }
  }

  return {courier: DELIVERY_PARTNER_NAME, awb: trimmed};
}

export function getEkartTrackUrl(awb: string): string | null {
  const cleanAwb = awb.trim();
  if (!cleanAwb || !/^[a-zA-Z0-9_-]{3,40}$/.test(cleanAwb)) return null;
  return `https://app.elite.ekartlogistics.in/track/${encodeURIComponent(cleanAwb)}`;
}
