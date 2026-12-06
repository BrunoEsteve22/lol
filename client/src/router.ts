import { useEffect, useState } from 'react';

/** Minimal router: "/" → lobby, "/r/ABC123" → room. */
export function usePath(): string {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  return path;
}

export function navigate(path: string) {
  if (path === window.location.pathname) return;
  window.history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export const roomIdFromPath = (path: string): string | null => path.match(/^\/r\/([A-Za-z0-9]{6})\/?$/)?.[1].toUpperCase() ?? null;
export const roomUrl = (roomId: string) => `${window.location.origin}/r/${roomId}`;
