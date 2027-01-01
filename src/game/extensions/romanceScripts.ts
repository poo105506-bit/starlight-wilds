import type { ExtensionRuntimeContext, HeroineId, RelationshipStage } from './types';

export type RomanceMoment = 'campfire' | 'festival' | 'hot-spring' | 'party-jealousy';

export interface RomanceScriptDefinition {
  readonly id: string;
  readonly heroineId: HeroineId;
  readonly moment: RomanceMoment;
  readonly minimumStage: RelationshipStage;
  readonly requiredMemory?: string;
  readonly partyIncludes?: readonly HeroineId[];
  readonly lines: readonly string[];
  readonly memoryOnPlay?: string;
}

export interface HotSpringRecipe {
  readonly id: string;
  readonly temperature: 'cool' | 'warm' | 'hot';
  readonly petals: 'sakura' | 'moonflower' | 'crystal-lily';
  readonly aroma: 'none' | 'citrus' | 'mint' | 'stardust';
  readonly heroineId: HeroineId;
  readonly dialogueKey: string;
  readonly memoryId: string;
}

const STAGE_ORDER: readonly RelationshipStage[] = [
  'stranger',
  'interested',
  'favoring',
  'jealous',
  'confirmed',
  'daily',
  'vow',
];

export const ROMANCE_SCRIPTS: readonly RomanceScriptDefinition[] = [
  {
    id: 'liyue.campfire.lantern-memory',
    heroineId: 'liyue',
    moment: 'campfire',
    minimumStage: 'interested',
    requiredMemory: 'memory.glade.lantern-chain',
    lines: ['“今晚的灯，比往常更像星星。”', '“如果你愿意，明年也一起看吧。”'],
    memoryOnPlay: 'memory.liyue.campfire-lantern',
  },
  {
    id: 'feiyan.party.jealous-bench',
    heroineId: 'feiyan',
    moment: 'party-jealousy',
    minimumStage: 'jealous',
    partyIncludes: ['xiyin'],
    lines: ['“练剑的时间被占走了？那就现在补回来。”', '“我只是怕你把约定忘了。”'],
    memoryOnPlay: 'memory.feiyan.asks-for-time',
  },
  {
    id: 'xiyin.hot-spring.variable',
    heroineId: 'xiyin',
    moment: 'hot-spring',
    minimumStage: 'favoring',
    requiredMemory: 'memory.glade.lantern-chain',
    lines: ['“水温和心跳都在上升。看来实验还算成功。”', '“别误会，我只是想把观测期限延长一点。”'],
    memoryOnPlay: 'memory.xiyin.long-observation',
  },
];

export const HOT_SPRING_RECIPES: readonly HotSpringRecipe[] = [
  {
    id: 'liyue.moonlit-tea',
    temperature: 'warm',
    petals: 'moonflower',
    aroma: 'stardust',
    heroineId: 'liyue',
    dialogueKey: 'liyue.hot-spring.moonlit-tea',
    memoryId: 'memory.liyue.moonlit-tea',
  },
  {
    id: 'feiyan.sunset-spice',
    temperature: 'hot',
    petals: 'sakura',
    aroma: 'citrus',
    heroineId: 'feiyan',
    dialogueKey: 'feiyan.hot-spring.sunset-spice',
    memoryId: 'memory.feiyan.sunset-spice',
  },
  {
    id: 'xiyin.crystal-coolant',
    temperature: 'cool',
    petals: 'crystal-lily',
    aroma: 'mint',
    heroineId: 'xiyin',
    dialogueKey: 'xiyin.hot-spring.crystal-coolant',
    memoryId: 'memory.xiyin.crystal-coolant',
  },
];

function reachedStage(
  actual: RelationshipStage | undefined,
  minimum: RelationshipStage,
): boolean {
  const actualIndex = STAGE_ORDER.indexOf(actual ?? 'stranger');
  return actualIndex >= STAGE_ORDER.indexOf(minimum);
}

export function selectRomanceScript(
  moment: RomanceMoment,
  context: ExtensionRuntimeContext,
): RomanceScriptDefinition | undefined {
  return ROMANCE_SCRIPTS
    .filter((script) => script.moment === moment)
    .filter((script) => script.heroineId === context.activeHeroineId)
    .filter((script) => reachedStage(context.relationship[script.heroineId], script.minimumStage))
    .filter((script) => !script.requiredMemory || context.memories.includes(script.requiredMemory))
    .filter((script) =>
      !script.partyIncludes || script.partyIncludes.every((heroine) =>
        context.partyHeroineIds.includes(heroine),
      ),
    )
    .sort((left, right) => Number(Boolean(right.requiredMemory)) - Number(Boolean(left.requiredMemory)))[0];
}

export function resolveHotSpringRecipe(
  temperature: HotSpringRecipe['temperature'],
  petals: HotSpringRecipe['petals'],
  aroma: HotSpringRecipe['aroma'],
  heroineId: HeroineId,
): HotSpringRecipe | undefined {
  return HOT_SPRING_RECIPES.find(
    (recipe) =>
      recipe.temperature === temperature &&
      recipe.petals === petals &&
      recipe.aroma === aroma &&
      recipe.heroineId === heroineId,
  );
}
