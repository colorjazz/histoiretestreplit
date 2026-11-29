import { Users } from 'lucide-react';
import { useState } from 'react';
import { buildDemo } from '@/lib/demo';
import { addMember, replaceState, setCurrentMember, useApp } from '@/lib/store';
import { Avatar, Button, Card } from '@/components/ui';
import { MemberForm } from '@/components/MemberForm';
import { Flame } from '@/components/visuals';

export function Onboarding() {
  const [creating, setCreating] = useState(false);
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-5 py-10">
      {!creating ? (
        <div className="rise">
          <svg width="44" height="44" viewBox="0 0 64 64" aria-hidden>
            <rect width="64" height="64" rx="14" fill="#1d212a" />
            <path d="M14 40h8l5-16 7 22 6-14h10" fill="none" stroke="#f2a33a" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h1 className="mt-6 font-display text-4xl font-semibold tracking-tight">Cadence</h1>
          <p className="mt-2 max-w-md text-lg text-muted">Un plan d’entraînement pour chacun, une progression partagée en famille. Conçu pour les machines d’Éconofitness.</p>
          <ul className="mt-8 space-y-3 text-sm text-muted">
            <li className="flex gap-3"><Flame size={18} /> Calendrier mensuel, séries hebdomadaires et badges à débloquer</li>
            <li className="flex gap-3"><Users size={18} className="text-info" /> Invitations à s’entraîner ensemble, aperçu de la progression de chacun</li>
          </ul>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button variant="primary" size="lg" onClick={() => setCreating(true)}>Créer ma famille</Button>
            <Button size="lg" onClick={() => replaceState(buildDemo())}>Explorer avec une famille de démonstration</Button>
          </div>
        </div>
      ) : (
        <Card className="rise p-6">
          <h2 className="font-display text-xl font-semibold">Ton profil</h2>
          <p className="mb-5 text-sm text-muted">Tu pourras ajouter les autres membres ensuite.</p>
          <MemberForm submitLabel="Générer mon programme" onSubmit={(m) => addMember(m)} />
        </Card>
      )}
    </div>
  );
}

export function WhoIsTraining() {
  const s = useApp();
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5">
      <h1 className="font-display text-3xl font-semibold tracking-tight">Qui s’entraîne?</h1>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {s.members.map((m) => (
          <button key={m.id} onClick={() => setCurrentMember(m.id)} className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-5 hover:border-faint">
            <Avatar member={m} size={56} />
            <span className="font-medium">{m.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
