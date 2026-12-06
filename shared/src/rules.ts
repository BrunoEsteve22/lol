import { getStep } from './draftOrder';
import { TEAMS } from './types';
import type { DraftAction, DraftState, Team, ValidationResult } from './types';

export interface ChampionStatus {
  /** Team that picked it (protected picks count as picks). */
  pickedBy: Team | null;
  /** True when the pick is the team's protected pick. */
  isProtected: boolean;
  bannedBy: Team | null;
}

export function championStatus(state: DraftState, championId: string): ChampionStatus {
  for (const team of TEAMS) {
    const t = state[team];
    if (t.protectedPick === championId) return { pickedBy: team, isProtected: true, bannedBy: null };
    if (t.picks.includes(championId)) return { pickedBy: team, isProtected: false, bannedBy: null };
    if (t.bans.includes(championId)) return { pickedBy: null, isProtected: false, bannedBy: team };
  }
  return { pickedBy: null, isProtected: false, bannedBy: null };
}

export const isComplete = (state: DraftState): boolean => getStep(state.step) === null;

const fail = (reason: string): ValidationResult => ({ ok: false, reason });

const VERB = { protect: 'PICK PROTEGIDO', ban: 'BAN', pick: 'PICK' } as const;

/**
 * Single source of truth for every draft rule. `actor` is the team trying to
 * act (the server always passes it); omit it to validate the action alone.
 */
export function validate(state: DraftState, action: DraftAction, actor?: Team): ValidationResult {
  const step = getStep(state.step);
  if (!step) return fail('El draft ya terminó.');
  if (actor && actor !== step.team) return fail('No es tu turno.');
  if (action.type !== step.type) return fail(`Este turno es de ${VERB[step.type]}.`);
  if (typeof action.championId !== 'string' || !action.championId) return fail('Campeón inválido.');

  const s = championStatus(state, action.championId);
  if (s.isProtected) return fail('Ese campeón es un pick protegido: no se puede elegir ni banear.');
  if (s.pickedBy) return fail('Ese campeón ya fue elegido.');
  if (s.bannedBy) return fail('Ese campeón está baneado.');
  return { ok: true };
}
