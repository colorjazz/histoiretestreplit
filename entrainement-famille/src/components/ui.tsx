import { X } from 'lucide-react';
import { cloneElement, isValidElement, useEffect, useId, type ButtonHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { cn, initials } from '@/lib/utils';
import type { Member } from '@/lib/types';

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-2xl border border-line bg-surface', className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionTitle({ title, action, sub }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-[15px] font-semibold tracking-tight text-ink">{title}</h2>
        {sub && <p className="text-xs text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' && 'h-8 px-3 text-xs',
        size === 'md' && 'h-10 px-4 text-sm',
        size === 'lg' && 'h-12 px-5 text-[15px]',
        variant === 'primary' && 'bg-accent text-accent-ink hover:brightness-110',
        variant === 'secondary' && 'border border-line bg-surface-2 text-ink hover:border-faint',
        variant === 'ghost' && 'text-muted hover:bg-surface-2 hover:text-ink',
        variant === 'danger' && 'border border-bad/40 text-bad hover:bg-bad/10',
        className,
      )}
      {...rest}
    />
  );
}

export function ProgressBar({ value, max = 1, color, className, height = 8 }: { value: number; max?: number; color?: string; className?: string; height?: number }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-surface-2', className)} style={{ height }}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: color ?? 'var(--color-accent)' }} />
    </div>
  );
}

export function Avatar({ member, size = 32, ring }: { member?: Pick<Member, 'name' | 'color'>; size?: number; ring?: boolean }) {
  if (!member) return null;
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', ring && 'ring-2 ring-bg')}
      style={{ width: size, height: size, background: `color-mix(in oklab, ${member.color} 22%, #161920)`, color: member.color, fontSize: size * 0.38, border: `1px solid color-mix(in oklab, ${member.color} 45%, transparent)` }}
      title={member.name}
    >
      {initials(member.name)}
    </span>
  );
}

export function AvatarStack({ members, size = 24 }: { members: Member[]; size?: number }) {
  return (
    <span className="flex -space-x-1.5">
      {members.map((m) => (
        <Avatar key={m.id} member={m} size={size} ring />
      ))}
    </span>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label={title}
        className={cn('rise max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 sm:rounded-3xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="font-display text-lg font-semibold tracking-tight">{title}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Fermer">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  const id = useId();
  // Un champ simple est relié à son libellé; un groupe de boutons devient un role="group".
  const single = isValidElement(children) && ['input', 'select', 'textarea'].includes(children.type as string);
  return (
    <div role={single ? undefined : 'group'} aria-labelledby={single ? undefined : id}>
      <span id={id} className="mb-1.5 block text-xs font-medium text-muted">{label}</span>
      {single ? cloneElement(children as ReactElement<{ 'aria-labelledby'?: string }>, { 'aria-labelledby': id }) : children}
      {hint && <span className="mt-1 block text-[11px] text-faint">{hint}</span>}
    </div>
  );
}

export const inputCls =
  'h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm text-ink outline-none placeholder:text-faint focus:border-accent/60';

export function Segmented<T extends string>({ value, options, onChange, className }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-xl border border-line bg-surface-2 p-0.5', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn('rounded-[10px] px-3 py-1.5 text-xs font-medium transition-colors', value === o.value ? 'bg-ink text-bg' : 'text-muted hover:text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children, color }: { active?: boolean; onClick?: () => void; children: ReactNode; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
        active ? 'border-transparent bg-ink text-bg' : 'border-line text-muted hover:text-ink',
      )}
      style={active && color ? { background: color, color: '#111' } : undefined}
    >
      {children}
    </button>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-medium uppercase tracking-wider text-faint">{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold tracking-tight">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function Empty({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-8 text-center">
      <p className="font-medium">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
