import { CalendarPlus, Loader2, Save, Send, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EXERCISE_BY_ID } from '@/data/library';
import { askCoach, localInsights, suggestWorkout, type ChatMessage } from '@/lib/ai';
import { saveTemplate, useApp } from '@/lib/store';
import type { Member, WorkoutTemplate } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Button, Card, SectionTitle, inputCls } from '@/components/ui';
import { ExerciseImage } from '@/components/visuals';
import { InsightList } from '@/components/Insights';
import { PlanModal } from '@/components/PlanModals';

const PROMPTS = [
  'Que devrais-je prioriser cette semaine?',
  'Je n’ai que 30 minutes aujourd’hui, que faire?',
  'Comment progresser à la presse à cuisses?',
  'La machine est occupée, par quoi la remplacer?',
];

function Markdownish({ text }: { text: string }) {
  return (
    <div className="space-y-1.5">
      {text.split('\n').filter((l) => l.trim()).map((line, i) => {
        const bullet = /^\s*[-*•]\s+/.test(line) || /^\s*\d+\.\s+/.test(line);
        const clean = line.replace(/^\s*[-*•]\s+/, '').replace(/^#+\s*/, '');
        const parts = clean.split(/\*\*(.+?)\*\*/g);
        const content = parts.map((p, k) => (k % 2 ? <strong key={k} className="font-semibold text-ink">{p}</strong> : p));
        return bullet ? <p key={i} className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" /><span>{content}</span></p> : <p key={i}>{content}</p>;
      })}
    </div>
  );
}

export function CoachPage({ me }: { me: Member }) {
  const s = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [request, setRequest] = useState('');
  const [genBusy, setGenBusy] = useState(false);
  const [draft, setDraft] = useState<WorkoutTemplate | null>(null);
  const [saved, setSaved] = useState(false);
  const [plan, setPlan] = useState(false);
  const insights = useMemo(() => localInsights(s, me), [s, me]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, busy]);
  useEffect(() => { setMessages([]); setDraft(null); }, [me.id]);

  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    const next = [...messages, { role: 'user' as const, text: text.trim() }];
    setMessages(next);
    setInput('');
    setBusy(true);
    setError('');
    try {
      const reply = await askCoach(s, me, next);
      setMessages([...next, { role: 'model', text: reply }]);
    } catch {
      setError('Le coach IA ne répond pas. Vérifie que GEMINI_API_KEY est défini dans le fichier .env (voir le README).');
    } finally {
      setBusy(false);
    }
  };

  const generate = async () => {
    setGenBusy(true);
    setError('');
    setSaved(false);
    try {
      setDraft(await suggestWorkout(s, me, request));
    } catch {
      setError('Impossible de générer un entraînement pour le moment.');
    } finally {
      setGenBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Coach IA</h1>
        <p className="text-sm text-muted">Il connaît ton objectif, tes séances, ton ressenti et les machines d’Éconofitness.</p>
      </div>
      {error && <p className="rounded-xl border border-warn/30 bg-warn/10 p-3 text-sm text-warn">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="flex h-[560px] flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.length === 0 && (
              <div className="py-6 text-center">
                <Sparkles size={22} className="mx-auto text-accent" />
                <p className="mt-2 font-medium">Pose une question à ton coach</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {PROMPTS.map((p) => <button key={p} onClick={() => send(p)} className="rounded-full border border-line px-3 py-1.5 text-xs text-muted hover:border-faint hover:text-ink">{p}</button>)}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={cn('max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed', m.role === 'user' ? 'ml-auto bg-accent text-accent-ink' : 'bg-surface-2 text-muted')}>
                {m.role === 'user' ? m.text : <Markdownish text={m.text} />}
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-sm text-muted"><Loader2 size={14} className="animate-spin" /> Le coach réfléchit…</div>}
            <div ref={end} />
          </div>
          <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input className={inputCls} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Écris ta question…" />
            <Button type="submit" variant="primary" disabled={busy || !input.trim()} aria-label="Envoyer"><Send size={16} /></Button>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-3 p-4">
            <SectionTitle title="Générer un entraînement" sub="Créé par l’IA avec les machines du gym" />
            <textarea className={cn(inputCls, 'h-20 py-2')} value={request} onChange={(e) => setRequest(e.target.value)} placeholder="Ex. 40 minutes, fessiers et dos, sans Smith Machine" />
            <Button variant="primary" className="w-full" onClick={generate} disabled={genBusy}>
              {genBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} Générer
            </Button>
            {draft && (
              <div className="rise rounded-xl border border-line p-3">
                <p className="font-display font-semibold">{draft.name}</p>
                <p className="text-xs text-muted">{draft.focus} · {draft.description}</p>
                <div className="mt-2 divide-y divide-line">
                  {draft.items.map((it, i) => {
                    const ex = EXERCISE_BY_ID[it.exerciseId]!;
                    return (
                      <div key={i} className="flex items-center gap-2.5 py-1.5">
                        <ExerciseImage id={ex.id} alt="" className="h-8 w-14 rounded" />
                        <span className="flex-1 text-sm">{ex.name}{it.note && <span className="block text-[11px] text-faint">{it.note}</span>}</span>
                        <span className="text-xs text-muted">{ex.kind === 'cardio' ? it.reps : `${it.sets} × ${it.reps}`}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" className="flex-1" disabled={saved} onClick={() => { saveTemplate(draft); setSaved(true); }}><Save size={14} /> {saved ? 'Enregistré' : 'Enregistrer'}</Button>
                  <Button size="sm" className="flex-1" onClick={() => { if (!saved) { saveTemplate(draft); setSaved(true); } setPlan(true); }}><CalendarPlus size={14} /> Planifier</Button>
                </div>
              </div>
            )}
          </Card>
          <section>
            <SectionTitle title="Recommandations selon ton objectif" />
            <InsightList items={insights} compact />
          </section>
        </div>
      </div>
      {draft && <PlanModal me={me} open={plan} templateId={draft.id} onClose={() => setPlan(false)} />}
    </div>
  );
}
