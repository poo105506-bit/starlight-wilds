import { describe, expect, test } from 'bun:test';
import {
  CODEX_WORLD_EVENTS,
  advanceWorldEvent,
  createWorldEventState,
  getAvailableWorldEvents,
} from '../src/game/extensions/worldEvents';
import {
  getAvailableBossAttacks,
  getBossPhase,
} from '../src/game/extensions/bossPhases';
import {
  resolveHotSpringRecipe,
  selectRomanceScript,
} from '../src/game/extensions/romanceScripts';
import type { ExtensionRuntimeContext } from '../src/game/extensions/types';

const baseContext: ExtensionRuntimeContext = {
  locationId: 'starlight-glade',
  activeHeroineId: 'liyue',
  partyHeroineIds: ['liyue'],
  relationship: { liyue: 'interested', feiyan: 'stranger', xiyin: 'stranger' },
  memories: [],
  flags: {},
};

describe('world event extensions', () => {
  test('lantern chain becomes available in the glade', () => {
    expect(getAvailableWorldEvents(baseContext).map((event) => event.id)).toEqual([
      'glade-ancient-lantern-chain',
    ]);
  });

  test('completing every action emits the event memory once', () => {
    const event = CODEX_WORLD_EVENTS[0];
    const first = advanceWorldEvent(
      event,
      createWorldEventState(event.id),
      'ignite-lantern',
    );
    const second = advanceWorldEvent(event, first.state, 'follow-firefly');

    expect(second.state.completed).toBe(true);
    expect(second.emittedMemoryId).toBe('memory.glade.lantern-chain');
  });
});

describe('romance extensions', () => {
  test('hot spring recipe is heroine-specific', () => {
    expect(resolveHotSpringRecipe('warm', 'moonflower', 'stardust', 'liyue')?.id).toBe(
      'liyue.moonlit-tea',
    );
    expect(resolveHotSpringRecipe('warm', 'moonflower', 'stardust', 'xiyin')).toBeUndefined();
  });

  test('scripts require the shared memory before selecting the special campfire line', () => {
    expect(selectRomanceScript('campfire', baseContext)).toBeUndefined();
    expect(
      selectRomanceScript('campfire', {
        ...baseContext,
        memories: ['memory.glade.lantern-chain'],
      })?.id,
    ).toBe('liyue.campfire.lantern-memory');
  });
});

describe('boss phase extensions', () => {
  test('phase changes as the colossus loses health', () => {
    expect(getBossPhase({ hpRatio: 0.9, nightliuliMemorySeen: false, interventionUsed: false }).id).toBe(
      'awakening',
    );
    expect(getBossPhase({ hpRatio: 0.4, nightliuliMemorySeen: false, interventionUsed: false }).id).toBe(
      'eclipse',
    );
  });

  test('nightliuli intervention is gated by the hidden memory and one-use flag', () => {
    const state = { hpRatio: 0.2, nightliuliMemorySeen: true, interventionUsed: false };
    expect(getAvailableBossAttacks(state)).toContain('nightliuli-intervention');
    expect(
      getAvailableBossAttacks({ ...state, interventionUsed: true }),
    ).not.toContain('nightliuli-intervention');
  });
});
