import { getRoles, type Role } from './championRoles';

const BASE = 'https://ddragon.leagueoflegends.com';
const CACHE_KEY = 'lol-draft:champions';

export interface Champion {
  id: string; // Data Dragon id, e.g. "MonkeyKing"
  name: string; // display name, e.g. "Wukong"
  title: string;
  tags: string[];
  roles: Role[];
}

export interface ChampionData {
  version: string;
  champions: Champion[];
}

let currentVersion = '';

export const iconUrl = (id: string) => `${BASE}/cdn/${currentVersion}/img/champion/${id}.png`;
export const loadingArtUrl = (id: string) => `${BASE}/cdn/img/champion/loading/${id}_0.jpg`;
export const splashUrl = (id: string) => `${BASE}/cdn/img/champion/splash/${id}_0.jpg`;

interface DDragonChampion {
  id: string;
  name: string;
  title: string;
  tags: string[];
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${url}`);
  return res.json() as Promise<T>;
}

function readCache(): ChampionData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as ChampionData) : null;
  } catch {
    return null;
  }
}

/**
 * Loads the full champion list for the latest patch. Uses the localStorage
 * cache when it matches the latest version, or as an offline fallback.
 */
export async function loadChampions(locale = 'es_ES'): Promise<ChampionData> {
  const cached = readCache();
  let version: string;
  try {
    [version] = await getJson<string[]>(`${BASE}/api/versions.json`);
  } catch (err) {
    if (cached) return use(cached);
    throw err;
  }
  if (cached?.version === version) return use(cached);

  const json = await getJson<{ data: Record<string, DDragonChampion> }>(
    `${BASE}/cdn/${version}/data/${locale}/champion.json`,
  );
  const champions = Object.values(json.data)
    .map((c) => ({ id: c.id, name: c.name, title: c.title, tags: c.tags, roles: getRoles(c.id, c.tags) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const data = { version, champions };
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* storage full or disabled: ignore */
  }
  return use(data);
}

function use(data: ChampionData): ChampionData {
  currentVersion = data.version;
  return data;
}
