/**
 * Intégration Spotify (Authorization Code + PKCE, sans serveur).
 * 1. Créer une app sur https://developer.spotify.com/dashboard
 * 2. Ajouter l'URL de l'app comme Redirect URI (ex. http://127.0.0.1:5173/)
 * 3. Mettre le Client ID dans VITE_SPOTIFY_CLIENT_ID
 * Chaque membre de la famille connecte son propre compte Spotify.
 */
const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID as string | undefined;
const SCOPES = [
  'playlist-read-private',
  'playlist-modify-private',
  'playlist-modify-public',
  'user-library-read',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-recently-played',
].join(' ');

interface Token {
  access_token: string;
  refresh_token: string;
  expires_at: number;
}

export const spotifyConfigured = () => Boolean(CLIENT_ID);
const redirectUri = () => window.location.origin + import.meta.env.BASE_URL;
const tokenKey = (memberId: string) => `cadence-spotify-${memberId}`;

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function spotifyLogin(memberId: string) {
  if (!CLIENT_ID) return;
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)).buffer);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  sessionStorage.setItem('spotify-verifier', verifier);
  sessionStorage.setItem('spotify-member', memberId);
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    response_type: 'code',
    redirect_uri: redirectUri(),
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
  });
  window.location.href = `https://accounts.spotify.com/authorize?${params}`;
}

async function tokenRequest(body: Record<string, string>): Promise<Token> {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID!, ...body }),
  });
  if (!res.ok) throw new Error('Connexion Spotify refusée');
  const t = await res.json();
  return { access_token: t.access_token, refresh_token: t.refresh_token ?? body.refresh_token, expires_at: Date.now() + (t.expires_in - 60) * 1000 };
}

/** À appeler au démarrage : termine la connexion si Spotify vient de rediriger. */
export async function handleSpotifyRedirect(): Promise<string | null> {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code');
  const memberId = sessionStorage.getItem('spotify-member');
  const verifier = sessionStorage.getItem('spotify-verifier');
  if (!code || !memberId || !verifier || !CLIENT_ID) return null;
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  window.history.replaceState({}, '', url.pathname + '#/musique');
  const token = await tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(), code_verifier: verifier });
  localStorage.setItem(tokenKey(memberId), JSON.stringify(token));
  sessionStorage.removeItem('spotify-verifier');
  return memberId;
}

export const isSpotifyConnected = (memberId: string) => Boolean(localStorage.getItem(tokenKey(memberId)));
export const spotifyLogout = (memberId: string) => localStorage.removeItem(tokenKey(memberId));

async function accessToken(memberId: string) {
  const raw = localStorage.getItem(tokenKey(memberId));
  if (!raw) throw new Error('Spotify non connecté');
  let t: Token = JSON.parse(raw);
  if (Date.now() > t.expires_at) {
    t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh_token });
    localStorage.setItem(tokenKey(memberId), JSON.stringify(t));
  }
  return t.access_token;
}

async function api<T>(memberId: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await accessToken(memberId)}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
  if (res.status === 204) return undefined as T;
  if (!res.ok) throw new Error(`Spotify ${res.status}`);
  return res.json();
}

export interface SpPlaylist {
  id: string;
  name: string;
  description?: string;
  images?: { url: string }[];
  owner?: { display_name?: string };
  tracks?: { total: number };
  external_urls: { spotify: string };
  uri: string;
}
export interface SpEpisode {
  id: string;
  name: string;
  release_date: string;
  duration_ms: number;
  external_urls: { spotify: string };
  images?: { url: string }[];
  show: { id: string; name: string };
}

export const spotifyMe = (m: string) => api<{ display_name: string; product: string }>(m, '/me');

export async function myPlaylists(m: string) {
  const r = await api<{ items: SpPlaylist[] }>(m, '/me/playlists?limit=50');
  return r.items.filter(Boolean);
}

export async function searchPlaylists(m: string, q: string) {
  const r = await api<{ playlists: { items: (SpPlaylist | null)[] } }>(m, `/search?type=playlist&limit=8&q=${encodeURIComponent(q)}`);
  return r.playlists.items.filter((p): p is SpPlaylist => Boolean(p));
}

export async function createPlaylist(m: string, name: string, description: string) {
  return api<SpPlaylist>(m, '/me/playlists', { method: 'POST', body: JSON.stringify({ name, description, public: false }) });
}

/** Nouveaux épisodes (14 derniers jours) des balados suivis. */
export async function newEpisodes(m: string, days = 14): Promise<SpEpisode[]> {
  const shows = await api<{ items: { show: { id: string; name: string } }[] }>(m, '/me/shows?limit=20');
  const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
  const lists = await Promise.all(
    shows.items.map(async ({ show }) => {
      const r = await api<{ items: (Omit<SpEpisode, 'show'> | null)[] }>(m, `/shows/${show.id}/episodes?limit=3`);
      return r.items.filter((e): e is Omit<SpEpisode, 'show'> => Boolean(e) && e!.release_date >= since).map((e) => ({ ...e, show }));
    }),
  );
  return lists.flat().sort((a, b) => b.release_date.localeCompare(a.release_date));
}

export async function playContext(m: string, uri: string) {
  await api(m, '/me/player/play', { method: 'PUT', body: JSON.stringify(uri.includes(':episode:') || uri.includes(':track:') ? { uris: [uri] } : { context_uri: uri }) });
}

export function parseSpotifyUrl(input: string): { kind: 'playlist' | 'album' | 'show' | 'episode' | 'track'; id: string } | null {
  const m = /(playlist|album|show|episode|track)[/:]([A-Za-z0-9]{10,})/.exec(input.trim());
  return m ? { kind: m[1] as 'playlist', id: m[2]! } : null;
}

export const embedUrl = (kind: string, id: string) => `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`;
export const searchUrl = (q: string) => `https://open.spotify.com/search/${encodeURIComponent(q)}/playlists`;
