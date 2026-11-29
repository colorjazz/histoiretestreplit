import { ExternalLink, Link2, Loader2, LogOut, Music2, Play, Plus, Podcast, Sparkles, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GOAL_BY_ID } from '@/data/goals';
import { suggestMusicQueries } from '@/lib/ai';
import { memberProgram, templateById } from '@/lib/program';
import {
  createPlaylist, embedUrl, isSpotifyConnected, myPlaylists, newEpisodes, parseSpotifyUrl, playContext, searchPlaylists, searchUrl,
  spotifyConfigured, spotifyLogin, spotifyLogout, spotifyMe, type SpEpisode, type SpPlaylist,
} from '@/lib/spotify';
import { addPlaylist, removePlaylist, useApp } from '@/lib/store';
import type { Member } from '@/lib/types';
import { fmt, todayKey } from '@/lib/utils';
import { Button, Card, Chip, Field, SectionTitle, inputCls } from '@/components/ui';

const ALL = 'Toutes les séances';

export function MusicPage({ me }: { me: Member }) {
  const s = useApp();
  const configured = spotifyConfigured();
  const [connected, setConnected] = useState(() => isSpotifyConnected(me.id));
  const [profile, setProfile] = useState<{ display_name: string; product: string } | null>(null);
  const [lists, setLists] = useState<SpPlaylist[]>([]);
  const [episodes, setEpisodes] = useState<SpEpisode[] | null>(null);
  const [results, setResults] = useState<SpPlaylist[]>([]);
  const [queries, setQueries] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const focuses = useMemo(() => [ALL, ...new Set(memberProgram(me).map((t) => t.focus)), ...s.templates.filter((t) => t.ownerId === me.id).map((t) => t.name)], [me, s.templates]);
  const [tag, setTag] = useState(ALL);
  const mine = s.playlists.filter((p) => p.memberId === me.id);
  const next = s.sessions.filter((x) => x.memberId === me.id && x.status === 'planifie' && x.date >= todayKey()).sort((a, b) => a.date.localeCompare(b.date))[0];
  const nextT = next ? templateById(s, next.templateId) : undefined;
  const goal = GOAL_BY_ID[me.goalId];

  useEffect(() => setConnected(isSpotifyConnected(me.id)), [me.id]);
  const nextFocus = nextT?.focus;
  const baseQueries = useMemo(
    () => [goal.musicQuery, nextFocus?.toLowerCase().includes('cardio') ? 'running 160 bpm' : `${nextFocus ?? 'gym'} workout`, 'balado motivation sport'],
    [goal.musicQuery, nextFocus],
  );
  useEffect(() => setQueries(baseQueries), [baseQueries]);

  const load = useCallback(async () => {
    if (!connected) return;
    setErr('');
    try {
      const [p, l] = await Promise.all([spotifyMe(me.id), myPlaylists(me.id)]);
      setProfile(p);
      setLists(l);
      setEpisodes(await newEpisodes(me.id));
    } catch (e) {
      setErr(`Spotify : ${(e as Error).message}. Reconnecte ton compte si le problème persiste.`);
    }
  }, [connected, me.id]);
  useEffect(() => { load(); }, [load]);

  const search = async (q: string) => {
    if (!connected) return window.open(searchUrl(q), '_blank');
    setBusy(q);
    try { setResults(await searchPlaylists(me.id, q)); } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
  };
  const aiIdeas = async () => {
    setBusy('ia');
    try { setQueries(await suggestMusicQueries(me, nextT?.focus ?? 'Corps complet')); } catch { setErr('Suggestions IA indisponibles (clé Gemini manquante?).'); } finally { setBusy(''); }
  };
  const link = (p: { name: string; id: string; url: string }, kind: 'playlist' | 'show' = 'playlist') =>
    addPlaylist({ memberId: me.id, name: p.name, url: p.url, spotifyId: p.id, kind, tag: kind === 'show' ? 'Balado' : tag });
  const addFromUrl = () => {
    const parsed = parseSpotifyUrl(url);
    if (!parsed) return setErr('Lien Spotify non reconnu. Copie le lien via Partager > Copier le lien.');
    addPlaylist({ memberId: me.id, name: label.trim() || (parsed.kind === 'show' ? 'Balado' : 'Liste d’entraînement'), url, spotifyId: parsed.id, kind: parsed.kind, tag: parsed.kind === 'show' || parsed.kind === 'episode' ? 'Balado' : tag });
    setUrl('');
    setLabel('');
    setErr('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Musique et balados</h1>
        <p className="text-sm text-muted">Associe des listes Spotify à tes séances : elles s’affichent pendant l’entraînement.</p>
      </div>
      {err && <p className="rounded-xl border border-warn/30 bg-warn/10 p-3 text-sm text-warn">{err}</p>}

      <Card className="flex flex-wrap items-center gap-4 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1db954]/15"><Music2 size={20} className="text-[#1db954]" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-medium">{connected ? `Spotify connecté${profile ? ` · ${profile.display_name}` : ''}` : 'Spotify'}</p>
          <p className="text-xs text-muted">
            {connected
              ? profile?.product === 'premium' ? 'Premium : tu peux lancer la lecture sur ton appareil actif.' : 'Lecture via le lecteur intégré.'
              : configured ? 'Connecte ton compte pour voir tes listes, créer des listes et suivre tes balados.' : 'Mode sans connexion : colle des liens Spotify ci-dessous. Pour la connexion complète, ajoute VITE_SPOTIFY_CLIENT_ID (voir le README).'}
          </p>
        </div>
        {configured && !connected && <Button variant="primary" onClick={() => spotifyLogin(me.id)}>Connecter Spotify</Button>}
        {connected && <Button variant="ghost" onClick={() => { spotifyLogout(me.id); setConnected(false); setProfile(null); setLists([]); setEpisodes(null); }}><LogOut size={15} /> Déconnecter</Button>}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <SectionTitle title="Mes listes d’entraînement" sub="Gérées dans l’app, associées à un type de séance" />
          <Card className="space-y-3 p-4">
            <Field label="Lien Spotify (liste, album ou balado)">
              <input className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://open.spotify.com/playlist/…" />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nom (facultatif)" />
              <select className={inputCls} value={tag} onChange={(e) => setTag(e.target.value)}>
                {focuses.map((f) => <option key={f}>{f}</option>)}
              </select>
            </div>
            <Button className="w-full" onClick={addFromUrl} disabled={!url.trim()}><Link2 size={15} /> Ajouter</Button>
          </Card>
          {mine.map((p) => (
            <Card key={p.id} className="overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted">{p.tag}</p>
                </div>
                {connected && profile?.product === 'premium' && <Button size="sm" variant="ghost" onClick={() => playContext(me.id, `spotify:${p.kind}:${p.spotifyId}`).catch(() => setErr('Ouvre Spotify sur un appareil pour lancer la lecture.'))}><Play size={14} /></Button>}
                <button className="rounded p-1.5 text-faint hover:text-bad" onClick={() => removePlaylist(p.id)} aria-label="Retirer"><Trash2 size={14} /></button>
              </div>
              <iframe title={p.name} src={embedUrl(p.kind, p.spotifyId)} className="h-[152px] w-full border-0" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
            </Card>
          ))}
          {connected && (
            <Card className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">Mes listes Spotify</p>
                <Button size="sm" variant="ghost" disabled={busy === 'create'} onClick={async () => {
                  setBusy('create');
                  try {
                    const pl = await createPlaylist(me.id, `Cadence · ${nextT?.focus ?? 'Entraînement'}`, `Liste d’entraînement ${goal.label.toLowerCase()}`);
                    setLists((l) => [pl, ...l]);
                  } catch (e) { setErr((e as Error).message); } finally { setBusy(''); }
                }}><Plus size={14} /> Créer une liste</Button>
              </div>
              <div className="max-h-72 divide-y divide-line overflow-y-auto">
                {lists.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 py-2">
                    {p.images?.[0] ? <img src={p.images[0].url} alt="" className="h-9 w-9 rounded" /> : <span className="h-9 w-9 rounded bg-surface-2" />}
                    <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                    <Button size="sm" variant="ghost" onClick={() => link({ name: p.name, id: p.id, url: p.external_urls.spotify })}>Associer</Button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </section>

        <section className="space-y-6">
          <div>
            <SectionTitle
              title="Suggestions pour t’entraîner"
              sub={nextT ? `Pour ta prochaine séance : ${nextT.name}` : `Selon ton objectif : ${goal.label}`}
              action={<Button size="sm" variant="ghost" onClick={aiIdeas} disabled={busy === 'ia'}>{busy === 'ia' ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} Idées IA</Button>}
            />
            <div className="flex flex-wrap gap-2">
              {queries.map((q) => (
                <Chip key={q} onClick={() => search(q)}>{busy === q ? <Loader2 size={12} className="animate-spin" /> : connected ? null : <ExternalLink size={12} />}{q}</Chip>
              ))}
            </div>
            {results.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {results.map((p) => (
                  <Card key={p.id} className="overflow-hidden">
                    {p.images?.[0] && <img src={p.images[0].url} alt="" className="aspect-square w-full object-cover" />}
                    <div className="p-2.5">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="truncate text-[11px] text-muted">{p.owner?.display_name} · {p.tracks?.total ?? '—'} titres</p>
                      <Button size="sm" className="mt-2 w-full" onClick={() => link({ name: p.name, id: p.id, url: p.external_urls.spotify })}><Plus size={13} /> Ajouter</Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
            {!connected && <p className="mt-2 text-xs text-faint">Sans connexion, les suggestions s’ouvrent dans Spotify. Copie ensuite le lien de la liste choisie et ajoute-la à gauche.</p>}
          </div>

          <div>
            <SectionTitle title="Nouveaux épisodes de tes balados" sub="Sortis dans les 14 derniers jours" />
            {connected ? (
              episodes === null ? <p className="text-sm text-muted"><Loader2 size={14} className="inline animate-spin" /> Chargement…</p> :
              episodes.length === 0 ? <p className="text-sm text-muted">Aucun nouvel épisode. Les balados que tu suis sur Spotify apparaîtront ici.</p> : (
                <Card className="divide-y divide-line">
                  {episodes.slice(0, 10).map((e) => (
                    <a key={e.id} href={e.external_urls.spotify} target="_blank" rel="noreferrer" className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                      {e.images?.[0] ? <img src={e.images[0].url} alt="" className="h-11 w-11 rounded-lg" /> : <Podcast size={18} />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{e.name}</span>
                        <span className="block text-xs text-muted">{e.show.name} · {fmt(e.release_date, 'd MMM')} · {Math.round(e.duration_ms / 60000)} min</span>
                      </span>
                      <ExternalLink size={14} className="text-faint" />
                    </a>
                  ))}
                </Card>
              )
            ) : (
              <Card className="p-4 text-sm text-muted">
                <p>Connecte Spotify pour recevoir les nouveaux épisodes des balados que tu suis. En attendant, colle le lien d’un balado à gauche : son lecteur affiche les derniers épisodes.</p>
              </Card>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
