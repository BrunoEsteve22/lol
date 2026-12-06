import { useCallback, useEffect, useState } from 'react';
import { loadChampions, type ChampionData } from '../data/ddragon';

type ChampionsState =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; data: ChampionData };

export function useChampions() {
  const [state, setState] = useState<ChampionsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    loadChampions()
      .then((data) => !cancelled && setState({ status: 'ready', data }))
      .catch((err: unknown) => !cancelled && setState({ status: 'error', error: String(err) }));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, retry };
}
