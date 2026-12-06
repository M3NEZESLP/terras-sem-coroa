import { z } from 'zod';
import { appearanceSchema, archetypeSchema, itemSchema, mapSchema, postureSchema, redirectsSchema, tileSchema, type AppearanceContent, type ContentBundle } from './content';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  content: ContentBundle | null;
}

/**
 * Valida todo o conteúdo do jogo. Um build com erro de dados não é publicado:
 * este validador roda nos testes, e os testes bloqueiam a publicação.
 */
export interface RawContent {
  tiles: unknown;
  postures: unknown;
  maps: unknown[];
  redirects: unknown;
  appearance: unknown;
  items: unknown;
  archetypes: unknown;
}

export function validateContent(raw: RawContent): ValidationResult {
  const errors: string[] = [];

  const parse = <T>(schema: z.ZodType<T>, value: unknown, where: string): T | null => {
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      errors.push(`${where} › ${issue.path.join('.') || '(raiz)'}: ${issue.message}`);
    }
    return null;
  };

  const tiles = parse(z.array(tileSchema), raw.tiles, 'tiles.json') ?? [];
  const postures = parse(z.array(postureSchema), raw.postures, 'postures.json') ?? [];
  const maps = raw.maps.map((m, i) => parse(mapSchema, m, `maps[${i}]`)).filter((m) => m !== null);
  const redirects = parse(redirectsSchema, raw.redirects, 'redirects.json') ?? {};
  const appearance = parse(appearanceSchema, raw.appearance, 'appearance.json');
  const items = parse(z.array(itemSchema), raw.items, 'items.json') ?? [];
  const archetypes = parse(z.array(archetypeSchema), raw.archetypes, 'archetypes.json') ?? [];

  // IDs únicos em todo o jogo.
  const allIds = new Map<string, string>();
  const register = (id: string, where: string) => {
    const previous = allIds.get(id);
    if (previous) errors.push(`ID duplicado "${id}" em ${where} (já existe em ${previous})`);
    else allIds.set(id, where);
  };
  tiles.forEach((t) => register(t.id, 'tiles.json'));
  postures.forEach((p) => register(p.id, 'postures.json'));
  maps.forEach((m) => register(m.id, 'maps'));
  if (appearance) {
    for (const group of ['bodies', 'eyes', 'hair', 'outfits', 'colors'] as const) {
      for (const entry of appearance[group]) register(entry.id, `appearance.json › ${group}`);
    }
  }
  items.forEach((i) => register(i.id, 'items.json'));
  archetypes.forEach((a) => register(a.id, 'archetypes.json'));

  // Arquétipos: só referências existentes e coerentes.
  if (appearance) checkArchetypes(archetypes, appearance, items, errors);

  // Mapas: largura uniforme e referências existentes.
  const tileIds = new Set(tiles.map((t) => t.id));
  for (const map of maps) {
    const width = map.rows[0]!.length;
    map.rows.forEach((row, y) => {
      if (row.length !== width) errors.push(`${map.id}: linha ${y} tem ${row.length} tiles, esperado ${width}`);
      for (const symbol of row) {
        if (!(symbol in map.legend)) errors.push(`${map.id}: símbolo "${symbol}" na linha ${y} não está na legenda`);
      }
    });
    for (const [symbol, tileId] of Object.entries(map.legend)) {
      if (!tileIds.has(tileId)) errors.push(`${map.id}: legenda "${symbol}" aponta para "${tileId}", que não existe`);
    }
  }

  // Redirecionamentos: o ID antigo foi aposentado e o novo existe.
  for (const [oldId, newId] of Object.entries(redirects)) {
    if (allIds.has(oldId)) errors.push(`redirects: "${oldId}" ainda existe; só IDs aposentados podem ser redirecionados`);
    if (!allIds.has(newId)) errors.push(`redirects: "${oldId}" aponta para "${newId}", que não existe`);
  }

  return {
    ok: errors.length === 0,
    errors,
    content: errors.length === 0 && appearance ? { tiles, postures, maps, redirects, appearance, items, archetypes } : null,
  };
}

function checkArchetypes(
  archetypes: ContentBundle['archetypes'],
  appearance: AppearanceContent,
  items: ContentBundle['items'],
  errors: string[],
): void {
  const outfits = new Set(appearance.outfits.map((o) => o.id));
  const cloth = new Set(appearance.colors.filter((c) => c.group === 'tecido').map((c) => c.id));
  const byId = new Map(items.map((i) => [i.id, i]));
  for (const a of archetypes) {
    for (const id of a.outfits) if (!outfits.has(id)) errors.push(`${a.id}: roupa "${id}" não existe`);
    for (const id of a.clothColors) if (!cloth.has(id)) errors.push(`${a.id}: "${id}" não é uma cor de tecido`);
    for (const id of a.weapons) if (byId.get(id)?.slot !== 'arma') errors.push(`${a.id}: "${id}" não é uma arma`);
    for (const id of a.shields) if (byId.get(id)?.slot !== 'escudo') errors.push(`${a.id}: "${id}" não é um escudo`);
    const twoHanded = a.weapons.some((id) => {
      const item = byId.get(id);
      return item?.slot === 'arma' && item.hands === 2;
    });
    if (twoHanded && a.shields.length > 0) errors.push(`${a.id}: arma de duas mãos não pode ter escudo`);
  }
}
