import { z } from 'zod';

/** IDs estáveis: "categoria.nome", minúsculas, números e _ . Nunca reutilizar um ID publicado. */
export const ID_PATTERN = /^[a-z][a-z0-9_]*\.[a-z0-9_]+$/;
export const idSchema = z.string().regex(ID_PATTERN, 'ID inválido: use "categoria.nome" em minúsculas');

const idOf = (category: string) =>
  idSchema.refine((id) => id.startsWith(`${category}.`), `o ID precisa começar com "${category}."`);

export const tileSchema = z.object({
  id: idOf('tile'),
  name: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'cor no formato #rrggbb'),
  walkable: z.boolean(),
});

export const postureSchema = z.object({
  id: idOf('posture'),
  name: z.string().min(1),
  detectionTiles: z.number().min(0).max(50),
  initiatesCombat: z.enum(['always', 'immediate_threat', 'never']),
  protectsAllies: z.boolean(),
  autoChaseTiles: z.number().min(0).max(50),
  autoRetreat: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('hp_percent'), value: z.number().min(0).max(100) }),
    z.object({ kind: z.literal('threat_detected') }),
  ]),
});

export const mapSchema = z.object({
  id: idOf('map'),
  name: z.string().min(1),
  legend: z.record(z.string().length(1), idSchema),
  rows: z.array(z.string().min(1)).min(1),
});

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'cor no formato #rrggbb');
const shape = z.string().regex(/^[a-z_]+$/, 'formato em minúsculas e _');

/**
 * Peças de aparência (TSC-ART-02 revisada, TSC-DIR-03, TSC-MEC-03-C).
 * Todas são desenhadas por código em src/render/character/. Só aparência: nunca dão atributos.
 */
export const appearanceSchema = z.object({
  races: z.array(z.object({
    id: idOf('raca'), name: z.string().min(1), trait: z.enum(['nenhum', 'chifres', 'orelhas', 'presas']),
    heightMin: z.number().min(0.8).max(1.2), heightMax: z.number().min(0.8).max(1.2), skins: z.array(idSchema).min(1),
  })).min(1),
  eyes: z.array(z.object({ id: idOf('olhos'), name: z.string().min(1), shape: z.enum(['redondo', 'oval', 'amendoado', 'calmo', 'firme']) })).min(1),
  hair: z.array(z.object({ id: idOf('cabelo'), name: z.string().min(1), shape: z.enum(['topete', 'baguncado', 'franja', 'coque', 'longo']) })).min(1),
  headgear: z.array(z.object({ id: idOf('cabeca'), name: z.string().min(1), shape: z.enum(['capuz', 'capuz_pontudo', 'chapeu', 'faixa', 'elmo']), hidesHair: z.boolean() })),
  insignias: z.array(z.object({ id: idOf('insignia'), name: z.string().min(1), shape: z.enum(['vertical', 'diagonal']), hex })),
  colors: z.array(z.object({ id: idOf('cor'), group: z.enum(['pele', 'cabelo', 'tecido']), name: z.string().min(1), hex })).min(1),
});

/** Itens (TSC-MEC-01/03-C). A parte "visual" diz só qual desenho usar. */
export const itemSchema = z.discriminatedUnion('slot', [
  z.object({
    id: idOf('arma'), name: z.string().min(1), slot: z.literal('arma'), hands: z.union([z.literal(1), z.literal(2)]),
    damage: z.number().min(0), interval: z.number().positive(), range: z.number().positive(),
    visual: z.object({ shape: z.enum(['espada', 'arco', 'cajado', 'machado', 'adaga']), attack: z.enum(['golpe', 'disparo', 'conjurar']) }),
  }),
  z.object({ id: idOf('escudo'), name: z.string().min(1), slot: z.literal('escudo'), armor: z.number().min(0), visual: z.object({ shape }) }),
  z.object({
    id: idSchema.refine((id) => id.startsWith('roupa.') || id.startsWith('armadura.'), 'o ID precisa começar com "roupa." ou "armadura."'),
    name: z.string().min(1), slot: z.literal('tronco'), armor: z.number().min(0),
    visual: z.object({ trunk: z.enum(['tunica', 'couro_desgastado', 'gibao', 'malha']) }),
  }),
]);

