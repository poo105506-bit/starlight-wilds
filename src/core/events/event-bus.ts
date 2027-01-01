import type { EventOfType, GameEvent, GameEventType } from './game-events';

export type EventListener<TEvent extends GameEvent> = (event: TEvent) => void;

/** Small synchronous bus for semantic game events. It keeps render/audio code decoupled from rules. */
export class GameEventBus {
  private readonly listeners = new Map<GameEventType, Set<EventListener<GameEvent>>>();

  on<TType extends GameEventType>(
    type: TType,
    listener: EventListener<EventOfType<TType>>,
  ): () => void {
    const listeners = this.listeners.get(type) ?? new Set<EventListener<GameEvent>>();
    listeners.add(listener as EventListener<GameEvent>);
    this.listeners.set(type, listeners);

    return () => {
      listeners.delete(listener as EventListener<GameEvent>);
      if (listeners.size === 0) this.listeners.delete(type);
    };
  }

  emit<TType extends GameEventType>(event: EventOfType<TType>): void {
    const listeners = this.listeners.get(event.type);
    if (!listeners) return;

    for (const listener of [...listeners]) {
      listener(event);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
