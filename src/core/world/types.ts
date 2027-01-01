export type ElementId = 'fire' | 'frost' | 'lightning' | 'moon' | 'gravity';

/** States are serializable so the same values can be persisted in a save. */
export type EnvironmentStateId =
  | 'wet'
  | 'flammable'
  | 'frozen'
  | 'charged'
  | 'steaming'
  | 'burning'
  | 'conductive';

export type ReactionId = 'steam-screen' | 'frost-electric-loop' | 'ember-spread';

export type GameplayEffect =
  | 'break-line-of-sight'
  | 'create-temporary-path'
  | 'redirect-conduction'
  | 'spread-fire';

export interface EnvironmentTarget {
  readonly id: string;
  readonly states: readonly EnvironmentStateId[];
}

export interface AppliedState {
  readonly state: EnvironmentStateId;
  readonly expiresAt: number | null;
}

export interface EnvironmentSnapshot {
  readonly id: string;
  readonly states: readonly AppliedState[];
}

export interface ReactionRule {
  readonly id: ReactionId;
  readonly source: ElementId;
  readonly requires: readonly EnvironmentStateId[];
  readonly applies: readonly EnvironmentStateId[];
  readonly consumes?: readonly EnvironmentStateId[];
  readonly durationMs: number | null;
  readonly gameplayEffect: GameplayEffect;
}

export interface ReactionResult {
  readonly target: EnvironmentSnapshot;
  readonly reaction: ReactionId | null;
  readonly element: ElementId;
  readonly gameplayEffect: GameplayEffect | null;
}
