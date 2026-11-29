import { subDays } from 'date-fns';
import { Send, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { GOAL_BY_ID, LEVEL_LABEL } from '@/data/goals';
import { BADGES, memberStats } from '@/lib/gamification';
import { templateById } from '@/lib/program';
import { navigate } from '@/lib/router';
import { useApp } from '@/lib/store';
import type { AppState, Member } from '@/lib/types';
import { capitalize, dayKey, fmt } from '@/lib/utils';
import { Avatar, AvatarStack, Button, Card, ProgressBar, SectionTitle } from '@/components/ui';
import { BadgeMedal, Flame, feelingColor, feelingLabel } from '@/components/visuals';
import { PlanModal } from '@/components/PlanModals';

function weightProgress(s: AppState, m: Member) {
  const w = s.health.filter((h) => h.memberId === m.id && h.weight);
  if (w.length < 2) return null;
  const first = w[0]!.weight!;
  const last = w.at(-1)!.weight!;
  const delta = Math.round((last - first) * 10) / 10;
  const pct = m.targetWeight && m.targetWeight !== first ? Math.max(0, Math.min(100, Math.round(((first - last) / (first - m.targetWeight)) * 100))) : null;
  return { delta, pct };
}

export function FamilyPage({ me }: { me: Member }) {
  const s = useApp();
  const [invite, setInvite] = useState<string | null>(null);
  const all = useMemo(() => s.members.map((m) => ({ m, st: memberStats(s, m.id) })), [s]);
  const since = dayKey(subDays(new Date(), 21));
  const feed = s.sessions.filter((x) => x.status === 'complete' && x.date >= since).sort((a, b) => (b.completedAt ?? b.date).localeCompare(a.completedAt ?? a.date)).slice(0, 14);
  const together = s.sessions.filter((x) => x.status === 'complete' && x.partnerIds.length > 0).length;
  const familyWeek = all.reduce((a, x) => a + x.st.weekDone, 0);
  const familyTarget = all.reduce((a, x) => a + x.st.weekTarget, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Famille</h1>
          <p className="text-sm text-muted">La progression de chacun, en un coup d’œil.</p>
        </div>
        <Button onClick={() => navigate('profil')}>Gérer les membres</Button>
      </div>

      <Card className="grid gap-4 p-5 sm:grid-cols-[1.5fr_1fr_1fr] sm:items-center">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-faint">Objectif familial de la semaine</p>
          <p className="mt-1 font-display text-2xl font-semibold">{familyWeek} <span className="text-base font-normal text-muted">/ {familyTarget} séances</span></p>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-surface-2">
            {all.map(({ m, st }) => <div key={m.id} style={{ width: `${(Math.min(st.weekDone, st.weekTarget) / Math.max(1, familyTarget)) * 100}%`, background: m.color }} />)}
          </div>
        </div>
        <div><p className="text-xs text-muted">Séances en commun</p><p className="flex items-center gap-2 font-display text-2xl font-semibold"><Users size={18} className="text-muted" />{Math.round(together / 2)}</p></div>
        <div><p className="text-xs text-muted">Plus longue série active</p><p className="flex items-center gap-2 font-display text-2xl font-semibold"><Flame size={22} />{Math.max(0, ...all.map((x) => x.st.streak))} sem.</p></div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {all.map(({ m, st }) => {
          const goal = GOAL_BY_ID[m.goalId];
          const unlocked = Object.entries(s.unlocked[m.id] ?? {}).sort((a, b) => b[1].localeCompare(a[1]));
          const wp = weightProgress(s, m);
          const last = st.lastSession;
          return (
            <Card key={m.id} className="p-5">
              <div className="flex items-start gap-3">
                <Avatar member={m} size={46} />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-semibold">{m.name}{m.id === me.id && <span className="text-sm font-normal text-muted"> (toi)</span>}</p>
                  <p className="text-xs text-muted">{goal.label} · {LEVEL_LABEL[m.level]}</p>
                </div>
                <div className="text-right">
                  <p className="flex items-center justify-end gap-1 font-display text-xl font-semibold"><Flame size={20} live={st.streak > 0} muted={st.streak === 0} />{st.streak}</p>
                  <p className="text-[11px] text-muted">record {st.bestStreak}</p>
                </div>
              </div>
              <div className="mt-4 space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-xs"><span className="text-muted">Semaine</span><span>{st.weekDone} / {st.weekTarget}</span></div>
                  <ProgressBar value={st.weekDone} max={st.weekTarget} color={m.color} />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs"><span className="text-muted">Niveau {st.level}</span><span>{st.xp.toLocaleString('fr-CA')} XP</span></div>
                  <ProgressBar value={st.xp - st.levelFloor} max={st.levelCeil - st.levelFloor} color="#9ba2ae" height={5} />
                </div>
                {wp && (m.shareWeight || m.id === me.id) && (
                  <p className="text-xs text-muted">Poids : <span className="text-ink">{wp.delta > 0 ? '+' : ''}{wp.delta} lb</span> depuis le début{wp.pct !== null && ` · ${wp.pct} % vers la cible`}</p>
                )}
                {wp && !m.shareWeight && m.id !== me.id && wp.pct !== null && <p className="text-xs text-muted">Progression vers sa cible : <span className="text-ink">{wp.pct} %</span></p>}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
                <div><p className="font-semibold">{st.total}</p><p className="text-[11px] text-muted">séances</p></div>
                <div><p className="font-semibold">{Math.round(st.volume / 1000)}k</p><p className="text-[11px] text-muted">lb soulevées</p></div>
                <div><p className="font-semibold">{unlocked.length}</p><p className="text-[11px] text-muted">badges</p></div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="flex gap-1.5">
                  {unlocked.slice(0, 4).map(([id]) => {
                    const b = BADGES.find((x) => x.id === id);
                    return b ? <span key={id} title={b.name}><BadgeMedal badge={b} unlocked size={30} /></span> : null;
                  })}
                </div>
                {m.id !== me.id && <Button size="sm" onClick={() => setInvite(m.id)}><Send size={13} /> Inviter</Button>}
              </div>
              {last && <p className="mt-3 text-xs text-muted">Dernière séance : {templateById(s, last.templateId)?.name} · {fmt(last.date, 'd MMM')}</p>}
            </Card>
          );
        })}
      </div>

      <section>
        <SectionTitle title="Activité récente" sub="Trois dernières semaines" />
        <Card className="divide-y divide-line">
          {feed.map((x) => {
            const m = s.members.find((y) => y.id === x.memberId);
            const partners = x.partnerIds.map((id) => s.members.find((y) => y.id === id)!).filter(Boolean);
            return (
              <button key={x.id} onClick={() => navigate(`seance/${x.id}`)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                <Avatar member={m} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm"><span className="font-medium">{m?.name}</span> <span className="text-muted">a terminé</span> {templateById(s, x.templateId)?.name}{partners.length > 0 && <span className="text-muted"> avec {partners.map((p) => p.name).join(', ')}</span>}</p>
                  <p className="text-xs text-muted">{capitalize(fmt(x.date, 'EEEE d MMM'))}{x.feelingAfter && <> · après : <span style={{ color: feelingColor(x.feelingAfter) }}>{feelingLabel(x.feelingAfter).toLowerCase()}</span></>}</p>
                </div>
                {partners.length > 0 && <AvatarStack members={partners} size={20} />}
                <Flame size={20} />
              </button>
            );
          })}
          {feed.length === 0 && <p className="p-6 text-center text-sm text-muted">Pas encore d’activité.</p>}
        </Card>
      </section>
      <PlanModal me={me} open={!!invite} inviteIds={invite ? [invite] : []} onClose={() => setInvite(null)} date={dayKey(new Date(Date.now() + 864e5))} />
    </div>
  );
}
