import { addWeeks, startOfWeek } from 'date-fns';
import { Loader2, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { analyzeProgress, localInsights, type Insight } from '@/lib/ai';
import { BADGES, memberStats, sessionVolume } from '@/lib/gamification';
import { useApp } from '@/lib/store';
import type { Member } from '@/lib/types';
import { dayKey, fmt } from '@/lib/utils';
import { Button, Card, ProgressBar, SectionTitle, Stat } from '@/components/ui';
import { BadgeMedal, Flame, TIER_LABEL } from '@/components/visuals';
import { InsightList } from '@/components/Insights';

const tip = { contentStyle: { background: '#1d212a', border: '1px solid #272c36', borderRadius: 12, fontSize: 12 }, labelStyle: { color: '#9ba2ae' }, cursor: { fill: '#1d212a' } };
const axis = { tick: { fill: '#6b7280', fontSize: 11 }, axisLine: false, tickLine: false };

export function ProgressPage({ me }: { me: Member }) {
  const s = useApp();
  const st = useMemo(() => memberStats(s, me.id), [s, me.id]);
  const unlocked = s.unlocked[me.id] ?? {};
  const [ai, setAi] = useState<Insight[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const weeks = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    return Array.from({ length: 12 }, (_, i) => {
      const w = addWeeks(start, i - 11);
      const a = dayKey(w);
      const b = dayKey(addWeeks(w, 1));
      const list = st.completed.filter((x) => x.date >= a && x.date < b);
      return { d: fmt(w, 'd MMM'), seances: list.length, volume: list.reduce((v, x) => v + sessionVolume(x), 0) };
    });
  }, [st]);

  const run = async () => {
    setLoading(true);
    setErr('');
    try {
      setAi(await analyzeProgress(s, me));
    } catch {
      setErr('Le coach IA est indisponible (clé Gemini manquante?). Voici l’analyse locale.');
      setAi(localInsights(s, me));
    } finally {
      setLoading(false);
    }
  };

  const sorted = [...BADGES].sort((a, b) => Number(!!unlocked[b.id]) - Number(!!unlocked[a.id]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Progrès et badges</h1>
        <p className="text-sm text-muted">Chaque séance rapporte de l’expérience. Les séances en famille et le ressenti noté en rapportent davantage.</p>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-faint">Niveau</p>
            <p className="font-display text-4xl font-semibold">{st.level}</p>
          </div>
          <p className="text-sm text-muted">{st.xp.toLocaleString('fr-CA')} / {st.levelCeil.toLocaleString('fr-CA')} XP</p>
        </div>
        <ProgressBar className="mt-3" value={st.xp - st.levelFloor} max={st.levelCeil - st.levelFloor} height={10} />
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Stat label="Série" value={<span className="flex items-center gap-1.5"><Flame size={22} live={st.streak > 0} muted={!st.streak} />{st.streak} sem.</span>} sub={`Record : ${st.bestStreak}`} />
          <Stat label="Séances" value={st.total} />
          <Stat label="Volume total" value={`${(st.volume / 1000).toFixed(1)}k lb`} />
          <Stat label="Cardio" value={`${st.cardioMinutes} min`} />
          <Stat label="En famille" value={st.partnerSessions} />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <SectionTitle title="Séances par semaine" sub={`Objectif : ${me.daysPerWeek}`} />
          <div className="h-48">
            <ResponsiveContainer>
              <BarChart data={weeks} margin={{ left: -28, right: 4, top: 8 }}>
                <CartesianGrid stroke="#272c36" vertical={false} />
                <XAxis dataKey="d" {...axis} interval={1} />
                <YAxis {...axis} allowDecimals={false} />
                <Tooltip {...tip} />
                <Bar dataKey="seances" name="Séances" fill="#f2a33a" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-4">
          <SectionTitle title="Volume par semaine" sub="Charge × répétitions, en lb" />
          <div className="h-48">
            <ResponsiveContainer>
              <BarChart data={weeks} margin={{ left: -8, right: 4, top: 8 }}>
                <CartesianGrid stroke="#272c36" vertical={false} />
                <XAxis dataKey="d" {...axis} interval={1} />
                <YAxis {...axis} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip {...tip} formatter={(v) => `${Number(v).toLocaleString('fr-CA')} lb`} />
                <Bar dataKey="volume" name="Volume" fill="#6aa9e5" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <section>
        <SectionTitle
          title="Analyse de progression IA"
          sub="Basée sur tes séances, ton ressenti et ton journal santé"
          action={<Button size="sm" variant="primary" onClick={run} disabled={loading}>{loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Analyser</Button>}
        />
        {err && <p className="mb-2 text-xs text-warn">{err}</p>}
        <InsightList items={ai ?? localInsights(s, me)} />
      </section>

      <section>
        <SectionTitle title="Badges" sub={`${Object.keys(unlocked).length} sur ${BADGES.length} débloqués`} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {sorted.map((b) => {
            const [cur, goal] = b.progress(st, s.members.length);
            const on = !!unlocked[b.id];
            return (
              <Card key={b.id} className="flex flex-col items-center p-4 text-center">
                <BadgeMedal badge={b} unlocked={on} size={64} />
                <p className="mt-3 text-sm font-semibold">{b.name}</p>
                <p className="mt-0.5 text-xs text-muted">{b.description}</p>
                <div className="mt-auto w-full pt-3">
                  {on ? (
                    <p className="text-[11px] text-faint">{TIER_LABEL[b.tier]} · {fmt(unlocked[b.id]!, 'd MMM yyyy')}</p>
                  ) : (
                    <>
                      <ProgressBar value={cur} max={goal} height={5} color="#6b7280" />
                      <p className="mt-1 text-[11px] text-faint">{Math.min(cur, goal).toLocaleString('fr-CA')} / {goal.toLocaleString('fr-CA')}</p>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
