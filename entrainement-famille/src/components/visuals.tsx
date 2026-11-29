import {
  Activity, CalendarCheck, Crown, Dumbbell, Flame as FlameIcon, Footprints, Gem, Handshake, HeartPulse, House, Landmark, Lock,
  Mountain, NotebookPen, PencilRuler, Send, Sunrise, Users, Weight, type LucideIcon,
} from 'lucide-react';
import { useId, useState } from 'react';
import { exerciseImage } from '@/data/library';
import type { BadgeDef, BadgeTier } from '@/lib/gamification';
import { cn } from '@/lib/utils';

/** Flamme de série, dessinée en SVG (pas d'émoji). */
export function Flame({ size = 18, live, muted, className }: { size?: number; live?: boolean; muted?: boolean; className?: string }) {
  // Identifiant unique : un dégradé défini dans un SVG masqué (display:none) ne s'affiche pas ailleurs.
  const id = `fl-${useId().replace(/:/g, '')}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={cn(live && 'flame-live', className)} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={muted ? '#4b5160' : '#e2572b'} />
          <stop offset="0.6" stopColor={muted ? '#5d6372' : '#f2a33a'} />
          <stop offset="1" stopColor={muted ? '#6b7280' : '#ffd27a'} />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5c.6 3-1.2 4.6-2.6 6.3C8 10.4 6.5 12.2 6.5 15a5.5 5.5 0 0 0 11 0c0-2.3-1-4-2.1-5.2-.2 1.3-.8 2.3-1.8 2.8.3-3.4-.4-7.2-1.6-10.1Z"
        fill={`url(#${id})`}
      />
      {!muted && <path d="M12 21a2.6 2.6 0 0 1-2.6-2.6c0-1.6 1.4-2.5 2.2-3.7.5 1 1.8 1.8 2.6 2.7.3.4.4.7.4 1A2.6 2.6 0 0 1 12 21Z" fill="#fff3d6" opacity=".85" />}
    </svg>
  );
}

const BADGE_ICONS: Record<string, LucideIcon> = {
  footprints: Footprints, 'calendar-check': CalendarCheck, dumbbell: Dumbbell, landmark: Landmark, crown: Crown, flame: FlameIcon,
  users: Users, handshake: Handshake, house: House, send: Send, weight: Weight, mountain: Mountain, 'heart-pulse': HeartPulse,
  'pencil-ruler': PencilRuler, 'notebook-pen': NotebookPen, activity: Activity, sunrise: Sunrise, gem: Gem,
};

const TIER: Record<BadgeTier, [string, string]> = {
  bronze: ['#c98b5a', '#5a3a22'],
  argent: ['#c9d0db', '#4a515e'],
  or: ['#f2c14e', '#6b4f12'],
  platine: ['#9fe3dc', '#1f5752'],
};

export const TIER_LABEL: Record<BadgeTier, string> = { bronze: 'Bronze', argent: 'Argent', or: 'Or', platine: 'Platine' };

export function BadgeMedal({ badge, unlocked, size = 64 }: { badge: BadgeDef; unlocked: boolean; size?: number }) {
  const Icon = BADGE_ICONS[badge.icon] ?? Dumbbell;
  const [light, dark] = TIER[badge.tier];
  const gid = `b-${badge.id}-${useId().replace(/:/g, '')}`;
  return (
    <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" width={size} height={size} className="absolute inset-0">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={unlocked ? light : '#2a2f39'} />
            <stop offset="1" stopColor={unlocked ? dark : '#1a1d24'} />
          </linearGradient>
        </defs>
        <path d="M32 3 57 17.5v29L32 61 7 46.5v-29Z" fill={`url(#${gid})`} stroke={unlocked ? light : '#323845'} strokeWidth="1.5" />
        <path d="M32 9 52 20.5v23L32 55 12 43.5v-23Z" fill="none" stroke={unlocked ? 'rgba(255,255,255,.35)' : '#2b303a'} strokeWidth="1" />
      </svg>
      {unlocked ? (
        <Icon size={size * 0.36} className="relative" color="#fff" strokeWidth={2} />
      ) : (
        <Lock size={size * 0.28} className="relative text-faint" />
      )}
    </span>
  );
}

const FEELINGS = [
  { v: 1, label: 'Épuisé', color: '#e5696a' },
  { v: 2, label: 'Fatigué', color: '#e8904a' },
  { v: 3, label: 'Correct', color: '#e8c24a' },
  { v: 4, label: 'Bien', color: '#9fcf6a' },
  { v: 5, label: 'Excellent', color: '#6cc28a' },
];
export const feelingLabel = (v?: number) => FEELINGS.find((f) => f.v === v)?.label ?? '—';
export const feelingColor = (v?: number) => FEELINGS.find((f) => f.v === v)?.color ?? '#6b7280';

/** Échelle de ressenti en 5 niveaux, barres croissantes. */
export function FeelingScale({ value, onChange, labels = FEELINGS.map((f) => f.label) }: { value?: number; onChange: (v: number) => void; labels?: string[] }) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {FEELINGS.map((f, i) => {
        const active = value === f.v;
        return (
          <button
            key={f.v}
            type="button"
            onClick={() => onChange(f.v)}
            className={cn('flex flex-col items-center gap-2 rounded-xl border px-1 py-3 transition-colors', active ? 'border-transparent' : 'border-line hover:border-faint')}
            style={active ? { background: `color-mix(in oklab, ${f.color} 18%, transparent)`, borderColor: f.color } : undefined}
          >
            <span className="flex h-6 items-end gap-0.5">
              {[1, 2, 3, 4, 5].map((b) => (
                <span key={b} className="w-1 rounded-full" style={{ height: 4 + b * 4, background: b <= f.v ? (active ? f.color : '#6b7280') : '#2a2f39' }} />
              ))}
            </span>
            <span className={cn('text-[11px] font-medium', active ? 'text-ink' : 'text-muted')}>{labels[i]}</span>
          </button>
        );
      })}
    </div>
  );
}

export function ExerciseImage({ id, className, alt }: { id: string; className?: string; alt: string }) {
  const [err, setErr] = useState(false);
  if (err) return <div className={cn('flex items-center justify-center bg-surface-2 text-faint', className)}><Dumbbell size={28} /></div>;
  return <img src={exerciseImage(id)} alt={alt} loading="lazy" onError={() => setErr(true)} className={cn('bg-paper object-contain', className)} />;
}
