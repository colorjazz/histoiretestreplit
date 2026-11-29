import {
  Bell, CalendarDays, Check, ChevronDown, Dumbbell, HeartPulse, Home, MoreHorizontal, Music2, Sparkles, Trophy, UserRound, Users, X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { markAllRead, respondInvitation, setCurrentMember, useApp, useCurrentMember } from '@/lib/store';
import { navigate, useRoute } from '@/lib/router';
import { memberStats } from '@/lib/gamification';
import { cn } from '@/lib/utils';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { frCA } from 'date-fns/locale';
import { Avatar, Button } from './ui';
import { Flame } from './visuals';

const NAV = [
  { id: 'accueil', label: 'Accueil', icon: Home },
  { id: 'calendrier', label: 'Calendrier', icon: CalendarDays },
  { id: 'entrainements', label: 'Entraînements', icon: Dumbbell },
  { id: 'famille', label: 'Famille', icon: Users },
  { id: 'progres', label: 'Progrès et badges', icon: Trophy },
  { id: 'sante', label: 'Santé', icon: HeartPulse },
  { id: 'coach', label: 'Coach IA', icon: Sparkles },
  { id: 'musique', label: 'Musique', icon: Music2 },
];
const MOBILE_MAIN = ['accueil', 'calendrier', 'entrainements', 'famille'];

export function Shell({ children }: { children: ReactNode }) {
  const [page] = useRoute();
  const me = useCurrentMember();
  const state = useApp();
  const stats = useMemo(() => (me ? memberStats(state, me.id) : null), [state, me]);
  const [more, setMore] = useState(false);

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Barre latérale (bureau) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-bg px-4 py-5 lg:flex">
        <div className="flex items-center justify-between">
          <Brand />
          <NotificationBell />
        </div>
        <nav className="mt-8 flex flex-col gap-0.5">
          {NAV.map((n) => (
            <NavLink key={n.id} {...n} active={page === n.id} />
          ))}
        </nav>
        <div className="mt-auto">
          {stats && (
            <div className="mb-3 rounded-xl border border-line p-3">
              <div className="flex items-center gap-2 text-sm">
                <Flame size={18} live={stats.streak > 0} muted={stats.streak === 0} />
                <span className="font-semibold">{stats.streak}</span>
                <span className="text-muted">{stats.streak > 1 ? 'semaines de suite' : 'semaine de série'}</span>
              </div>
            </div>
          )}
          <ProfileSwitcher />
        </div>
      </aside>

      {/* En-tête (mobile) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
        <Brand compact />
        <div className="flex items-center gap-1">
          {stats && (
            <span className="mr-1 flex items-center gap-1 text-sm font-semibold">
              <Flame size={18} live={stats.streak > 0} muted={stats.streak === 0} />
              {stats.streak}
            </span>
          )}
          <NotificationBell />
          <ProfileSwitcher compact />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pt-8">{children}</main>

      {/* Navigation (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {NAV.filter((n) => MOBILE_MAIN.includes(n.id)).map((n) => (
          <button key={n.id} onClick={() => navigate(n.id)} className={cn('flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium', page === n.id ? 'text-accent' : 'text-muted')}>
            <n.icon size={20} />
            {n.label.split(' ')[0]}
          </button>
        ))}
        <button onClick={() => setMore(true)} className={cn('flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium', !MOBILE_MAIN.includes(page!) ? 'text-accent' : 'text-muted')}>
          <MoreHorizontal size={20} />
          Plus
        </button>
      </nav>
      {more && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setMore(false)}>
          <div className="rise absolute inset-x-3 bottom-20 rounded-2xl border border-line bg-surface p-2" onClick={(e) => e.stopPropagation()}>
            {NAV.filter((n) => !MOBILE_MAIN.includes(n.id)).concat([{ id: 'profil', label: 'Mon profil', icon: UserRound }]).map((n) => (
              <NavLink key={n.id} {...n} active={page === n.id} onClick={() => setMore(false)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <button onClick={() => navigate('accueil')} className="flex items-center gap-2.5">
      <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden>
        <rect width="64" height="64" rx="14" fill="#1d212a" />
        <path d="M14 40h8l5-16 7 22 6-14h10" fill="none" stroke="#f2a33a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-left leading-tight">
        <span className="block font-display text-[15px] font-bold tracking-tight">Cadence</span>
        {!compact && <span className="block text-[11px] text-muted">Entraînement en famille</span>}
      </span>
    </button>
  );
}

function NavLink({ id, label, icon: Icon, active, onClick }: { id: string; label: string; icon: typeof Home; active: boolean; onClick?: () => void }) {
  return (
    <button
      onClick={() => {
        navigate(id);
        onClick?.();
      }}
      className={cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors', active ? 'bg-surface-2 text-ink' : 'text-muted hover:text-ink')}
    >
      <Icon size={18} className={active ? 'text-accent' : ''} />
      {label}
    </button>
  );
}

function useClickOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open, close]);
  return ref;
}

export function ProfileSwitcher({ compact }: { compact?: boolean }) {
  const s = useApp();
  const me = useCurrentMember();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  if (!me) return null;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className={cn('flex items-center gap-2 rounded-xl', compact ? 'p-1' : 'w-full border border-line p-2 hover:border-faint')}>
        <Avatar member={me} size={compact ? 30 : 34} />
        {!compact && (
          <>
            <span className="flex-1 text-left">
              <span className="block text-sm font-medium">{me.name}</span>
              <span className="block text-[11px] text-muted">Changer de profil</span>
            </span>
            <ChevronDown size={16} className="text-muted" />
          </>
        )}
      </button>
      {open && (
        <div className={cn('rise absolute z-50 w-60 rounded-2xl border border-line bg-surface p-1.5 shadow-2xl', compact ? 'right-0 top-12' : 'bottom-14 left-0')}>
          <p className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wider text-faint">Qui s’entraîne?</p>
          {s.members.map((m) => {
            const pending = s.notifications.filter((n) => n.memberId === m.id && !n.read).length;
            return (
              <button key={m.id} onClick={() => { setCurrentMember(m.id); setOpen(false); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm hover:bg-surface-2">
                <Avatar member={m} size={28} />
                <span className="flex-1 text-left">{m.name}</span>
                {pending > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-ink">{pending}</span>}
                {m.id === me.id && <Check size={16} className="text-accent" />}
              </button>
            );
          })}
          <div className="my-1 h-px bg-line" />
          <button onClick={() => { navigate('profil'); setOpen(false); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-muted hover:bg-surface-2 hover:text-ink">
            <UserRound size={16} /> Profil et famille
          </button>
        </div>
      )}
    </div>
  );
}

export function NotificationBell() {
  const s = useApp();
  const me = useCurrentMember();
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  if (!me) return null;
  const mine = s.notifications.filter((n) => n.memberId === me.id).slice(0, 30);
  const unread = mine.filter((n) => !n.read).length;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative rounded-xl p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Notifications">
        <Bell size={19} />
        {unread > 0 && <span className="absolute right-1 top-1 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-4 text-accent-ink">{unread}</span>}
      </button>
      {open && (
        <div className="rise fixed inset-x-3 top-16 z-50 max-h-[70dvh] overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96 lg:left-0 lg:right-auto">
          <div className="flex items-center justify-between px-2 py-1.5">
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && (
              <button onClick={() => markAllRead(me.id)} className="text-xs text-muted hover:text-ink">
                Tout marquer comme lu
              </button>
            )}
          </div>
          {mine.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted">Rien de nouveau.</p>}
          {mine.map((n) => {
            const inv = n.invitationId ? s.invitations.find((i) => i.id === n.invitationId) : undefined;
            const from = inv ? s.members.find((m) => m.id === inv.fromId) : undefined;
            return (
              <div key={n.id} className={cn('rounded-xl px-2.5 py-2.5', !n.read && 'bg-surface-2')}>
                <div className="flex gap-2.5">
                  {from ? <Avatar member={from} size={30} /> : <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: n.read ? 'transparent' : 'var(--color-accent)' }} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted">{n.body}</p>
                    <p className="mt-1 text-[11px] text-faint">{formatDistanceToNow(parseISO(n.createdAt), { addSuffix: true, locale: frCA })}</p>
                    {inv?.status === 'en-attente' && (
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" variant="primary" onClick={() => respondInvitation(inv.id, true)}>
                          <Check size={14} /> Accepter
                        </Button>
                        <Button size="sm" onClick={() => respondInvitation(inv.id, false)}>
                          <X size={14} /> Décliner
                        </Button>
                      </div>
                    )}
                    {inv && inv.status !== 'en-attente' && <p className="mt-1 text-xs font-medium" style={{ color: inv.status === 'acceptee' ? 'var(--color-ok)' : 'var(--color-muted)' }}>{inv.status === 'acceptee' ? 'Acceptée' : 'Déclinée'}</p>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

