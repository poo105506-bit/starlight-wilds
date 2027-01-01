import type {
  AppliedState,
  ElementId,
  EnvironmentSnapshot,
  EnvironmentStateId,
  ReactionResult,
  ReactionRule,
} from './types';

/**
 * The first reaction table is deliberately small and explicit.
 * New reactions should be added as data before they become bespoke code.
 */
export const REACTION_RULES: readonly ReactionRule[] = [
  {
    id: 'steam-screen',
    source: 'fire',
    requires: ['wet'],
    applies: ['steaming'],
    consumes: ['wet'],
    durationMs: 2_500,
    gameplayEffect: 'break-line-of-sight',
  },
  {
    id: 'frost-electric-loop',
    source: 'lightning',
    requires: ['frozen'],
    applies: ['conductive'],
    durationMs: 3_000,
    gameplayEffect: 'redirect-conduction',
  },
  {
    id: 'ember-spread',
    source: 'fire',
    requires: ['flammable'],
    applies: ['burning'],
    durationMs: 4_000,
    gameplayEffect: 'spread-fire',
  },
];

const ELEMENT_BASE_STATE: Partial<Record<ElementId, EnvironmentStateId>> = {
  frost: 'frozen',
  lightning: 'charged',
};

function hasState(states: readonly AppliedState[], state: EnvironmentStateId): boolean {
  return states.some((entry) => entry.state === state);
}

function withoutStates(
  states: readonly AppliedState[],
  consumed: readonly EnvironmentStateId[],
): AppliedState[] {
  return states.filter((entry) => !consumed.includes(entry.state));
}

function upsertState(
  states: readonly AppliedState[],
  state: EnvironmentStateId,
  expiresAt: number | null,
): AppliedState[] {
  const next = states.filter((entry) => entry.state !== state);
  next.push({ state, expiresAt });
  return next;
}

function expireStates(states: readonly AppliedState[], now: number): AppliedState[] {
  return states.filter((entry) => entry.expiresAt === null || entry.expiresAt > now);
}

function matchingRule(
  element: ElementId,
  states: readonly AppliedState[],
): ReactionRule | undefined {
  return REACTION_RULES.find(
    (rule) =>
      rule.source === element &&
      rule.requires.every((required) => hasState(states, required)),
  );
}

/**
 * Applies one spell element to one target deterministically.
 * Rendering, audio and narrative systems can consume the returned semantic result.
 */
export function applyElement(
  target: EnvironmentSnapshot,
  element: ElementId,
  now: number,
): ReactionResult {
  let states = expireStates(target.states, now);
  const rule = matchingRule(element, states);

  if (rule) {
    states = withoutStates(states, rule.consumes ?? []);
    const expiresAt = rule.durationMs === null ? null : now + rule.durationMs;

    for (const applied of rule.applies) {
      states = upsertState(states, applied, expiresAt);
    }

    return {
      target: { id: target.id, states },
      reaction: rule.id,
      element,
      gameplayEffect: rule.gameplayEffect,
    };
  }

  const baseState = ELEMENT_BASE_STATE[element];
  if (baseState) {
    states = upsertState(states, baseState, null);
  }

  return {
    target: { id: target.id, states },
    reaction: null,
    element,
    gameplayEffect: null,
  };
}