const attributesSchema = z.object({ for: z.number().int().min(1).max(20), agi: z.number().int().min(1).max(20), vig: z.number().int().min(1).max(20), men: z.number().int().min(1).max(20) });

/** Habilidades: por enquanto só o cadastro (os efeitos chegam com o combate, na E3). */
export const abilitySchema = z.object({ id: idOf('habilidade'), name: z.string().min(1), concept: z.string().min(1) });

/** Classes iniciais (TSC-MEC-04): só o ponto de partida, nunca uma restrição. */
export const classSchema = z.object({
  id: idOf('classe'), name: z.string().min(1), selectable: z.boolean(), summary: z.string(),
  attributes: attributesSchema.nullable(), armorId: idSchema.nullable(), weaponId: idSchema.nullable(), shieldId: idSchema.nullable(),
  abilities: z.array(idSchema).max(3),
});

const appearanceRef = z.object({
  raceId: idSchema, skinColorId: idSchema, eyesId: idSchema, hairId: idSchema.nullable(), hairColorId: idSchema,
  clothColorId: idSchema, headgearId: idSchema.nullable(), headgearColorId: idSchema.nullable(), insigniaId: idSchema.nullable(),
});

/** Personagens só do cenário técnico (Aren, Lysa e Miran, TSC-MEC-04 item 8). */
export const testCharSchema = z.object({
  id: idOf('teste'), name: z.string().min(1), attributes: attributesSchema,
  armorId: idSchema, weaponId: idSchema.nullable(), shieldId: idSchema.nullable(), abilities: z.array(idSchema).max(3), appearance: appearanceRef,
});

/** Tipos de NPC e o que o sorteio pode usar (TSC-MEC-03-C item 4). */
export const archetypeSchema = z.object({
  id: idOf('arquetipo'),
  name: z.string().min(1),
  insigniaId: idSchema.nullable(),
  races: z.record(idSchema, z.number().min(0)),
  armors: z.array(idSchema).min(1),
  clothColors: z.array(idSchema).min(1),
  headgear: z.array(z.object({ id: idSchema, chance: z.number().min(0).max(100), colors: z.array(idSchema).min(1) })),
  weapons: z.array(idSchema),
  weaponChance: z.number().min(0).max(100),
  shields: z.array(idSchema),
  shieldChance: z.number().min(0).max(100),
});

/** ID antigo → ID novo. Aplicado ao carregar saves antigos. */
export const redirectsSchema = z.record(idSchema, idSchema);

export type TileDef = z.infer<typeof tileSchema>;
export type PostureDef = z.infer<typeof postureSchema>;
export type MapDef = z.infer<typeof mapSchema>;
export type Redirects = z.infer<typeof redirectsSchema>;
export type AppearanceContent = z.infer<typeof appearanceSchema>;
export type ItemDef = z.infer<typeof itemSchema>;
export type WeaponDef = Extract<ItemDef, { slot: 'arma' }>;
export type ArchetypeDef = z.infer<typeof archetypeSchema>;
export type ArmorDef = Extract<ItemDef, { slot: 'tronco' }>;
export type AbilityDef = z.infer<typeof abilitySchema>;
export type ClassDef = z.infer<typeof classSchema>;
export type TestCharDef = z.infer<typeof testCharSchema>;
export type Attributes = z.infer<typeof attributesSchema>;

export interface ContentBundle {
  tiles: TileDef[];
  postures: PostureDef[];
  maps: MapDef[];
  redirects: Redirects;
  appearance: AppearanceContent;
  items: ItemDef[];
  archetypes: ArchetypeDef[];
  abilities: AbilityDef[];
  classes: ClassDef[];
  testChars: TestCharDef[];
}
