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
const assetName = z.string().regex(/^[a-z0-9_]+$/, 'nome de imagem em minúsculas, números e _');

/** Peças de aparência (TSC-ART-02, TSC-MEC-03-B). Só aparência: nunca dão atributos. */
export const appearanceSchema = z.object({
  bodies: z.array(z.object({ id: idOf('corpo'), name: z.string().min(1), head: assetName })).min(1),
  eyes: z.array(z.object({ id: idOf('olhos'), name: z.string().min(1), asset: assetName })).min(1),
  hair: z.array(z.object({ id: idOf('cabelo'), name: z.string().min(1), asset: assetName })).min(1),
  outfits: z.array(z.object({ id: idOf('visual'), name: z.string().min(1), asset: assetName, dyeable: z.boolean(), exclusive: z.boolean() })).min(1),
  colors: z.array(z.object({ id: idOf('cor'), group: z.enum(['pele', 'cabelo', 'tecido', 'sapato']), name: z.string().min(1), hex })).min(1),
});

const itemVisual = z.object({
  asset: assetName,
  views: z.number().int().min(1).max(3),
  kind: z.enum(['lamina', 'haste', 'arco', 'escudo']),
  /** Comprimento em alturas de tronco. */
  length: z.number().positive().max(3),
  /** Ponto da empunhadura, fração a partir do topo da imagem. */
  grip: z.number().min(0).max(1),
});

/** Itens (TSC-MEC-03). Na E1 só a parte visual é usada; os números ficam para o combate da E2. */
export const itemSchema = z.discriminatedUnion('slot', [
  z.object({
    id: idOf('arma'), name: z.string().min(1), slot: z.literal('arma'), hands: z.union([z.literal(1), z.literal(2)]),
    damage: z.number().min(0), interval: z.number().positive(), range: z.number().positive(), visual: itemVisual,
  }),
  z.object({ id: idOf('escudo'), name: z.string().min(1), slot: z.literal('escudo'), armor: z.number().min(0), visual: itemVisual }),
]);

/** Tipos de NPC e o que o sorteio de aparência pode usar (TSC-MEC-03-B). */
export const archetypeSchema = z.object({
  id: idOf('arquetipo'),
  name: z.string().min(1),
  outfits: z.array(idSchema).min(1),
  clothColors: z.array(idSchema).min(1),
  weapons: z.array(idSchema),
  weaponChance: z.number().min(0).max(100),
  shields: z.array(idSchema),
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

export interface ContentBundle {
  tiles: TileDef[];
  postures: PostureDef[];
  maps: MapDef[];
  redirects: Redirects;
  appearance: AppearanceContent;
  items: ItemDef[];
  archetypes: ArchetypeDef[];
}
