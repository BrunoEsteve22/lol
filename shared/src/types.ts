export type Team = 'blue' | 'red';
/** protect = the protected pick: a pick that is final and can never be banned. */
export type StepType = 'protect' | 'ban' | 'pick';

export const TEAMS: readonly Team[] = ['blue', 'red'];
export const otherTeam = (team: Team): Team => (team === 'blue' ? 'red' : 'blue');

export interface DraftStep {
  /** 0-based position in the draft order. */
  index: number;
  team: Team;
  type: StepType;
  /** 0-based slot within the team's bans or picks (always 0 for protect). */
  slot: number;
  phase: 0 | 1 | 2;
}

export interface TeamDraft {
  protectedPick: string | null;
  bans: (string | null)[];
  picks: (string | null)[];
}

export interface DraftState {
  /** Index of the current step; equals TOTAL_STEPS when the draft is complete. */
  step: number;
  blue: TeamDraft;
  red: TeamDraft;
}

export interface DraftAction {
  type: StepType;
  championId: string;
}

export type ValidationResult = { ok: true } | { ok: false; reason: string };

export interface LogEntry {
  id: number;
  team: Team;
  /** Step index (0-based) the action filled. */
  step: number;
  kind: StepType;
  championId: string;
}
