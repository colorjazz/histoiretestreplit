import { AlertTriangle, Lightbulb, TrendingUp } from 'lucide-react';
import type { Insight } from '@/lib/ai';
import { cn } from '@/lib/utils';

const TONE = {
  positif: { icon: TrendingUp, color: 'var(--color-ok)' },
  attention: { icon: AlertTriangle, color: 'var(--color-warn)' },
  conseil: { icon: Lightbulb, color: 'var(--color-info)' },
};

export function InsightList({ items, compact }: { items: Insight[]; compact?: boolean }) {
  return (
    <div className={cn('grid gap-2', !compact && 'sm:grid-cols-2')}>
      {items.map((i, k) => {
        const t = TONE[i.tone] ?? TONE.conseil;
        return (
          <div key={k} className="flex gap-3 rounded-xl border border-line bg-surface p-3.5">
            <t.icon size={17} className="mt-0.5 shrink-0" style={{ color: t.color }} />
            <div>
              <p className="text-sm font-medium">{i.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{i.body}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
