export type Role = 'top' | 'jungle' | 'mid' | 'adc' | 'support';

export const ROLES: { id: Role; label: string }[] = [
  { id: 'top', label: 'Top' },
  { id: 'jungle', label: 'Jungle' },
  { id: 'mid', label: 'Mid' },
  { id: 'adc', label: 'ADC' },
  { id: 'support', label: 'Support' },
];

/**
 * Data Dragon has no lane/position data, so common competitive positions are
 * curated here (keys are Data Dragon champion ids). Champions missing from
 * this table (e.g. a brand-new release) fall back to rolesFromTags().
 */
const T = 'top', J = 'jungle', M = 'mid', A = 'adc', S = 'support';
const ROLE_MAP: Record<string, Role[]> = {
  Aatrox: [T], Ahri: [M], Akali: [M, T], Akshan: [M, T], Alistar: [S], Ambessa: [T, J], Amumu: [J, S],
  Anivia: [M], Annie: [M, S], Aphelios: [A], Ashe: [A, S], AurelionSol: [M], Aurora: [M, T], Azir: [M],
  Bard: [S], Belveth: [J], Blitzcrank: [S], Brand: [S, M, J], Braum: [S], Briar: [J], Caitlyn: [A],
  Camille: [T], Cassiopeia: [M, T], Chogath: [T, M], Corki: [M, A], Darius: [T], Diana: [J, M], Draven: [A],
  DrMundo: [T, J], Ekko: [J, M], Elise: [J], Evelynn: [J], Ezreal: [A], Fiddlesticks: [J], Fiora: [T],
  Fizz: [M], Galio: [M, S], Gangplank: [T], Garen: [T], Gnar: [T], Gragas: [J, T, S], Graves: [J],
  Gwen: [T, J], Hecarim: [J], Heimerdinger: [M, T, S], Hwei: [M, S], Illaoi: [T], Irelia: [T, M],
  Ivern: [J], Janna: [S], JarvanIV: [J], Jax: [T, J], Jayce: [T, M], Jhin: [A], Jinx: [A], Kaisa: [A],
  Kalista: [A], Karma: [S, M], Karthus: [J, M], Kassadin: [M], Katarina: [M], Kayle: [T], Kayn: [J],
  Kennen: [T], Khazix: [J], Kindred: [J], Kled: [T], KogMaw: [A], KSante: [T], Leblanc: [M], LeeSin: [J],
  Leona: [S], Lillia: [J], Lissandra: [M], Lucian: [A, M], Lulu: [S], Lux: [S, M], Malphite: [T, S],
  Malzahar: [M], Maokai: [S, J, T], MasterYi: [J], Mel: [M, S], Milio: [S], MissFortune: [A],
  MonkeyKing: [J, T], Mordekaiser: [T], Morgana: [S], Naafiri: [M], Nami: [S], Nasus: [T], Nautilus: [S],
  Neeko: [M, S], Nidalee: [J], Nilah: [A], Nocturne: [J], Nunu: [J], Olaf: [J, T], Orianna: [M],
  Ornn: [T], Pantheon: [T, S, M], Poppy: [J, T, S], Pyke: [S], Qiyana: [M, J], Quinn: [T], Rakan: [S],
  Rammus: [J], RekSai: [J], Rell: [S], Renata: [S], Renekton: [T], Rengar: [J, T], Riven: [T],
  Rumble: [T, M], Ryze: [M, T], Samira: [A], Sejuani: [J], Senna: [S, A], Seraphine: [S, A, M],
  Sett: [T, S], Shaco: [J, S], Shen: [T, S], Shyvana: [J], Singed: [T], Sion: [T], Sivir: [A],
  Skarner: [J, T], Smolder: [A, M], Sona: [S], Soraka: [S], Swain: [S, M, A], Sylas: [M, J], Syndra: [M],
  TahmKench: [S, T], Taliyah: [J, M], Talon: [M, J], Taric: [S], Teemo: [T], Thresh: [S], Tristana: [A, M],
  Trundle: [J, T], Tryndamere: [T], TwistedFate: [M], Twitch: [A], Udyr: [J, T], Urgot: [T], Varus: [A],
  Vayne: [A, T], Veigar: [M], Velkoz: [S, M], Vex: [M], Vi: [J], Viego: [J], Viktor: [M], Vladimir: [M, T],
  Volibear: [T, J], Warwick: [J, T], Xayah: [A], Xerath: [S, M], XinZhao: [J], Yasuo: [M, T], Yone: [M, T],
  Yorick: [T], Yunara: [A], Yuumi: [S], Zaahen: [T], Zac: [J], Zed: [M], Zeri: [A], Ziggs: [A, M],
  Zilean: [S], Zoe: [M], Zyra: [S],
};

const TAG_ROLES: Record<string, Role[]> = {
  Marksman: [A],
  Support: [S],
  Mage: [M],
  Assassin: [M, J],
  Fighter: [T, J],
  Tank: [T, S],
};

export function rolesFromTags(tags: string[]): Role[] {
  const roles = new Set<Role>();
  tags.slice(0, 1).forEach((tag) => TAG_ROLES[tag]?.forEach((r) => roles.add(r)));
  return roles.size ? [...roles] : [M];
}

export const getRoles = (id: string, tags: string[]): Role[] => ROLE_MAP[id] ?? rolesFromTags(tags);
