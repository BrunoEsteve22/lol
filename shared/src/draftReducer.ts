import { BANS_PER_TEAM, getStep, PICKS_PER_TEAM } from './draftOrder';
import { validate } from './rules';
import type { DraftAction, DraftState, TeamDraft } from './types';

const emptyTeam = (): TeamDraft => ({
  protectedPick: null,
  bans: Array(BANS_PER_TEAM).fill(null),
  picks: Array(PICKS_PER_TEAM).fill(null),
});

export const createInitialDraft = (): DraftState => ({ step: 0, blue: emptyTeam(), red: emptyTeam() });

/**
 * Applies a valid action and returns a new state. Invalid actions return the
 * same state reference, so callers can detect a no-op with `===`.
 */
export function applyDraftAction(state: DraftState, action: DraftAction): DraftState {
  if (!validate(state, action).ok) return state;
  const step = getStep(state.step)!;
  const team = state[step.team];
  let next: TeamDraft;
  if (step.type === 'protect') {
    next = { ...team, protectedPick: action.championId };
  } else {
    const key = step.type === 'ban' ? 'bans' : 'picks';
    const slots = [...team[key]];
    slots[step.slot] = action.championId;
    next = { ...team, [key]: slots };
  }
  return { ...state, step: state.step + 1, [step.team]: next };
}
