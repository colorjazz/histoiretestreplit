import { useEffect } from 'react';
import { Shell } from '@/components/Shell';
import { useRoute } from '@/lib/router';
import { useApp, useCurrentMember } from '@/lib/store';
import { handleSpotifyRedirect } from '@/lib/spotify';
import { Onboarding, WhoIsTraining } from '@/pages/Onboarding';
import { HomePage } from '@/pages/Home';
import { CalendarPage } from '@/pages/Calendar';
import { WorkoutsPage } from '@/pages/Workouts';
import { SessionPage } from '@/pages/SessionRun';
import { HealthPage } from '@/pages/Health';
import { FamilyPage } from '@/pages/Family';
import { ProgressPage } from '@/pages/Progress';
import { CoachPage } from '@/pages/Coach';
import { MusicPage } from '@/pages/Music';
import { ProfilePage } from '@/pages/Profile';

export default function App() {
  const s = useApp();
  const me = useCurrentMember();
  const [page, param] = useRoute();
  useEffect(() => {
    handleSpotifyRedirect().catch(() => undefined);
  }, []);

  if (s.members.length === 0) return <Onboarding />;
  if (!me) return <WhoIsTraining />;

  const content = (() => {
    switch (page) {
      case 'calendrier': return <CalendarPage me={me} />;
      case 'entrainements': return <WorkoutsPage me={me} />;
      case 'seance': return <SessionPage key={param} me={me} id={param ?? ''} />;
      case 'sante': return <HealthPage key={me.id} me={me} />;
      case 'famille': return <FamilyPage me={me} />;
      case 'progres': return <ProgressPage key={me.id} me={me} />;
      case 'coach': return <CoachPage me={me} />;
      case 'musique': return <MusicPage key={me.id} me={me} />;
      case 'profil': return <ProfilePage me={me} />;
      default: return <HomePage me={me} />;
    }
  })();
  return <Shell>{content}</Shell>;
}
