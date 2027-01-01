import type { ElementId, EnvironmentStateId, ReactionId } from '../world/types';

export interface EnvironmentStateChangedEvent {
  readonly type: 'environment.stateChanged';
  readonly at: number;
  readonly targetId: string;
  readonly element: ElementId;
  readonly reaction: ReactionId | null;
  readonly previousStates: readonly EnvironmentStateId[];
  readonly nextStates: readonly EnvironmentStateId[];
}

export interface CombatHitConfirmedEvent {
  readonly type: 'combat.hitConfirmed';
  readonly at: number;
  readonly attackerId: string;
  readonly targetId: string;
  readonly element: ElementId;
  readonly critical: boolean;
  readonly intensity: number;
}

export interface VowMemoryCreatedEvent {
  readonly type: 'vow.memoryCreated';
  readonly at: number;
  readonly memoryId: string;
  readonly heroineId: string;
  readonly locationId: string;
  readonly tags: readonly string[];
}

export type GameEvent =
  | EnvironmentStateChangedEvent
  | CombatHitConfirmedEvent
  | VowMemoryCreatedEvent;

export type GameEventType = GameEvent['type'];

export type EventOfType<TType extends GameEventType> = Extract<GameEvent, { type: TType }>;
