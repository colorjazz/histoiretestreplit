import { clsx, type ClassValue } from 'clsx';
import { format, parseISO } from 'date-fns';
import { frCA } from 'date-fns/locale';

export const cn = (...v: ClassValue[]) => clsx(v);
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const todayKey = () => format(new Date(), 'yyyy-MM-dd');
export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');
export const fmt = (d: string | Date, pattern: string) =>
  format(typeof d === 'string' ? parseISO(d) : d, pattern, { locale: frCA });
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
