import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, isSameMonth, startOfMonth, startOfWeek, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Send, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { templateById } from '@/lib/program';
import { deleteSession, moveSession, useApp } from '@/lib/store';
import type { Member, Session } from '@/lib/types';
import { capitalize, cn, dayKey, fmt, todayKey } from '@/lib/utils';
import { Avatar, Button, Card, Chip, Segmented, inputCls } from '@/components/ui';
import { Flame } from '@/components/visuals';
import { SessionRow } from '@/components/SessionCard';
import { InviteModal, PlanModal } from '@/components/PlanModals';
import { memberStats } from '@/lib/gamification';

export function CalendarPage({ me }: { me: Member }) {
  const s = useApp();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [scope, setScope] = useState<'moi' | 'famille'>('moi');
  const [hidden, setHidden] = useState<string[]>([]);
  const [selected, setSelected] = useState(todayKey());
  const [plan, setPlan] = useState(false);
  const today = todayKey();

  const days = useMemo(() => eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) }), [month]);
  const visible = s.sessions.filter((x) => (scope === 'moi' ? x.memberId === me.id : !hidden.includes(x.memberId)));
  const byDay = useMemo(() => {
    const map = new Map<string, Session[]>();
    visible.forEach((x) => map.set(x.date, [...(map.get(x.date) ?? []), x]));
    return map;
  }, [visible]);
  const memberOf = (id: string) => s.members.find((m) => m.id === id)!;
  const monthKey = fmt(month, 'yyyy-MM');
  const monthMine = s.sessions.filter((x) => x.memberId === me.id && x.date.startsWith(monthKey));
  const stats = memberStats(s, me.id);
  const daySessions = (byDay.get(selected) ?? []).sort((a, b) => (a.memberId === me.id ? -1 : 1) - (b.memberId === me.id ? -1 : 1));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Calendrier</h1>
          <p className="text-sm text-muted">Séances faites, à venir et invitations.</p>
        </div>
        <div className="flex items-center gap-2">
          <Segmented value={scope} onChange={setScope} options={[{ value: 'moi', label: 'Moi' }, { value: 'famille', label: 'Famille' }]} />
          <Button variant="primary" onClick={() => setPlan(true)}><Plus size={16} /> Planifier</Button>
        </div>
      </div>

      {scope === 'famille' && (
        <div className="flex flex-wrap gap-2">
          {s.members.map((m) => (
            <Chip key={m.id} active={!hidden.includes(m.id)} color={m.color} onClick={() => setHidden((h) => (h.includes(m.id) ? h.filter((x) => x !== m.id) : [...h, m.id]))}>
              {m.name}
            </Chip>
          ))}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card className="p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between">
            <button onClick={() => setMonth((m) => subMonths(m, 1))} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Mois précédent"><ChevronLeft size={18} /></button>
            <div className="text-center">
              <p className="font-display text-lg font-semibold">{capitalize(fmt(month, 'MMMM yyyy'))}</p>
              <button onClick={() => { setMonth(startOfMonth(new Date())); setSelected(today); }} className="text-xs text-muted hover:text-ink">Aujourd’hui</button>
            </div>
            <button onClick={() => setMonth((m) => addMonths(m, 1))} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Mois suivant"><ChevronRight size={18} /></button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wider text-faint">
            {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const key = dayKey(d);
              const list = byDay.get(key) ?? [];
              const inMonth = isSameMonth(d, month);
              const done = list.filter((x) => x.status === 'complete');
              const planned = list.filter((x) => x.status === 'planifie');
              const isToday = key === today;
              return (
                <button
                  key={key}
                  onClick={() => setSelected(key)}
                  className={cn(
                    'flex min-h-16 flex-col rounded-xl border p-1.5 text-left transition-colors sm:min-h-24 sm:p-2',
                    selected === key ? 'border-accent/70 bg-surface-2' : 'border-transparent hover:bg-surface-2',
                    done.length > 0 && selected !== key && 'bg-accent/[0.06]',
                    !inMonth && 'opacity-35',
                  )}
                >
                  <span className={cn('flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium', isToday && 'bg-accent text-accent-ink')}>{d.getDate()}</span>
                  <span className="mt-auto flex flex-wrap items-center gap-0.5">
                    {done.map((x) =>
                      scope === 'moi' ? (
                        <Flame key={x.id} size={24} />
                      ) : (
                        <span key={x.id} className="relative">
                          <Flame size={20} />
                          <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-1 ring-bg" style={{ background: memberOf(x.memberId)?.color }} />
                        </span>
                      ),
                    )}
                    {planned.map((x) => {
                      const missed = key < today;
                      const color = scope === 'moi' ? 'var(--color-muted)' : memberOf(x.memberId)?.color;
                      return (
                        <span
                          key={x.id}
                          className={cn('h-2 w-2 rounded-full', missed && 'opacity-50')}
                          style={missed ? { border: `1.5px solid ${color}` } : { background: color }}
                          title={templateById(s, x.templateId)?.name}
                        />
                      );
                    })}
                  </span>
                  {scope === 'moi' && planned[0] && key >= today && (
                    <span className="mt-1 hidden truncate text-[10px] text-muted sm:block">{templateById(s, planned[0].templateId)?.name}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-4 border-t border-line px-1 pt-3 text-xs text-muted">
            <span className="flex items-center gap-1.5"><Flame size={15} /> Complété</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-muted" /> Prévu</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full border-[1.5px] border-muted opacity-60" /> Manqué</span>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="grid grid-cols-3 gap-2 p-4 text-center">
            <div><p className="font-display text-xl font-semibold">{monthMine.filter((x) => x.status === 'complete').length}</p><p className="text-[11px] text-muted">faites ce mois</p></div>
            <div><p className="font-display text-xl font-semibold">{monthMine.filter((x) => x.status === 'planifie' && x.date >= today).length}</p><p className="text-[11px] text-muted">à venir</p></div>
            <div><p className="flex items-center justify-center gap-1 font-display text-xl font-semibold"><Flame size={18} muted={!stats.streak} />{stats.streak}</p><p className="text-[11px] text-muted">semaines de série</p></div>
          </Card>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="font-display font-semibold">{capitalize(fmt(selected, 'EEEE d MMMM'))}</p>
              {selected >= today && <Button size="sm" onClick={() => setPlan(true)}><Plus size={14} /> Ajouter</Button>}
            </div>
            <div className="space-y-2">
              {daySessions.length === 0 && <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">Rien de prévu ce jour-là.</p>}
              {daySessions.map((x) => (x.memberId === me.id ? <MySession key={x.id} me={me} session={x} /> : <SessionRow key={x.id} session={x} showMember onClick={() => {}} />))}
            </div>
          </div>
        </div>
      </div>
      <PlanModal me={me} open={plan} onClose={() => setPlan(false)} date={selected >= today ? selected : today} />
    </div>
  );
}

function MySession({ me, session }: { me: Member; session: Session }) {
  const [invite, setInvite] = useState(false);
  const [moving, setMoving] = useState(false);
  const s = useApp();
  const today = todayKey();
  const invs = s.invitations.filter((i) => i.sessionId === session.id);
  return (
    <div className="space-y-1.5">
      <SessionRow session={session} />
      {invs.length > 0 && (
        <div className="flex flex-wrap gap-2 px-1">
          {invs.map((i) => {
            const m = s.members.find((x) => x.id === i.toId);
            return (
              <span key={i.id} className="flex items-center gap-1.5 text-xs text-muted">
                <Avatar member={m} size={18} /> {m?.name} · <span style={{ color: i.status === 'acceptee' ? 'var(--color-ok)' : i.status === 'refusee' ? 'var(--color-bad)' : undefined }}>{i.status === 'en-attente' ? 'en attente' : i.status === 'acceptee' ? 'a accepté' : 'a décliné'}</span>
              </span>
            );
          })}
        </div>
      )}
      {session.status === 'planifie' && session.date >= today && (
        <div className="flex flex-wrap gap-1.5 px-1">
          <Button size="sm" variant="ghost" onClick={() => setInvite(true)}><Send size={13} /> Inviter</Button>
          {moving ? (
            <input type="date" className={cn(inputCls, 'h-8 w-40 text-xs')} min={today} defaultValue={session.date} onChange={(e) => { if (e.target.value) { moveSession(session.id, e.target.value); setMoving(false); } }} />
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setMoving(true)}>Déplacer</Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => deleteSession(session.id)}><Trash2 size={13} /> Retirer</Button>
        </div>
      )}
      <InviteModal me={me} sessionId={session.id} open={invite} onClose={() => setInvite(false)} />
    </div>
  );
}
