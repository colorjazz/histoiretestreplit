import { Bell, Download, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useState } from 'react';
import { GOAL_BY_ID, LEVEL_LABEL } from '@/data/goals';
import { buildDemo } from '@/lib/demo';
import { addMember, getState, removeMember, replaceState, resetAll, updateMember, useApp } from '@/lib/store';
import type { AppState, Member } from '@/lib/types';
import { Avatar, Button, Card, Modal, SectionTitle } from '@/components/ui';
import { MemberForm } from '@/components/MemberForm';

export function ProfilePage({ me }: { me: Member }) {
  const s = useApp();
  const [adding, setAdding] = useState(false);
  const [saved, setSaved] = useState(false);
  const [perm, setPerm] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');

  const exportData = () => {
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `cadence-famille-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  const importData = (file: File) => file.text().then((t) => replaceState(JSON.parse(t) as AppState));

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Profil et famille</h1>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-5">
          <SectionTitle title="Mon profil" sub="Changer l’objectif ou les jours replanifie les séances à venir." />
          <MemberForm
            key={me.id}
            initial={me}
            submitLabel={saved ? 'Enregistré' : 'Enregistrer'}
            onSubmit={(m) => {
              updateMember(me.id, m);
              setSaved(true);
              setTimeout(() => setSaved(false), 1500);
            }}
          />
        </Card>
        <div className="space-y-6">
          <Card className="p-5">
            <SectionTitle title="Membres de la famille" action={<Button size="sm" onClick={() => setAdding(true)}><Plus size={14} /> Ajouter</Button>} />
            <div className="divide-y divide-line">
              {s.members.map((m) => (
                <div key={m.id} className="flex items-center gap-3 py-2.5">
                  <Avatar member={m} size={32} />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{m.name}</p>
                    <p className="text-xs text-muted">{GOAL_BY_ID[m.goalId].short} · {LEVEL_LABEL[m.level]} · {m.daysPerWeek} j/sem.</p>
                  </div>
                  {m.id !== me.id && (
                    <button className="rounded p-1.5 text-faint hover:text-bad" onClick={() => confirm(`Retirer ${m.name} et toutes ses données?`) && removeMember(m.id)} aria-label={`Retirer ${m.name}`}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <SectionTitle title="Notifications" />
            <p className="text-sm text-muted">Reçois les invitations et les badges comme notifications de l’appareil.</p>
            <Button className="mt-3" disabled={perm !== 'default'} onClick={() => Notification.requestPermission().then(setPerm)}>
              <Bell size={15} /> {perm === 'granted' ? 'Activées' : perm === 'denied' ? 'Bloquées dans le navigateur' : perm === 'unsupported' ? 'Non supportées' : 'Activer'}
            </Button>
          </Card>
          <Card className="space-y-3 p-5">
            <SectionTitle title="Données" sub="Stockées sur cet appareil. Exporte-les pour les transférer." />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={exportData}><Download size={14} /> Exporter</Button>
              <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 text-xs font-medium hover:border-faint">
                <Upload size={14} /> Importer
                <input type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importData(e.target.files[0])} />
              </label>
              <Button size="sm" variant="ghost" onClick={() => confirm('Remplacer toutes les données par la famille de démonstration?') && replaceState(buildDemo())}><RotateCcw size={14} /> Démo</Button>
              <Button size="sm" variant="danger" onClick={() => confirm('Tout effacer? Cette action est irréversible.') && resetAll()}><Trash2 size={14} /> Tout effacer</Button>
            </div>
          </Card>
        </div>
      </div>
      <Modal open={adding} onClose={() => setAdding(false)} title="Ajouter un membre" wide>
        <MemberForm
          usedColors={s.members.map((m) => m.color)}
          submitLabel="Ajouter à la famille"
          onSubmit={(m) => {
            addMember(m);
            setAdding(false);
          }}
        />
      </Modal>
    </div>
  );
}
