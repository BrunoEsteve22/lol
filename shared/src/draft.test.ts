import { describe, expect, it } from 'vitest';
import { DRAFT_ORDER, stepLabel, TOTAL_STEPS } from './draftOrder';
import { applyDraftAction, createInitialDraft } from './draftReducer';
import { championStatus, isComplete, validate } from './rules';
import type { DraftAction, DraftState, StepType } from './types';

const act = (type: StepType, championId: string): DraftAction => ({ type, championId });

const run = (actions: DraftAction[], start: DraftState = createInitialDraft()) =>
  actions.reduce((s, a) => {
    const next = applyDraftAction(s, a);
    if (next === s) throw new Error(`Rejected ${JSON.stringify(a)}: ${JSON.stringify(validate(s, a))}`);
    return next;
  }, start);

/** Actions for steps [0, n) using champions c0..c(n-1). */
const firstSteps = (n: number) => DRAFT_ORDER.slice(0, n).map((s, i) => act(s.type, `c${i}`));

describe('draft order', () => {
  it('matches the requested order exactly', () => {
    expect(DRAFT_ORDER.map(stepLabel)).toEqual([
      'Blue Protected Pick', 'Red Protected Pick',
      'Blue Ban 1', 'Red Ban 1', 'Blue Ban 2', 'Red Ban 2', 'Blue Ban 3', 'Red Ban 3',
      'Blue Pick 1', 'Red Pick 1', 'Red Pick 2', 'Blue Pick 2', 'Blue Pick 3', 'Red Pick 3',
      'Red Ban 4', 'Blue Ban 4', 'Red Ban 5', 'Blue Ban 5',
      'Red Pick 4', 'Blue Pick 4', 'Blue Pick 5', 'Red Pick 5',
    ]);
    expect(TOTAL_STEPS).toBe(22);
  });

  it('gives each team 1 protected pick, 3 bans, 3 picks, 2 bans, 2 picks in that order', () => {
    for (const team of ['blue', 'red'] as const) {
      const seq = DRAFT_ORDER.filter((s) => s.team === team).map((s) => s.type);
      expect(seq).toEqual(['protect', 'ban', 'ban', 'ban', 'pick', 'pick', 'pick', 'ban', 'ban', 'pick', 'pick']);
    }
  });

  it('fills every slot after a full draft and then completes', () => {
    const s = run(firstSteps(TOTAL_STEPS));
    expect(isComplete(s)).toBe(true);
    expect(s.blue.protectedPick).toBe('c0');
    expect(s.red.protectedPick).toBe('c1');
    expect(s.blue.bans).toEqual(['c2', 'c4', 'c6', 'c15', 'c17']);
    expect(s.red.bans).toEqual(['c3', 'c5', 'c7', 'c14', 'c16']);
    expect(s.blue.picks).toEqual(['c8', 'c11', 'c12', 'c19', 'c20']);
    expect(s.red.picks).toEqual(['c9', 'c10', 'c13', 'c18', 'c21']);
  });

  it('rejects every action once the draft is complete', () => {
    const s = run(firstSteps(TOTAL_STEPS));
    for (const type of ['protect', 'ban', 'pick'] as const) {
      expect(validate(s, act(type, 'new')).ok).toBe(false);
      expect(applyDraftAction(s, act(type, 'new'))).toBe(s);
    }
  });
});

describe('validations', () => {
  it('only accepts the action type of the current step', () => {
    const s0 = createInitialDraft();
    expect(validate(s0, act('ban', 'a')).ok).toBe(false);
    expect(validate(s0, act('pick', 'a')).ok).toBe(false);
    expect(validate(s0, act('protect', 'a')).ok).toBe(true);
    const s2 = run(firstSteps(2));
    expect(validate(s2, act('protect', 'a')).ok).toBe(false);
    expect(validate(s2, act('ban', 'a')).ok).toBe(true);
  });

  it('rejects actions from the team that is not on turn', () => {
    const s0 = createInitialDraft();
    expect(validate(s0, act('protect', 'a'), 'red')).toEqual({ ok: false, reason: 'No es tu turno.' });
    expect(validate(s0, act('protect', 'a'), 'blue').ok).toBe(true);
  });

  it('a protected pick can never be banned or picked again, by either team', () => {
    const s1 = run([act('protect', 'Ahri')]);
    expect(validate(s1, act('protect', 'Ahri')).ok).toBe(false); // red can't protect the same one
    const s2 = run([act('protect', 'Zed')], s1);
    // blue (step 2) bans: neither protected pick can be banned
    expect(validate(s2, act('ban', 'Ahri')).ok).toBe(false);
    expect(validate(s2, act('ban', 'Zed')).ok).toBe(false);
    expect(championStatus(s2, 'Ahri')).toEqual({ pickedBy: 'blue', isProtected: true, bannedBy: null });
    // and stays untouched until the end
    const end = run(firstSteps(TOTAL_STEPS).slice(2).map((a, i) => act(a.type, `x${i}`)), s2);
    expect(end.blue.protectedPick).toBe('Ahri');
    expect(end.red.protectedPick).toBe('Zed');
  });

  it('a banned champion cannot be picked or banned again', () => {
    const s = run(firstSteps(8)); // all phase-1 bans done, blue pick 1 next
    expect(validate(s, act('pick', 'c2')).ok).toBe(false);
    expect(validate(s, act('pick', 'c7')).ok).toBe(false);
    expect(validate(s, act('pick', 'fresh')).ok).toBe(true);
  });

  it('a picked champion cannot be picked again or banned', () => {
    const s = run(firstSteps(14)); // red ban 4 next
    expect(validate(s, act('ban', 'c8')).ok).toBe(false);
    const s2 = run([act('ban', 'b1'), act('ban', 'b2'), act('ban', 'b3'), act('ban', 'b4')], s);
    expect(validate(s2, act('pick', 'c13')).ok).toBe(false);
    expect(validate(s2, act('pick', 'fresh')).ok).toBe(true);
  });

  it('rejects empty champion ids', () => {
    expect(validate(createInitialDraft(), act('protect', '')).ok).toBe(false);
  });
});
