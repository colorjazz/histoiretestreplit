import { CalendarClock, Check, ChevronRight, Play, Users } from 'lucide-react';
import { templateById, estimateMinutes } from '@/lib/program';
import { navigate } from '@/lib/router';
import { useApp } from '@/lib/store';
import type { Session } from '@/lib/types';
import { capitalize, cn, fmt, todayKey } from '@/lib/utils';
import { Avatar, AvatarStack, Button } from './ui';
import { ExerciseImage, Flame } from './visuals';

export function SessionRow({ session, showMember, onClick }: { session: Session; showMember?: boolean; onClick?: () => void }) {
  const s = useApp();
  const t = templateById(s, session.templateId);
  const member = s.members.find((m) => m.id === session.memberId);
  const done = session.status === 'complete';
  const missed = !done && session.date < todayKey();
  const group = session.groupId ? s.sessions.filter((x) => x.groupId === session.groupId && x.memberId !== session.memberId).map((x) => s.members.find((m) => m.id === x.memberId)!).filter(Boolean) : [];
  const partners = done ? session.partnerIds.map((id) => s.members.find((m) => m.id === id)!).filter(Boolean) : group;
  const pending = s.invitations.filter((i) => i.sessionId === session.id && i.status === 'en-attente');
  return (
    <button onClick={onClick ?? (() => navigate(`seance/${session.id}`))} className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-left transition-colors hover:border-faint">
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', done ? 'bg-accent/15' : missed ? 'bg-bad/10' : 'bg-surface-2')}>
        {done ? <Flame size={20} /> : missed ? <span className="text-[10px] font-semibold text-bad">MANQ.</span> : <CalendarClock size={17} className="text-muted" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          {showMember && member && <Avatar member={member} size={18} />}
          <span className="truncate text-sm font-medium">{t?.name ?? 'Entraînement'}</span>
        </span>
        <span className="block truncate text-xs text-muted">
          {capitalize(fmt(session.date, 'EEE d MMM'))}
          {session.time && ` · ${session.time}`}
          {t && ` · ${t.focus}`}
          {pending.length > 0 && ` · ${pending.length} invitation${pending.length > 1 ? 's' : ''} en attente`}
        </span>
      </span>
      {partners.length > 0 && (
        <span className="flex items-center gap-1.5 text-muted">
          <Users size={13} />
          <AvatarStack members={partners} size={22} />
        </span>
      )}
      <ChevronRight size={16} className="text-faint" />
    </button>
  );
}

export function TodayHero({ session }: { session?: Session }) {
  const s = useApp();
  if (!session)
    return (
      <div className="rounded-2xl border border-line bg-surface p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-faint">Aujourd’hui</p>
        <p className="mt-1 font-display text-xl font-semibold">Journée de récupération</p>
        <p className="mt-1 text-sm text-muted">Aucune séance prévue. Une marche de 20 minutes aide la récupération.</p>
        <Button className="mt-4" onClick={() => navigate('entrainements')}>Faire une séance quand même</Button>
      </div>
    );
  const t = templateById(s, session.templateId);
  const done = session.status === 'complete';
  const group = session.groupId ? s.sessions.filter((x) => x.groupId === session.groupId && x.memberId !== session.memberId) : [];
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="grid sm:grid-cols-[1.1fr_1fr]">
        <div className="p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-faint">Aujourd’hui{session.time ? ` · ${session.time}` : ''}</p>
          <p className="mt-1 font-display text-2xl font-semibold tracking-tight">{t?.name}</p>
          <p className="text-sm text-muted">
            {t?.focus} · {t?.items.length} exercices · environ {t ? estimateMinutes(t) : 0} min
          </p>
          {group.length > 0 && (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <AvatarStack members={group.map((g) => s.members.find((m) => m.id === g.memberId)!).filter(Boolean)} size={22} />
              Avec {group.map((g) => s.members.find((m) => m.id === g.memberId)?.name).join(', ')}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {done ? (
              <Button onClick={() => navigate(`seance/${session.id}`)}>
                <Check size={16} className="text-ok" /> Séance terminée · voir le résumé
              </Button>
            ) : (
              <Button variant="primary" size="lg" onClick={() => navigate(`seance/${session.id}`)}>
                <Play size={16} /> Commencer la séance
              </Button>
            )}
          </div>
        </div>
        <div className="hidden grid-cols-2 gap-px bg-line sm:grid">
          {t?.items.slice(0, 4).map((it) => (
            <ExerciseImage key={it.exerciseId} id={it.exerciseId} alt="" className="h-full max-h-36 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
