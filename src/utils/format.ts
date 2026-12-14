export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return 'Scheduled';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function estimateDriveMinutes(km: number): number {
  return Math.max(2, Math.round((km / 22) * 60));
}

export const CITY_COORDINATES: Record<string, { lat: number; lng: number; label: string }> = {
  All: { lat: 12.9718, lng: 77.6412, label: 'Bengaluru · Indiranagar' },
  Bengaluru: { lat: 12.9718, lng: 77.6412, label: 'Bengaluru Central' },
  Mumbai: { lat: 19.063, lng: 72.848, label: 'Bandra & BKC, Mumbai' },
  'Delhi NCR': { lat: 28.563, lng: 77.153, label: 'Delhi NCR & CyberHub' },
};
