import { useState } from 'react';
import { DAY_SHORT, GOALS, LEVEL_LABEL, MEMBER_COLORS } from '@/data/goals';
import type { GoalId, Level, Member } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Button, Chip, Field, inputCls } from './ui';

const DEFAULT_DAYS: Record<number, number[]> = { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6] };

export type MemberDraft = Omit<Member, 'id' | 'createdAt'>;

export function MemberForm({ initial, onSubmit, submitLabel, usedColors = [] }: { initial?: Partial<MemberDraft>; onSubmit: (m: MemberDraft) => void; submitLabel: string; usedColors?: string[] }) {
  const [m, setM] = useState<MemberDraft>({
    name: '',
    color: MEMBER_COLORS.find((c) => !usedColors.includes(c)) ?? MEMBER_COLORS[0]!,
    goalId: 'sante',
    level: 'debutant',
    daysPerWeek: 3,
    preferredDays: DEFAULT_DAYS[3]!,
    platine: false,
    shareWeight: false,
    ...initial,
  });
  const set = <K extends keyof MemberDraft>(k: K, v: MemberDraft[K]) => setM((p) => ({ ...p, [k]: v }));
  const toggleDay = (d: number) =>
    setM((p) => {
      const has = p.preferredDays.includes(d);
      const days = has ? p.preferredDays.filter((x) => x !== d) : [...p.preferredDays, d];
      return { ...p, preferredDays: days, daysPerWeek: Math.max(1, days.length) };
    });
  const valid = m.name.trim().length > 0 && m.preferredDays.length > 0;

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSubmit({ ...m, name: m.name.trim() });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <Field label="Prénom">
          <input className={inputCls} value={m.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex. Julie" autoFocus />
        </Field>
        <Field label="Couleur">
          <div className="flex h-10 items-center gap-1.5">
            {MEMBER_COLORS.map((c) => (
              <button type="button" key={c} onClick={() => set('color', c)} className={cn('h-6 w-6 rounded-full border-2', m.color === c ? 'border-ink' : 'border-transparent')} style={{ background: c }} aria-label={`Couleur ${c}`} />
            ))}
          </div>
        </Field>
      </div>

      <Field label="Objectif principal">
        <div className="grid gap-2 sm:grid-cols-2">
          {GOALS.map((g) => (
            <button
              type="button"
              key={g.id}
              onClick={() => set('goalId', g.id as GoalId)}
              className={cn('rounded-xl border p-3 text-left transition-colors', m.goalId === g.id ? 'border-accent bg-accent/10' : 'border-line hover:border-faint')}
            >
              <span className="block text-sm font-semibold">{g.label}</span>
              <span className="mt-0.5 block text-xs text-muted">{g.description}</span>
            </button>
          ))}
        </div>
      </Field>

      <Field label="Niveau">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(LEVEL_LABEL) as Level[]).map((l) => (
            <Chip key={l} active={m.level === l} onClick={() => set('level', l)}>
              {LEVEL_LABEL[l]}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label={`Jours d’entraînement (${m.preferredDays.length} par semaine)`} hint="Le programme est planifié automatiquement ces jours-là.">
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <Chip key={d} active={m.preferredDays.includes(d)} onClick={() => toggleDay(d)}>
              {DAY_SHORT[d]}
            </Chip>
          ))}
        </div>
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Toggle checked={m.platine} onChange={(v) => set('platine', v)} title="Abonnement Platine ou Extra" body="Ajoute la Zone Platine : cages à squat, soulevé de terre, haltères jusqu’à 100 lb." />
        <Toggle checked={m.shareWeight} onChange={(v) => set('shareWeight', v)} title="Partager mon poids" body="Sinon, la famille voit seulement ta progression en pourcentage." />
      </div>

      <Field label="Poids cible (lb, facultatif)">
        <input className={inputCls} type="number" inputMode="decimal" value={m.targetWeight ?? ''} onChange={(e) => set('targetWeight', e.target.value ? Number(e.target.value) : undefined)} />
      </Field>

      <Button type="submit" variant="primary" size="lg" className="w-full" disabled={!valid}>
        {submitLabel}
      </Button>
    </form>
  );
}

export function Toggle({ checked, onChange, title, body }: { checked: boolean; onChange: (v: boolean) => void; title: string; body?: string }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className={cn('flex items-start gap-3 rounded-xl border p-3 text-left', checked ? 'border-accent/60' : 'border-line')}>
      <span className={cn('mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors', checked ? 'bg-accent' : 'bg-surface-2')}>
        <span className={cn('h-4 w-4 rounded-full bg-white transition-transform', checked && 'translate-x-4')} />
      </span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        {body && <span className="block text-xs text-muted">{body}</span>}
      </span>
    </button>
  );
}
