import { useSyncExternalStore } from 'react';

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const read = () => window.location.hash.replace(/^#\/?/, '') || 'accueil';

export function useRoute(): string[] {
  const path = useSyncExternalStore(subscribe, read);
  return path.split('?')[0]!.split('/');
}

export function navigate(path: string) {
  window.location.hash = `/${path}`;
  window.scrollTo({ top: 0 });
}
