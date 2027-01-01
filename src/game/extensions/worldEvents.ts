import type { ExtensionRuntimeContext, WorldEventDefinition } from './types';

export type WorldEventAction =
  | 'ignite-lantern'
  | 'follow-firefly'
  | 'collect-black-feather'
  | 'inspect-eclipse-memory';

export interface WorldEventState {
  readonly eventId: string;
  readonly completedActions: readonly WorldEventAction[];
  readonly completed: boolean;
}

export interface WorldEventAdvanceResult {
  readonly state: WorldEventState;
  readonly emittedMemoryId?: string;
  readonly dialogueKey?: string;
}

export interface CodexWorldEventDefinition extends WorldEventDefinition {
  readonly actions: readonly WorldEventAction[];
  readonly dialogueKeys: Readonly<Partial<Record<WorldEventAction, string>>>;
}

/** Data-only event definitions. The engine decides when to call the resolver. */
export const CODEX_WORLD_EVENTS: readonly CodexWorldEventDefinition[] = [
  {
    id: 'glade-ancient-lantern-chain',
    locationId: 'starlight-glade',
    priority: 100,
    actions: ['ignite-lantern', 'follow-firefly'],
    dialogueKeys: {
      'ignite-lantern': 'liyue.lanterns.stars-falling',
      'follow-firefly': 'xiyin.firefly.path-analysis',
    },
    memoryOnComplete: 'memory.glade.lantern-chain',
  },
  {
    id: 'ember-ruins-black-feather',
    locationId: 'ember-ruins',
    priority: 90,
    requiredFlags: ['boss.eclipse-colossus.seen'],
    actions: ['collect-black-feather', 'inspect-eclipse-memory'],
    dialogueKeys: {
      'collect-black-feather': 'nightliuli.black-feather.whisper',
      'inspect-eclipse-memory': 'nightliuli.eclipse.memory-fragment',
    },
    memoryOnComplete: 'memory.nightliuli.first-echo',
  },
];

function requirementsMet(
  event: CodexWorldEventDefinition,
  context: ExtensionRuntimeContext,
): boolean {
  return (
    event.locationId === context.locationId &&
    (event.requiredFlags ?? []).every((flag) => context.flags[flag] === true) &&
    (event.requiredMemories ?? []).every((memory) => context.memories.includes(memory))
  );
}

export function getAvailableWorldEvents(
  context: ExtensionRuntimeContext,
): readonly CodexWorldEventDefinition[] {
  return CODEX_WORLD_EVENTS
    .filter((event) => requirementsMet(event, context))
    .sort((left, right) => right.priority - left.priority);
}

export function createWorldEventState(eventId: string): WorldEventState {
  return { eventId, completedActions: [], completed: false };
}

export function advanceWorldEvent(
  event: CodexWorldEventDefinition,
  state: WorldEventState,
  action: WorldEventAction,
): WorldEventAdvanceResult {
  if (state.eventId !== event.id) {
    throw new Error(`Event state ${state.eventId} does not match ${event.id}`);
  }

  if (!event.actions.includes(action)) {
    return { state };
  }

  if (state.completedActions.includes(action)) {
    return { state, dialogueKey: event.dialogueKeys[action] };
  }

  const completedActions = [...state.completedActions, action];
  const completed = event.actions.every((requiredAction) =>
    completedActions.includes(requiredAction),
  );

  return {
    state: { ...state, completedActions, completed },
    emittedMemoryId: completed ? event.memoryOnComplete : undefined,
    dialogueKey: event.dialogueKeys[action],
  };
}
