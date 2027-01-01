import type { GameEventBus } from '../events/event-bus';
import type { EnvironmentSnapshot, ElementId, ReactionResult } from './types';
import { applyElement } from './reactions';

/** Adapts the pure reaction resolver to the shared semantic event stream. */
export class EnvironmentSystem {
  public constructor(private readonly events: GameEventBus) {}

  public applyElement(
    target: EnvironmentSnapshot,
    element: ElementId,
    at: number,
  ): ReactionResult {
    const result = applyElement(target, element, at);
    const previousStates = target.states.map((entry) => entry.state);
    const nextStates = result.target.states.map((entry) => entry.state);

    if (previousStates.join('|') !== nextStates.join('|') || result.reaction !== null) {
      this.events.emit({
        type: 'environment.stateChanged',
        at,
        targetId: target.id,
        element,
        reaction: result.reaction,
        previousStates,
        nextStates,
      });
    }

    return result;
  }
}
