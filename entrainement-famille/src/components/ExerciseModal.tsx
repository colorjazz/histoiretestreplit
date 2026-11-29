import { CheckCircle2, Gem, XCircle } from 'lucide-react';
import { useMemo } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { EQUIPMENT_LABEL, EXERCISE_BY_ID, GROUP_LABEL } from '@/data/library';
import { useApp } from '@/lib/store';
import { fmt } from '@/lib/utils';
import { Modal } from './ui';
import { ExerciseImage } from './visuals';

export function ExerciseModal({ id, memberId, onClose }: { id: string | null; memberId?: string; onClose: () => void }) {
  const s = useApp();
  const ex = id ? EXERCISE_BY_ID[id] : undefined;
  const history = useMemo(() => {
    if (!id || !memberId) return [];
    return s.sessions
      .filter((x) => x.memberId === memberId && x.status === 'complete')
      .sort((a, b) => a.date.localeCompare(b.date))
      .flatMap((x) => (x.logs ?? []).filter((l) => l.exerciseId === id).map((l) => ({ date: x.date, top: Math.max(0, ...l.sets.filter((st) => st.done).map((st) => st.weight)), minutes: l.minutes ?? 0, sets: l.sets })))
      .filter((p) => p.top > 0 || p.minutes > 0);
  }, [s, id, memberId]);
  if (!ex) return null;
  const isCardio = ex.kind === 'cardio';
  return (
    <Modal open onClose={onClose} title={ex.name} wide>
      <ExerciseImage id={ex.id} alt={`${ex.name} : position de départ et d’arrivée`} className="aspect-video w-full rounded-2xl" />
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-muted">{GROUP_LABEL[ex.group]}</span>
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-muted">{EQUIPMENT_LABEL[ex.equipment]}</span>
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-muted">{ex.nameEn}</span>
        {ex.zone === 'platine' && <span className="flex items-center gap-1 rounded-full bg-[#9fe3dc]/15 px-2.5 py-1 text-[#9fe3dc]"><Gem size={12} /> Zone Platine</span>}
      </div>
      <p className="mt-3 text-sm text-muted">Muscles : {ex.muscles.join(', ')}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-faint">Exécution</p>
          <ul className="space-y-2">
            {ex.cues.map((c) => (
              <li key={c} className="flex gap-2 text-sm"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-ok" />{c}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-faint">Erreur fréquente</p>
          <p className="flex gap-2 text-sm"><XCircle size={16} className="mt-0.5 shrink-0 text-bad" />{ex.mistake}</p>
        </div>
      </div>
      {history.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-faint">Ma progression ({isCardio ? 'minutes' : 'charge max, lb'})</p>
          {history.length > 1 && (
            <div className="h-40">
              <ResponsiveContainer>
                <LineChart data={history.map((h) => ({ d: fmt(h.date, 'd MMM'), v: isCardio ? h.minutes : h.top }))} margin={{ left: -20, right: 8, top: 8 }}>
                  <XAxis dataKey="d" tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} axisLine={false} tickLine={false} domain={['dataMin - 10', 'dataMax + 10']} />
                  <Tooltip contentStyle={{ background: '#1d212a', border: '1px solid #272c36', borderRadius: 12, fontSize: 12 }} />
                  <Line type="monotone" dataKey="v" name={isCardio ? 'Minutes' : 'Charge'} stroke="#f2a33a" strokeWidth={2} dot={{ r: 3, fill: '#f2a33a' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-2 space-y-1 text-sm">
            {history.slice(-3).reverse().map((h, i) => (
              <p key={i} className="flex justify-between text-muted">
                <span>{fmt(h.date, 'd MMMM')}</span>
                <span className="text-ink">{isCardio ? `${h.minutes} min` : h.sets.filter((x) => x.done).map((x) => `${x.reps}×${x.weight}`).join('  ')}</span>
              </p>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
