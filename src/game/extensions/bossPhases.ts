export type BossAttackId =
  | 'meteor-hammer'
  | 'eclipse-rift'
  | 'gravity-collapse'
  | 'starfall-overload'
  | 'nightliuli-intervention';

export interface BossPhaseDefinition {
  readonly id: 'awakening' | 'eclipse' | 'collapse' | 'last-light';
  readonly minimumHpRatio: number;
  readonly attacks: readonly BossAttackId[];
  readonly arenaState: 'stable' | 'fractured' | 'inverted' | 'starless';
  readonly musicLayer: 'boss-a' | 'boss-b' | 'boss-c' | 'boss-final';
  readonly nightliuliAssist: boolean;
}

export interface BossRuntimeState {
  readonly hpRatio: number;
  readonly nightliuliMemorySeen: boolean;
  readonly interventionUsed: boolean;
}

export const ECLIPSE_COLOSSUS_PHASES: readonly BossPhaseDefinition[] = [
  {
    id: 'awakening',
    minimumHpRatio: 0.65,
    attacks: ['meteor-hammer', 'eclipse-rift'],
    arenaState: 'stable',
    musicLayer: 'boss-a',
    nightliuliAssist: false,
  },
  {
    id: 'eclipse',
    minimumHpRatio: 0.35,
    attacks: ['eclipse-rift', 'gravity-collapse'],
    arenaState: 'fractured',
    musicLayer: 'boss-b',
    nightliuliAssist: false,
  },
  {
    id: 'collapse',
    minimumHpRatio: 0.2,
    attacks: ['gravity-collapse', 'starfall-overload'],
    arenaState: 'inverted',
    musicLayer: 'boss-c',
    nightliuliAssist: true,
  },
  {
    id: 'last-light',
    minimumHpRatio: 0,
    attacks: ['starfall-overload'],
    arenaState: 'starless',
    musicLayer: 'boss-final',
    nightliuliAssist: true,
  },
];

export function getBossPhase(state: BossRuntimeState): BossPhaseDefinition {
  const phase = ECLIPSE_COLOSSUS_PHASES.find(
    (candidate) => state.hpRatio > candidate.minimumHpRatio,
  );

  if (phase) return phase;
  return ECLIPSE_COLOSSUS_PHASES[ECLIPSE_COLOSSUS_PHASES.length - 1];
}

export function canTriggerNightliuliIntervention(state: BossRuntimeState): boolean {
  return state.hpRatio <= 0.25 && state.nightliuliMemorySeen && !state.interventionUsed;
}

export function getAvailableBossAttacks(state: BossRuntimeState): readonly BossAttackId[] {
  const phase = getBossPhase(state);
  const attacks: BossAttackId[] = phase.attacks.filter(
    (attack) => attack !== 'nightliuli-intervention',
  );

  if (canTriggerNightliuliIntervention(state)) {
    attacks.push('nightliuli-intervention');
  }

  return attacks;
}
