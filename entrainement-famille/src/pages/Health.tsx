import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { deleteHealth, saveHealth, useApp } from '@/lib/store';
import type { HealthEntry, Member } from '@/lib/types';
import { cn, fmt, todayKey } from '@/lib/utils';
import { Button, Card, Field, SectionTitle, Stat, inputCls } from '@/components/ui';
import { FeelingScale } from '@/components/visuals';

const tip = { contentStyle: { background: '#1d212a', border: '1px solid #272c36', borderRadius: 12, fontSize: 12 }, labelStyle: { color: '#9ba2ae' } };
const axis = { tick: { fill: '#6b7280', fontSize: 11 }, axisLine: false, tickLine: false };

export function HealthPage({ me }: { me: Member }) {
  const s = useApp();
  const entries = s.health.filter((h) => h.memberId === me.id);
  const [date, setDate] = useState(todayKey());
  const existing = entries.find((h) => h.date === date);
  const [form, setForm] = useState<Partial<HealthEntry>>(existing ?? {});
  const [prevDate, setPrevDate] = useState(date);
  if (prevDate !== date) {
    setPrevDate(date);
    setForm(entries.find((h) => h.date === date) ?? {});
  }
  const num = (k: keyof HealthEntry) => ({
    value: (form[k] as number | undefined) ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value === '' ? undefined : Number(e.target.value) })),
  });

  const weights = entries.filter((h) => h.weight).map((h) => ({ d: fmt(h.date, 'd MMM'), poids: h.weight }));
  const sleep = entries.filter((h) => h.sleepHours).slice(-12).map((h) => ({ d: fmt(h.date, 'd MMM'), sommeil: h.sleepHours }));
  const feelings = useMemo(
    () => s.sessions.filter((x) => x.memberId === me.id && x.status === 'complete' && x.feelingBefore).sort((a, b) => a.date.localeCompare(b.date)).slice(-16).map((x) => ({ d: fmt(x.date, 'd MMM'), avant: x.feelingBefore, apres: x.feelingAfter })),
    [s.sessions, me.id],
  );
  const first = weights[0]?.poids;
  const last = weights.at(-1)?.poids;
  const lastHr = [...entries].reverse().find((h) => h.restingHr)?.restingHr;
  const avgSleep = sleep.length ? (sleep.reduce((a, b) => a + (b.sommeil ?? 0), 0) / sleep.length).toFixed(1) : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Santé</h1>
        <p className="text-sm text-muted">Ces données restent privées. La famille voit seulement ce que tu choisis de partager.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4"><Stat label="Poids actuel" value={last ? `${last} lb` : '—'} sub={me.targetWeight ? `Cible : ${me.targetWeight} lb` : undefined} /></Card>
        <Card className="p-4"><Stat label="Variation" value={first && last ? `${last - first > 0 ? '+' : ''}${(last - first).toFixed(1)} lb` : '—'} sub="depuis le début" /></Card>
        <Card className="p-4"><Stat label="Sommeil moyen" value={avgSleep ? `${avgSleep} h` : '—'} sub="12 dernières entrées" /></Card>
        <Card className="p-4"><Stat label="FC au repos" value={lastHr ? `${lastHr} bpm` : '—'} /></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card className="h-fit space-y-4 p-5">
          <SectionTitle title="Entrée santé" sub={existing ? 'Modifier l’entrée de cette date' : 'Ajouter une nouvelle entrée'} />
          <Field label="Date"><input type="date" className={inputCls} value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Poids (lb)"><input type="number" step="0.1" inputMode="decimal" className={inputCls} {...num('weight')} /></Field>
            <Field label="Sommeil (h)"><input type="number" step="0.5" inputMode="decimal" className={inputCls} {...num('sleepHours')} /></Field>
            <Field label="FC au repos (bpm)"><input type="number" inputMode="numeric" className={inputCls} {...num('restingHr')} /></Field>
            <Field label="Tension (sys / dia)">
              <div className="flex gap-1.5"><input type="number" className={inputCls} placeholder="120" {...num('systolic')} /><input type="number" className={inputCls} placeholder="80" {...num('diastolic')} /></div>
            </Field>
          </div>
          <Field label="Niveau de stress"><FeelingScale value={form.stress ? 6 - form.stress : undefined} onChange={(v) => setForm((f) => ({ ...f, stress: 6 - v }))} labels={['Très élevé', 'Élevé', 'Moyen', 'Bas', 'Très bas']} /></Field>
          <Field label="Courbatures"><FeelingScale value={form.soreness ? 6 - form.soreness : undefined} onChange={(v) => setForm((f) => ({ ...f, soreness: 6 - v }))} labels={['Fortes', 'Marquées', 'Modérées', 'Légères', 'Aucune']} /></Field>
          <Field label="Note"><input className={inputCls} value={form.note ?? ''} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} placeholder="Ex. genou sensible" /></Field>
          <Button variant="primary" className="w-full" onClick={() => saveHealth({ ...form, memberId: me.id, date })}>Enregistrer</Button>
        </Card>

        <div className="space-y-6">
          <Card className="p-4">
            <SectionTitle title="Poids" sub="En livres" />
            <div className="h-56">
              {weights.length > 1 ? (
                <ResponsiveContainer>
                  <LineChart data={weights} margin={{ left: -16, right: 8, top: 8 }}>
                    <CartesianGrid stroke="#272c36" vertical={false} />
                    <XAxis dataKey="d" {...axis} />
                    <YAxis {...axis} domain={['dataMin - 3', 'dataMax + 3']} />
                    <Tooltip {...tip} />
                    {me.targetWeight && <ReferenceLine y={me.targetWeight} stroke="#6cc28a" strokeDasharray="4 4" label={{ value: 'Cible', fill: '#6cc28a', fontSize: 11, position: 'insideTopRight' }} />}
                    <Line type="monotone" dataKey="poids" name="Poids" stroke="#f2a33a" strokeWidth={2} dot={{ r: 3, fill: '#f2a33a' }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : <p className="pt-16 text-center text-sm text-muted">Ajoute au moins deux pesées pour voir la courbe.</p>}
            </div>
          </Card>
          <Card className="p-4">
            <SectionTitle title="Ressenti avant et après l’entraînement" sub="1 = épuisé, 5 = excellent" />
            <div className="h-56">
              {feelings.length > 1 ? (
                <ResponsiveContainer>
                  <LineChart data={feelings} margin={{ left: -24, right: 8, top: 8 }}>
                    <CartesianGrid stroke="#272c36" vertical={false} />
                    <XAxis dataKey="d" {...axis} />
                    <YAxis {...axis} domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} />
                    <Tooltip {...tip} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line type="monotone" dataKey="avant" name="Avant" stroke="#6b7280" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="apres" name="Après" stroke="#6cc28a" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              ) : <p className="pt-16 text-center text-sm text-muted">Le ressenti noté pendant tes séances apparaîtra ici.</p>}
            </div>
          </Card>
          <Card className="p-4">
            <SectionTitle title="Sommeil" sub="Heures par nuit" />
            <div className="h-44">
              <ResponsiveContainer>
                <BarChart data={sleep} margin={{ left: -24, right: 8, top: 8 }}>
                  <XAxis dataKey="d" {...axis} />
                  <YAxis {...axis} domain={[0, 10]} />
                  <Tooltip {...tip} cursor={{ fill: '#1d212a' }} />
                  <ReferenceLine y={7} stroke="#6aa9e5" strokeDasharray="4 4" />
                  <Bar dataKey="sommeil" name="Sommeil" fill="#6aa9e5" radius={[4, 4, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-[11px] uppercase tracking-wider text-faint">
                <tr>{['Date', 'Poids', 'Sommeil', 'FC', 'Tension', 'Stress', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...entries].reverse().slice(0, 15).map((h) => (
                  <tr key={h.id} className={cn('cursor-pointer hover:bg-surface-2', h.date === date && 'bg-surface-2')} onClick={() => setDate(h.date)}>
                    <td className="px-4 py-2.5">{fmt(h.date, 'd MMM yyyy')}</td>
                    <td className="px-4 py-2.5">{h.weight ?? '—'}</td>
                    <td className="px-4 py-2.5">{h.sleepHours ? `${h.sleepHours} h` : '—'}</td>
                    <td className="px-4 py-2.5">{h.restingHr ?? '—'}</td>
                    <td className="px-4 py-2.5">{h.systolic ? `${h.systolic}/${h.diastolic ?? '—'}` : '—'}</td>
                    <td className="px-4 py-2.5">{h.stress ? `${h.stress}/5` : '—'}</td>
                    <td className="px-2"><button className="rounded p-1.5 text-faint hover:text-bad" onClick={(e) => { e.stopPropagation(); deleteHealth(h.id); }} aria-label="Supprimer"><Trash2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </div>
  );
}
