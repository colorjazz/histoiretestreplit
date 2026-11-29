import { Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { memberProgram, templateById } from '@/lib/program';
import { inviteToSession, scheduleSession, useApp } from '@/lib/store';
import type { Member } from '@/lib/types';
import { todayKey } from '@/lib/utils';
import { Avatar, Button, Field, Modal, inputCls } from './ui';
import { cn } from '@/lib/utils';

function InvitePicker({ me, value, onChange, exclude = [] }: { me: Member; value: string[]; onChange: (v: string[]) => void; exclude?: string[] }) {
  const s = useApp();
  const others = s.members.filter((m) => m.id !== me.id && !exclude.includes(m.id));
  if (!others.length) return <p className="text-xs text-muted">Ajoute d’autres membres dans ton profil pour les inviter.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {others.map((m) => {
        const on = value.includes(m.id);
        return (
          <button
            type="button"
            key={m.id}
            onClick={() => onChange(on ? value.filter((x) => x !== m.id) : [...value, m.id])}
            className={cn('flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm', on ? 'border-accent bg-accent/10' : 'border-line text-muted')}
          >
            <Avatar member={m} size={24} /> {m.name}
          </button>
        );
      })}
    </div>
  );
}

export function PlanModal({ me, open, onClose, date, templateId, inviteIds }: { me: Member; open: boolean; onClose: () => void; date?: string; templateId?: string; inviteIds?: string[] }) {
  const s = useApp();
  const program = useMemo(() => memberProgram(me), [me]);
  const custom = s.templates.filter((t) => t.ownerId === me.id);
  const [d, setD] = useState(date ?? todayKey());
  const [time, setTime] = useState('');
  const [tpl, setTpl] = useState(templateId ?? program[0]?.id ?? '');
  const [invites, setInvites] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [prevKey, setPrevKey] = useState('');
  const key = `${open}-${date}-${templateId}-${inviteIds?.join()}`;
  if (key !== prevKey) {
    setPrevKey(key);
    setD(date ?? todayKey());
    if (templateId) setTpl(templateId);
    setInvites(inviteIds ?? []);
    setMessage('');
  }
  const t = templateById(s, tpl);
  return (
    <Modal open={open} onClose={onClose} title="Planifier un entraînement">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          scheduleSession({ memberId: me.id, date: d, time, templateId: tpl, inviteIds: invites, message: message.trim() || undefined });
          onClose();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <input type="date" className={inputCls} value={d} min={todayKey()} onChange={(e) => setD(e.target.value)} required />
          </Field>
          <Field label="Heure (facultatif)">
            <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <Field label="Entraînement">
          <select className={inputCls} value={tpl} onChange={(e) => setTpl(e.target.value)}>
            <optgroup label="Mon programme">
              {program.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.focus}</option>)}
            </optgroup>
            {custom.length > 0 && (
              <optgroup label="Mes entraînements">
                {custom.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </optgroup>
            )}
            {t && !program.some((p) => p.id === t.id) && !custom.some((p) => p.id === t.id) && <option value={t.id}>{t.name}</option>}
          </select>
        </Field>
        <Field label="Inviter des membres de la famille" hint="Ils recevront une notification qu’ils pourront accepter ou décliner.">
          <InvitePicker me={me} value={invites} onChange={setInvites} />
        </Field>
        {invites.length > 0 && (
          <Field label="Message (facultatif)">
            <input className={inputCls} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="On se rejoint au gym?" />
          </Field>
        )}
        <Button type="submit" variant="primary" size="lg" className="w-full">
          {invites.length ? <><Send size={16} /> Planifier et inviter</> : 'Planifier'}
        </Button>
      </form>
    </Modal>
  );
}

export function InviteModal({ me, sessionId, open, onClose }: { me: Member; sessionId: string; open: boolean; onClose: () => void }) {
  const s = useApp();
  const [invites, setInvites] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const already = s.invitations.filter((i) => i.sessionId === sessionId && i.status !== 'refusee').map((i) => i.toId);
  return (
    <Modal open={open} onClose={onClose} title="Inviter à cette séance">
      <div className="space-y-4">
        <InvitePicker me={me} value={invites} onChange={setInvites} exclude={already} />
        <Field label="Message (facultatif)">
          <input className={inputCls} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Tu viens avec moi?" />
        </Field>
        <Button
          variant="primary"
          className="w-full"
          disabled={!invites.length}
          onClick={() => {
            inviteToSession(sessionId, invites, message.trim() || undefined);
            setInvites([]);
            onClose();
          }}
        >
          <Send size={16} /> Envoyer l’invitation
        </Button>
      </div>
    </Modal>
  );
}
