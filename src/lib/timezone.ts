export const BOGOTA_TIMEZONE = 'America/Bogota';

export interface AvailableDay {
  isoDate: string;
  dayName: string;
  shortDate: string;
  fullLabel: string;
  isSaturday: boolean;
}

const WEEKDAY_NAMES: Record<number, { full: string; short: string }> = {
  0: { full: 'Domingo', short: 'Dom' },
  1: { full: 'Lunes', short: 'Lun' },
  2: { full: 'Martes', short: 'Mar' },
  3: { full: 'Miércoles', short: 'Mié' },
  4: { full: 'Jueves', short: 'Jue' },
  5: { full: 'Viernes', short: 'Vie' },
  6: { full: 'Sábado', short: 'Sáb' },
};

const MONTH_NAMES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const WEEKDAY_SLOTS = [
  '08:00 a.m.',
  '10:00 a.m.',
  '11:30 a.m.',
  '02:00 p.m.',
  '03:30 p.m.',
  '04:30 p.m.',
] as const;

const SATURDAY_SLOTS = [
  '08:00 a.m.',
  '09:30 a.m.',
  '11:00 a.m.',
  '12:00 p.m.',
] as const;

/**
 * Formatea un monto numérico en pesos colombianos ($190.400 COP).
 */
export function formatCOP(amount: number): string {
  const formatted = new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `$${formatted} COP`;
}

/**
 * Normaliza una placa colombiana en mayúsculas SIN espacios ("ABC123") para almacenar en Supabase.
 */
export function normalizePlateCompact(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Formatea una placa compacta ("ABC123") para mostrarla legible en UI ("ABC 123").
 */
export function formatPlateDisplay(raw: string): string {
  const compact = normalizePlateCompact(raw);
  if (/^[A-Z]{3}\d{3}$/.test(compact)) {
    return `${compact.slice(0, 3)} ${compact.slice(3)}`;
  }
  return compact;
}

/**
 * Normaliza un celular colombiano al formato internacional "+573001234567".
 */
export function normalizePhoneCO(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('57') && digits.length === 12) {
    return `+${digits}`;
  }
  if (digits.length === 10 && digits.startsWith('3')) {
    return `+57${digits}`;
  }
  return raw.trim();
}

/**
 * Extrae dígitos para enlace wa.me (sin "+", ej. "573001234567").
 */
export function toWhatsAppDigits(phone: string): string {
  const normalized = normalizePhoneCO(phone);
  return normalized.replace(/\D/g, '');
}

/**
 * Extrae únicamente dígitos de un número de teléfono y retorna los últimos 4.
 */
export function extractLast4Digits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.slice(-4);
}

function getBogotaDateParts(referenceDate: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
} {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: BOGOTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(referenceDate);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
  };
}

/**
 * Genera los próximos `count` días hábiles de atención (Lunes a Sábado) en America/Bogota.
 */
export function getAvailableBusinessDays(count = 4): AvailableDay[] {
  const { year, month, day, hour } = getBogotaDateParts();
  const startOffset = hour >= 16 ? 1 : 0;
  const cursor = new Date(Date.UTC(year, month - 1, day + startOffset));

  const days: AvailableDay[] = [];
  while (days.length < count) {
    const dayOfWeek = cursor.getUTCDay();
    if (dayOfWeek !== 0) {
      const y = cursor.getUTCFullYear();
      const m = cursor.getUTCMonth();
      const d = cursor.getUTCDate();
      const isoDate = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayMeta = WEEKDAY_NAMES[dayOfWeek];
      const shortDate = `${String(d).padStart(2, '0')} ${MONTH_NAMES[m]}`;

      days.push({
        isoDate,
        dayName: dayMeta.full,
        shortDate,
        fullLabel: `${dayMeta.short} ${shortDate}`,
        isSaturday: dayOfWeek === 6,
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return days;
}

export function formatIsoDateLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayMeta = WEEKDAY_NAMES[date.getUTCDay()];
  const monthLabel = MONTH_NAMES[m - 1] ?? '';
  return `${dayMeta?.short ?? ''} ${String(d).padStart(2, '0')} ${monthLabel}`.trim();
}

export function getSlotsTemplateForIsoDate(isoDate: string): readonly string[] {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const isSaturday = date.getUTCDay() === 6;
  return isSaturday ? SATURDAY_SLOTS : WEEKDAY_SLOTS;
}

export function isIsoDateSunday(isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCDay() === 0;
}

export function formatBogotaTimestamp(isoString?: string | null): string {
  const date = isoString ? new Date(isoString) : new Date();
  if (Number.isNaN(date.getTime())) return 'Reciente';

  const dateStr = new Intl.DateTimeFormat('es-CO', {
    timeZone: BOGOTA_TIMEZONE,
    day: '2-digit',
    month: 'short',
  }).format(date);

  const timeStr = new Intl.DateTimeFormat('es-CO', {
    timeZone: BOGOTA_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return `${dateStr} · ${timeStr}`;
}
