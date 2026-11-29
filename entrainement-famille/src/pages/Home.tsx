import { ArrowRight, Check, Scale, X } from 'lucide-react';
import { useMemo } from 'react';
import { localInsights } from '@/lib/ai';
import { BADGES, memberStats } from '@/lib/gamification';
import { navigate } from '@/lib/router';
import { respondInvitation, useApp } from '@/lib/store';
import { templateById } from '@/lib/program';
import type { Member } from '@/lib/types';
import { capitalize, fmt, todayKey } from '@/lib/utils';
import { Avatar, Button, Card, ProgressBar, SectionTitle } from '@/components/ui';
import { BadgeMedal, Flame } from '@/components/visuals';
import { SessionRow, TodayHero } from '@/components/SessionCard';
import { InsightList } from '@/components/Insights';

export function HomePage({ me }: { me: Member }) {
  const s = useApp();
  const stats = useMemo(() => memberStats(s, me.id), [s, me.id]);
  const today = todayKey();
  const mine = s.sessions.filter((x) => x.memberId === me.id).sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')));
  const todaySession = mine.find((x) => x.date === today && x.status === 'planifie') ?? mine.find((x) => x.date === today);
  const upcoming = mine.filter((x) => x.date > today && x.status === 'planifie').slice(0, 4);
  const invites = s.invitations.filter((i) => i.toId === me.id && i.status === 'en-attente');
  const unlocked = s.unlocked[me.id] ?? {};
  const nextBadge = BADGES.filter((b) => !unlocked[b.id])
    .map((b) => ({ b, p: b.progress(stats, s.members.length) }))
    .sort((a, b) => b.p[0] / b.p[1] - a.p[0] / a.p[1])[0];
  const insights = useMemo(() => localInsights(s, me).slice(0, 2), [s, me]);
  const loggedToday = s.health.some((h) => h.memberId === me.id && h.date === today);
  const hour = new Date().getHours();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted">{capitalize(fmt(new Date(), 'EEEE d MMMM'))}</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{hour < 12 ? 'Bon matin' : hour < 18 ? 'Bonjour' : 'Bonsoir'}, {me.name}</h1>
      </div>

      {invites.map((inv) => {
        const from = s.members.find((m) => m.id === inv.fromId);
        const t = templateById(s, inv.templateId);
        return (
          <Card key={inv.id} className="flex flex-col gap-3 border-accent/40 p-4 sm:flex-row sm:items-center">
            <Avatar member={from} size={40} />
            <div className="flex-1">
              <p className="text-sm font-semibold">{from?.name} t’invite à t’entraîner</p>
              <p className="text-sm text-muted">
                {t?.name} · {capitalize(fmt(inv.date, 'EEEE d MMMM'))}
                {inv.time && ` à ${inv.time}`}
              </p>
              {inv.message && <p className="mt-1 text-sm italic text-muted">« {inv.message} »</p>}
            </div>
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => respondInvitation(inv.id, true)}><Check size={16} /> Accepter</Button>
              <Button onClick={() => respondInvitation(inv.id, false)}><X size={16} /> Décliner</Button>
            </div>
          </Card>
        );
      })}

      <TodayHero session={todaySession} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-faint">Cette semaine</p>
            <span className="flex items-center gap-1 text-sm font-semibold"><Flame size={18} live={stats.streak > 0} muted={stats.streak === 0} />{stats.streak} sem.</span>
          </div>
          <p className="mt-2 font-display text-2xl font-semibold">{stats.weekDone} <span className="text-base font-normal text-muted">/ {stats.weekTarget} séances</span></p>
          <div className="mt-3 flex gap-1">
            {Array.from({ length: stats.weekTarget }, (_, i) => (
              <div key={i} className="h-2 flex-1 rounded-full" style={{ background: i < stats.weekDone ? 'var(--color-accent)' : 'var(--color-surface-2)' }} />
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">{stats.weekDone >= stats.weekTarget ? 'Objectif atteint. La série continue.' : `Encore ${stats.weekTarget - stats.weekDone} pour garder ta série.`}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-faint">Niveau {stats.level}</p>
          <p className="mt-2 font-display text-2xl font-semibold">{stats.xp.toLocaleString('fr-CA')} <span className="text-base font-normal text-muted">XP</span></p>
          <ProgressBar className="mt-3" value={stats.xp - stats.levelFloor} max={stats.levelCeil - stats.levelFloor} />
          <p className="mt-2 text-xs text-muted">{(stats.levelCeil - stats.xp).toLocaleString('fr-CA')} XP avant le niveau {stats.level + 1}</p>
        </Card>
        <Card className="cursor-pointer p-4 hover:border-faint" onClick={() => navigate('progres')}>
          <p className="text-xs font-medium uppercase tracking-wider text-faint">Prochain badge</p>
          {nextBadge ? (
            <div className="mt-2 flex items-center gap-3">
              <BadgeMedal badge={nextBadge.b} unlocked={false} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{nextBadge.b.name}</p>
                <ProgressBar className="mt-2" value={nextBadge.p[0]} max={nextBadge.p[1]} height={6} />
                <p className="mt-1 text-xs text-muted">{Math.min(nextBadge.p[0], nextBadge.p[1]).toLocaleString('fr-CA')} / {nextBadge.p[1].toLocaleString('fr-CA')}</p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">Tous les badges sont débloqués.</p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section>
          <SectionTitle title="À venir" action={<Button size="sm" variant="ghost" onClick={() => navigate('calendrier')}>Calendrier <ArrowRight size={14} /></Button>} />
          <div className="space-y-2">
            {upcoming.map((x) => <SessionRow key={x.id} session={x} />)}
            {upcoming.length === 0 && <p className="text-sm text-muted">Aucune séance planifiée.</p>}
          </div>
        </section>
        <section>
          <SectionTitle title="La famille cette semaine" action={<Button size="sm" variant="ghost" onClick={() => navigate('famille')}>Voir <ArrowRight size={14} /></Button>} />
          <Card className="divide-y divide-line">
            {s.members.map((m) => {
              const st = memberStats(s, m.id);
              return (
                <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar member={m} size={30} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{m.name}{m.id === me.id && <span className="text-muted"> (toi)</span>}</span>
                      <span className="flex items-center gap-1 text-xs text-muted"><Flame size={14} muted={st.streak === 0} />{st.streak}</span>
                    </div>
                    <ProgressBar className="mt-1.5" value={st.weekDone} max={st.weekTarget} color={m.color} height={5} />
                  </div>
                </div>
              );
            })}
          </Card>
        </section>
      </div>

      <section>
        <SectionTitle title="Recommandations" sub="Selon ton objectif et tes dernières séances" action={<Button size="sm" variant="ghost" onClick={() => navigate('coach')}>Coach IA <ArrowRight size={14} /></Button>} />
        <InsightList items={insights} />
        {!loggedToday && (
          <button onClick={() => navigate('sante')} className="mt-3 flex w-full items-center gap-3 rounded-xl border border-dashed border-line px-4 py-3 text-left text-sm text-muted hover:border-faint hover:text-ink">
            <Scale size={17} /> Ajouter ton entrée santé du jour (poids, sommeil, stress)
          </button>
        )}
      </section>
    </div>
  );
}
