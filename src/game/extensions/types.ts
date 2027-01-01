export type HeroineId = 'liyue' | 'feiyan' | 'xiyin';

export type RelationshipStage =
  | 'stranger'
  | 'interested'
  | 'favoring'
  | 'jealous'
  | 'confirmed'
  | 'daily'
  | 'vow';

export interface ExtensionRuntimeContext {
  readonly locationId: string;
  readonly activeHeroineId?: HeroineId;
  readonly partyHeroineIds: readonly HeroineId[];
  readonly relationship: Readonly<Partial<Record<HeroineId, RelationshipStage>>>;
  readonly memories: readonly string[];
  readonly flags: Readonly<Record<string, boolean>>;
}

export interface WorldEventDefinition {
  readonly id: string;
  readonly locationId: string;
  readonly priority: number;
  readonly requiredFlags?: readonly string[];
  readonly requiredMemories?: readonly string[];
  readonly memoryOnComplete?: string;
}
