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

/** ID antigo → ID novo. Aplicado ao carregar saves antigos. */
export const redirectsSchema = z.record(idSchema, idSchema);

export type TileDef = z.infer<typeof tileSchema>;
export type PostureDef = z.infer<typeof postureSchema>;
export type MapDef = z.infer<typeof mapSchema>;
export type Redirects = z.infer<typeof redirectsSchema>;

export interface ContentBundle {
  tiles: TileDef[];
  postures: PostureDef[];
  maps: MapDef[];
  redirects: Redirects;
}
